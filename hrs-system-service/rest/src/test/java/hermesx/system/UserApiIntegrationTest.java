package hermesx.system;

import com.fasterxml.jackson.databind.ObjectMapper;
import hermesx.system.dao.UserMapper;
import hermesx.system.dto.CreateUserDTO;
import hermesx.system.dto.UserOrganizationScopeDTO;
import hermesx.system.service.IUserService;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 使用真实 SQLite 临时文件，贯穿 HTTP→Service→DAO，不 mock 数据访问或业务规则。 */
@SpringBootTest(properties={"spring.sql.init.mode=always",
    "spring.sql.init.schema-locations=classpath:db/hrs-system-service.sql"})
@AutoConfigureMockMvc
class UserApiIntegrationTest {
    private static final String USER_API = "/api/system/user/";
    private static final String CSRF_API = "/api/system/users/csrf";
    private static final String ADMIN_NAME = "test-manager";
    private static final String ADMIN_PASSWORD = "test-only-manager-password";
    private static final String INITIAL_PASSWORD = "learning-secret";
    private static final long ENABLED_ORGANIZATION_ID = 7;
    private static final long CHILD_ORGANIZATION_ID = 8;
    private static final long DISABLED_ORGANIZATION_ID = 9;
    private static final long ENTERPRISE_ID = 100;

    static final Path DATABASE;
    static {
        try { DATABASE = Files.createTempFile("hermesx-users-", ".db"); }
        catch (java.io.IOException e) { throw new ExceptionInInitializerError(e); }
    }
    @DynamicPropertySource static void properties(DynamicPropertyRegistry registry) {
        registry.add("HRS_SYSTEM_DB_URL", () -> "jdbc:sqlite:" + DATABASE);
        registry.add("HRS_SYSTEM_ADMIN_USERNAME", () -> ADMIN_NAME);
        registry.add("HRS_SYSTEM_ADMIN_PASSWORD", () -> ADMIN_PASSWORD);
    }

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;
    @Autowired PasswordEncoder encoder;
    @Autowired IUserService userService;
    @Autowired UserMapper userMapper;
    @Autowired PlatformTransactionManager transactionManager;

    @BeforeEach void resetFixtures() {
        jdbc.update("DELETE FROM hrs_system_user");
        jdbc.update("DELETE FROM hrs_system_organization");
        jdbc.update("INSERT INTO hrs_system_organization(organization_id,organization_name,enterprise_id,status,create_by,update_by)"
                + " VALUES (?,'测试组织',?,1,'fixture','fixture')", ENABLED_ORGANIZATION_ID, ENTERPRISE_ID);
        jdbc.update("INSERT INTO hrs_system_organization(organization_id,parent_id,organization_name,enterprise_id,status,create_by,update_by)"
                + " VALUES (?,?,'子组织',?,1,'fixture','fixture')", CHILD_ORGANIZATION_ID, ENABLED_ORGANIZATION_ID, ENTERPRISE_ID);
        jdbc.update("INSERT INTO hrs_system_organization(organization_id,organization_name,enterprise_id,status,create_by,update_by)"
                + " VALUES (?,'停用组织',?,0,'fixture','fixture')", DISABLED_ORGANIZATION_ID, ENTERPRISE_ID);
    }

    @AfterAll static void cleanup() throws Exception { Files.deleteIfExists(DATABASE); }

    private String createBody(String userAccount) {
        return """
                {"userAccount":"%s","userPassword":"%s","userName":"学习用户","organizationId":%d}
                """.formatted(userAccount, INITIAL_PASSWORD, ENABLED_ORGANIZATION_ID);
    }

    private long createUser(String userAccount) throws Exception {
        String responseBody = mvc.perform(post(USER_API + "add-user")
                        .with(httpBasic(ADMIN_NAME, ADMIN_PASSWORD)).with(csrf())
                        .contentType("application/json").content(createBody(userAccount)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.resultData.userPassword").doesNotExist())
                .andExpect(jsonPath("$.resultData.userStatus").value(1))
                .andExpect(jsonPath("$.resultData.userEmploymentState").value(1))
                .andExpect(jsonPath("$.resultData.organizationName").value("测试组织"))
                .andExpect(jsonPath("$.resultData.enterpriseId").value(ENTERPRISE_ID))
                .andReturn().getResponse().getContentAsString();
        return json.readTree(responseBody).get("resultData").get("userId").asLong();
    }

    private String listBody(String filterJson) {
        return "{\"pageNum\":1,\"pageSize\":20,\"filterList\":[" + filterJson + "]}";
    }

    @Test void fullLifecycleKeepsPasswordHashedAndAuditFields() throws Exception {
        long userId = createUser("learner");
        String passwordHash = jdbc.queryForObject(
                "SELECT user_password FROM hrs_system_user WHERE user_id=?", String.class, userId);
        assertThat(passwordHash).isNotEqualTo(INITIAL_PASSWORD);
        assertThat(encoder.matches(INITIAL_PASSWORD, passwordHash)).isTrue();
        assertThat(jdbc.queryForObject("SELECT create_by FROM hrs_system_user WHERE user_id=?", String.class, userId))
                .isEqualTo(ADMIN_NAME);

        mvc.perform(get(USER_API + "detail-user/{userId}", userId).with(user("manager").roles("SYSTEM_ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resultData.organizationId").value(ENABLED_ORGANIZATION_ID))
                .andExpect(jsonPath("$.resultData.userPassword").doesNotExist());

        mvc.perform(post(USER_API + "edit-user").with(user("editor").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content("""
                                {"userId":%d,"userName":"新姓名","userNickname":"花名","userEmploymentState":0,
                                 "userStatus":0,"userOrder":0}
                                """.formatted(userId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resultData.userName").value("新姓名"))
                .andExpect(jsonPath("$.resultData.userEmploymentState").value(0))
                .andExpect(jsonPath("$.resultData.updateBy").value("editor"))
                // 编辑请求未提交组织，表示解除归属，同时清空继承的企业与组织名称。
                .andExpect(jsonPath("$.resultData.organizationId").isEmpty())
                .andExpect(jsonPath("$.resultData.organizationName").isEmpty())
                .andExpect(jsonPath("$.resultData.enterpriseId").isEmpty());
        assertThat(jdbc.queryForObject("SELECT user_password FROM hrs_system_user WHERE user_id=?", String.class, userId))
                .isEqualTo(passwordHash);

        mvc.perform(post(USER_API + "delete-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json").content("{\"userId\":" + userId + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resultCode").value("200"))
                .andExpect(jsonPath("$.resultData").value(true));
        assertThat(jdbc.queryForObject("SELECT delete_flag FROM hrs_system_user WHERE user_id=?", Integer.class, userId))
                .isEqualTo(1);
        mvc.perform(get(USER_API + "detail-user/{userId}", userId).with(user("manager").roles("SYSTEM_ADMIN")))
                .andExpect(status().isNotFound());
        mvc.perform(post(USER_API + "list-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json").content(listBody("")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.resultData.total").value(0));
        mvc.perform(post(USER_API + "delete-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json").content("{\"userId\":" + userId + "}"))
                .andExpect(status().isNotFound());
    }

    @Test void duplicateAccountStaysReservedAfterSoftDelete() throws Exception {
        long userId = createUser("first");
        createUser("second");
        mvc.perform(post(USER_API + "add-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json").content(createBody("first")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.resultCode").value("USERNAME_EXISTS"));
        mvc.perform(post(USER_API + "delete-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json").content("{\"userId\":" + userId + "}"))
                .andExpect(status().isOk());
        // 逻辑删除后账号仍占用，只返回统一的「登录账号已存在」，不区分占用账号是否已删除。
        mvc.perform(post(USER_API + "add-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json").content(createBody("first")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.resultCode").value("USERNAME_EXISTS"))
                .andExpect(jsonPath("$.resultMsg").value("登录账号已存在。"));
    }

    @Test void changeUserStatusOnlyTouchesAccountStatus() throws Exception {
        long userId = createUser("status-target");
        // 先把资料改成非默认值，用来证明启停不会覆盖其他字段。
        mvc.perform(post(USER_API + "edit-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content("""
                                {"userId":%d,"userName":"启停校验","userNickname":"花名保留","userRemark":"备注保留",
                                 "userEmploymentState":1,"userStatus":1,"userOrder":77,"organizationId":%d}
                                """.formatted(userId, ENABLED_ORGANIZATION_ID)))
                .andExpect(status().isOk());

        mvc.perform(post(USER_API + "change-user-status").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content("{\"userId\":" + userId + ",\"userStatus\":0}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resultCode").value("200"))
                .andExpect(jsonPath("$.resultData.userStatus").value(0))
                // 启停只改状态，其他资料字段必须原样保留。
                .andExpect(jsonPath("$.resultData.userName").value("启停校验"))
                .andExpect(jsonPath("$.resultData.userNickname").value("花名保留"))
                .andExpect(jsonPath("$.resultData.userRemark").value("备注保留"))
                .andExpect(jsonPath("$.resultData.userOrder").value(77))
                .andExpect(jsonPath("$.resultData.userEmploymentState").value(1))
                .andExpect(jsonPath("$.resultData.updateBy").value("manager"));
        assertThat(jdbc.queryForObject("SELECT user_status FROM hrs_system_user WHERE user_id=?", Integer.class, userId))
                .isZero();

        // 重新启用：与在职状态解耦，离职用户也能直接启用。
        jdbc.update("UPDATE hrs_system_user SET user_employment_state=0 WHERE user_id=?", userId);
        mvc.perform(post(USER_API + "change-user-status").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content("{\"userId\":" + userId + ",\"userStatus\":1}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resultData.userStatus").value(1))
                .andExpect(jsonPath("$.resultData.userEmploymentState").value(0));
    }

    @Test void changeUserStatusRejectsInvalidTargetAndMissingUser() throws Exception {
        for (String invalidBody : new String[]{
                "{}",
                "{\"userId\":0,\"userStatus\":1}",
                "{\"userId\":-1,\"userStatus\":1}",
                "{\"userStatus\":1}",
                "{\"userId\":1}",
                "{\"userId\":1,\"userStatus\":2}",
                "{\"userId\":1,\"userStatus\":-1}"}) {
            mvc.perform(post(USER_API + "change-user-status").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                            .contentType("application/json").content(invalidBody))
                    .andExpect(status().isBadRequest());
        }
        mvc.perform(post(USER_API + "change-user-status").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json").content("{\"userId\":999999,\"userStatus\":0}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.resultCode").value("USER_NOT_FOUND"));
        // CSRF 仍由 Java 校验：缺 token 的启停请求必须被拒绝。
        mvc.perform(post(USER_API + "change-user-status").with(user("manager").roles("SYSTEM_ADMIN"))
                        .contentType("application/json").content("{\"userId\":1,\"userStatus\":0}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.resultCode").value("CSRF_INVALID"));
    }

    @Test void listFiltersByPositionJobAndSex() throws Exception {
        long firstUserId = createUser("filter-first");
        mvc.perform(post(USER_API + "edit-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content("""
                                {"userId":%d,"userName":"岗位甲","userEmploymentState":1,"userStatus":1,"userOrder":0,
                                 "userPosition":"应付会计","userJob":"财务岗","userSex":1}
                                """.formatted(firstUserId)))
                .andExpect(status().isOk());
        long secondUserId = createUser("filter-second");
        mvc.perform(post(USER_API + "edit-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content("""
                                {"userId":%d,"userName":"岗位乙","userEmploymentState":1,"userStatus":1,"userOrder":0,
                                 "userPosition":"前端工程师","userJob":"研发岗","userSex":0}
                                """.formatted(secondUserId)))
                .andExpect(status().isOk());

        // 岗位、职位按包含匹配，性别精确匹配。
        mvc.perform(post(USER_API + "list-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content(listBody("{\"fieldName\":\"userPosition\",\"comparison\":\"LIKE\",\"fieldValue\":\"会计\"}")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resultData.total").value(1))
                .andExpect(jsonPath("$.resultData.list[0].userId").value(firstUserId));
        mvc.perform(post(USER_API + "list-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content(listBody("{\"fieldName\":\"userJob\",\"comparison\":\"LIKE\",\"fieldValue\":\"研发\"}")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resultData.total").value(1))
                .andExpect(jsonPath("$.resultData.list[0].userId").value(secondUserId));
        mvc.perform(post(USER_API + "list-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content(listBody("{\"fieldName\":\"userSex\",\"comparison\":\"EQUAL\",\"fieldValue\":1}")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resultData.total").value(1))
                .andExpect(jsonPath("$.resultData.list[0].userId").value(firstUserId));

        // 三个条件取交集：不同用户不会同时命中。
        mvc.perform(post(USER_API + "list-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content(listBody("{\"fieldName\":\"userPosition\",\"comparison\":\"LIKE\",\"fieldValue\":\"会计\"},"
                                + "{\"fieldName\":\"userSex\",\"comparison\":\"EQUAL\",\"fieldValue\":0}")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.resultData.total").value(0));
    }

    @Test void listRejectsInvalidPositionJobAndSexFilters() throws Exception {
        for (String invalidListBody : new String[]{
                // 岗位/职位只接受 LIKE，且不能为空
                listBody("{\"fieldName\":\"userPosition\",\"comparison\":\"EQUAL\",\"fieldValue\":\"会计\"}"),
                listBody("{\"fieldName\":\"userPosition\",\"comparison\":\"LIKE\",\"fieldValue\":\"  \"}"),
                listBody("{\"fieldName\":\"userJob\",\"comparison\":\"EQUAL\",\"fieldValue\":\"研发岗\"}"),
                // 岗位超长
                listBody("{\"fieldName\":\"userPosition\",\"comparison\":\"LIKE\",\"fieldValue\":\"" + "x".repeat(101) + "\"}"),
                // 性别只接受 0/1
                listBody("{\"fieldName\":\"userSex\",\"comparison\":\"EQUAL\",\"fieldValue\":2}"),
                listBody("{\"fieldName\":\"userSex\",\"comparison\":\"LIKE\",\"fieldValue\":1}")}) {
            mvc.perform(post(USER_API + "list-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                            .contentType("application/json").content(invalidListBody))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.resultCode").value("INVALID_REQUEST"));
        }
    }

    @Test void listSupportsKeywordStatesAndStableOrder() throws Exception {
        long firstUserId = createUser("first");
        long secondUserId = createUser("second");
        assertThat(secondUserId).isGreaterThan(firstUserId);
        mvc.perform(post(USER_API + "list-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content("{\"pageNum\":2,\"pageSize\":1,\"filterList\":["
                                + "{\"fieldName\":\"userStatus\",\"comparison\":\"EQUAL\",\"fieldValue\":1}]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resultData.total").value(2))
                .andExpect(jsonPath("$.resultData.pages").value(2))
                // 排序为 user_order 升序、同值按 userId 倒序，第 2 页是较早创建的用户。
                .andExpect(jsonPath("$.resultData.list[0].userId").value(firstUserId));
        mvc.perform(post(USER_API + "list-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content(listBody("{\"fieldName\":\"keyword\",\"comparison\":\"LIKE\",\"fieldValue\":\"' OR 1=1 --\"}")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.resultData.total").value(0));
        mvc.perform(post(USER_API + "list-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content(listBody("{\"fieldName\":\"userEmploymentState\",\"comparison\":\"EQUAL\",\"fieldValue\":0}")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.resultData.total").value(0));
    }

    @Test void organizationScopeFiltersDirectAndDescendantMembers() throws Exception {
        long parentMemberId = createUser("parent-member");
        mvc.perform(post(USER_API + "add-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content("""
                                {"userAccount":"child-member","userPassword":"%s","userName":"子组织用户","organizationId":%d}
                                """.formatted(INITIAL_PASSWORD, CHILD_ORGANIZATION_ID)))
                .andExpect(status().isCreated());
        mvc.perform(post(USER_API + "list-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content(listBody("{\"fieldName\":\"organizationId\",\"comparison\":\"EQUAL\",\"fieldValue\":"
                                + ENABLED_ORGANIZATION_ID + "}")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resultData.total").value(1))
                .andExpect(jsonPath("$.resultData.list[0].userId").value(parentMemberId));
        mvc.perform(post(USER_API + "list-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content(listBody("{\"fieldName\":\"organizationId\",\"comparison\":\"EQUAL\",\"fieldValue\":"
                                + ENABLED_ORGANIZATION_ID + "},"
                                + "{\"fieldName\":\"includeDescendants\",\"comparison\":\"EQUAL\",\"fieldValue\":true}")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.resultData.total").value(2));
        // 企业归属由组织继承，按企业筛选可同时命中父子组织成员。
        mvc.perform(post(USER_API + "list-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content(listBody("{\"fieldName\":\"enterpriseId\",\"comparison\":\"EQUAL\",\"fieldValue\":"
                                + ENTERPRISE_ID + "}")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.resultData.total").value(2));
        mvc.perform(post(USER_API + "list-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content(listBody("{\"fieldName\":\"enterpriseId\",\"comparison\":\"EQUAL\",\"fieldValue\":999}")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.resultData.total").value(0));
    }

    @Test void disabledOrganizationCannotReceiveNewMembersButKeepsExistingOnes() throws Exception {
        mvc.perform(post(USER_API + "add-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content("""
                                {"userAccount":"disabled-org","userPassword":"%s","userName":"停用组织用户","organizationId":%d}
                                """.formatted(INITIAL_PASSWORD, DISABLED_ORGANIZATION_ID)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.resultCode").value("ORGANIZATION_DISABLED"));
        long userId = createUser("kept-member");
        // 组织在用户建档后停用，编辑保留原归属必须成功，不能把用户挤出停用组织。
        jdbc.update("UPDATE hrs_system_organization SET status=0 WHERE organization_id=?", ENABLED_ORGANIZATION_ID);
        mvc.perform(post(USER_API + "edit-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content("""
                                {"userId":%d,"userName":"保留归属","userEmploymentState":1,"userStatus":1,
                                 "userOrder":0,"organizationId":%d}
                                """.formatted(userId, ENABLED_ORGANIZATION_ID)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resultData.organizationId").value(ENABLED_ORGANIZATION_ID));
        // 换到另一个停用组织属于新调入，必须拒绝。
        mvc.perform(post(USER_API + "edit-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content("""
                                {"userId":%d,"userName":"调入停用","userEmploymentState":1,"userStatus":1,
                                 "userOrder":0,"organizationId":%d}
                                """.formatted(userId, DISABLED_ORGANIZATION_ID)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.resultCode").value("ORGANIZATION_DISABLED"));
    }

    @Test void organizationRenameSyncsMemberSnapshot() throws Exception {
        createUser("rename-target");
        mvc.perform(post("/api/system/organization/edit-organization")
                        .with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content("""
                                {"organizationId":%d,"parentId":0,"name":"改名后的组织","sort":0,"status":1,
                                 "enterpriseId":%d}
                                """.formatted(ENABLED_ORGANIZATION_ID, ENTERPRISE_ID)))
                .andExpect(status().isOk());
        assertThat(jdbc.queryForObject("SELECT organization_name FROM hrs_system_user WHERE user_account=?",
                String.class, "rename-target")).isEqualTo("改名后的组织");
    }

    @Test void authenticationAuthorizationAndCsrfAreEnforced() throws Exception {
        mvc.perform(get(USER_API + "detail-user/1")).andExpect(status().isUnauthorized());
        mvc.perform(get(USER_API + "detail-user/1").with(httpBasic(ADMIN_NAME, "wrong")))
                .andExpect(status().isUnauthorized());
        mvc.perform(get(USER_API + "detail-user/1").with(user("ordinary").roles("USER")))
                .andExpect(status().isForbidden());
        mvc.perform(post(USER_API + "add-user").with(user("manager").roles("SYSTEM_ADMIN"))
                        .contentType("application/json").content(createBody("blocked")))
                .andExpect(status().isForbidden());
        assertThatThrownBy(() -> userService.get(1))
                .isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        // CSRF 端点保持在旧的 /api/system/users/csrf 路径，不随业务接口迁移。
        mvc.perform(get(CSRF_API).with(httpBasic(ADMIN_NAME, ADMIN_PASSWORD)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.resultData.token").isNotEmpty());
    }

    @Test void invalidInputCannotWriteOrLeakPassword() throws Exception {
        for (String requestBody : new String[]{
                "{}",
                createBody("x").replace(INITIAL_PASSWORD, "short"),
                createBody("x").replace("学习用户", " "),
                createBody("x").replace(ENABLED_ORGANIZATION_ID + "}", "0}"),
                createBody("x").replace(ENABLED_ORGANIZATION_ID + "}", ENABLED_ORGANIZATION_ID + ",\"userStatus\":2}"),
                createBody("x").replace(ENABLED_ORGANIZATION_ID + "}", ENABLED_ORGANIZATION_ID + ",\"roleIds\":[1]}"),
                createBody("x").replace(INITIAL_PASSWORD, "中".repeat(25))}) {
            mvc.perform(post(USER_API + "add-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                            .contentType("application/json").content(requestBody))
                    .andExpect(status().isBadRequest())
                    .andExpect(content().string(not(containsString(INITIAL_PASSWORD))));
        }
        for (String invalidListBody : new String[]{
                "{\"pageNum\":0,\"pageSize\":20,\"filterList\":[]}",
                "{\"pageNum\":1,\"pageSize\":101,\"filterList\":[]}",
                listBody("{\"fieldName\":\"userStatus\",\"comparison\":\"EQUAL\",\"fieldValue\":2}"),
                listBody("{\"fieldName\":\"organizationId\",\"comparison\":\"EQUAL\",\"fieldValue\":-1}"),
                // 「包含下级」必须同时提供组织条件。
                listBody("{\"fieldName\":\"includeDescendants\",\"comparison\":\"EQUAL\",\"fieldValue\":true}"),
                listBody("{\"fieldName\":\"keyword\",\"comparison\":\"EQUAL\",\"fieldValue\":\"x\"}"),
                listBody("{\"fieldName\":\"unknownField\",\"comparison\":\"EQUAL\",\"fieldValue\":1}")}) {
            mvc.perform(post(USER_API + "list-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                            .contentType("application/json").content(invalidListBody))
                    .andExpect(status().isBadRequest());
        }
        mvc.perform(get(USER_API + "detail-user/-1").with(user("manager").roles("SYSTEM_ADMIN")))
                .andExpect(status().isBadRequest());
        mvc.perform(post(USER_API + "edit-user").with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content("{\"userId\":999,\"userName\":\"未知\",\"userEmploymentState\":1,\"userStatus\":1,\"userOrder\":0}"))
                .andExpect(status().isNotFound());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM hrs_system_user", Integer.class)).isZero();
    }

    @Test void realBasicAndCsrfTokensSupportSuccessiveWrites() throws Exception {
        // 不使用 with(csrf())：真实获取 token 和 Cookie，覆盖认证后的 token 轮换。
        var firstTokenResponse = mvc.perform(get(CSRF_API).with(httpBasic(ADMIN_NAME, ADMIN_PASSWORD)))
                .andExpect(status().isOk()).andReturn();
        var session = (org.springframework.mock.web.MockHttpSession) firstTokenResponse.getRequest().getSession(false);
        String csrfToken = json.readTree(firstTokenResponse.getResponse().getContentAsString())
                .get("resultData").get("token").asText();
        var createdResponse = mvc.perform(post(USER_API + "add-user").session(session)
                        .with(httpBasic(ADMIN_NAME, ADMIN_PASSWORD))
                        .header("X-CSRF-TOKEN", csrfToken)
                        .contentType("application/json").content(createBody("csrf-user")))
                .andExpect(status().isCreated()).andReturn();
        long userId = json.readTree(createdResponse.getResponse().getContentAsString())
                .get("resultData").get("userId").asLong();
        var nextTokenResponse = mvc.perform(get(CSRF_API).session(session)
                        .with(httpBasic(ADMIN_NAME, ADMIN_PASSWORD)))
                .andExpect(status().isOk()).andReturn();
        csrfToken = json.readTree(nextTokenResponse.getResponse().getContentAsString())
                .get("resultData").get("token").asText();
        mvc.perform(post(USER_API + "delete-user").session(session).with(httpBasic(ADMIN_NAME, ADMIN_PASSWORD))
                        .header("X-CSRF-TOKEN", csrfToken)
                        .contentType("application/json").content("{\"userId\":" + userId + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resultCode").value("200"))
                .andExpect(jsonPath("$.resultData").value(true));
    }

    @Test void mapperInsertReturningParticipatesInSpringRollback() {
        // INSERT RETURNING 在 XML 中用 select 标签，但必须遵守写事务及回滚。
        var transaction = new TransactionTemplate(transactionManager);
        assertThatThrownBy(() -> transaction.execute(status -> {
            long userId = userMapper.insert(new CreateUserDTO("rollback-user", INITIAL_PASSWORD, "回滚用户",
                            null, null, null, null, null, null, null, null, null, 1, 1, 0, null),
                    encoder.encode(INITIAL_PASSWORD),
                    new UserOrganizationScopeDTO("测试组织", ENTERPRISE_ID), "test-operator");
            assertThat(userMapper.find(userId)).isPresent();
            throw new IllegalStateException("触发回滚");
        })).isInstanceOf(IllegalStateException.class);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM hrs_system_user WHERE user_account=?",
                Integer.class, "rollback-user")).isZero();
    }
}
