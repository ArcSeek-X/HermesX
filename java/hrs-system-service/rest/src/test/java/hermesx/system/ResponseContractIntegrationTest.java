package hermesx.system;

import com.fasterxml.jackson.databind.*;
import hermesx.common.rest.*;
import hermesx.system.enums.SystemResultCodeEnum;
import jakarta.servlet.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.*;
import org.springframework.test.context.*;
import org.springframework.test.web.servlet.*;
import org.springframework.web.bind.annotation.*;
import java.nio.file.*;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;

/** 验证同一协议覆盖MVC、安全过滤器及容器错误边界，而不只检查成功Controller。 */
@SpringBootTest(properties={"spring.cloud.nacos.discovery.enabled=false",
    "spring.sql.init.mode=always",
    "spring.sql.init.schema-locations=classpath:db/hrs-system-service.sql"})
@AutoConfigureMockMvc
@ActiveProfiles("response-contract-test")
@Import(ResponseContractIntegrationTest.ProbeController.class)
class ResponseContractIntegrationTest {
    private static final String USER_LIST_API = "/api/system/user/list-user";
    private static final String USER_DETAIL_API = "/api/system/user/detail-user/";
    private static final String CSRF_API = "/api/system/users/csrf";
    private static final String ADMIN_NAME = "response-manager";
    private static final String ADMIN_PASSWORD = "test-only-response-password";
    private static final String EMPTY_QUERY = "{\"pageNum\":1,\"pageSize\":20,\"filterList\":[]}";

    static final Path DATABASE;
    static {
        try { DATABASE=Files.createTempFile("hermesx-response-", ".db"); }
        catch(java.io.IOException e) { throw new ExceptionInInitializerError(e); }
    }
    @DynamicPropertySource static void properties(DynamicPropertyRegistry registry) {
        registry.add("HRS_SYSTEM_DB_URL",()->"jdbc:sqlite:"+DATABASE);
        registry.add("HRS_SYSTEM_ADMIN_USERNAME",()->ADMIN_NAME);
        registry.add("HRS_SYSTEM_ADMIN_PASSWORD",()->ADMIN_PASSWORD);
    }
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @AfterAll static void cleanup() throws Exception { Files.deleteIfExists(DATABASE); }
    void envelope(MvcResult result,int status,String code) throws Exception {
        assertThat(result.getResponse().getStatus()).isEqualTo(status);
        assertThat(result.getResponse().getContentType()).startsWith("application/json");
        JsonNode body=json.readTree(result.getResponse().getContentAsString());
        List<String> fields=new ArrayList<>();body.fieldNames().forEachRemaining(fields::add);
        assertThat(fields).containsExactlyInAnyOrder("resultCode","resultMsg","resultData");
        assertThat(body.get("resultCode").asText()).isEqualTo(code);
        assertThat(body.get("resultMsg").asText()).isNotBlank();
        if (!code.equals("200")) assertThat(body.get("resultData").isNull()).isTrue();
    }
    @Test void commonAndBusinessCodesAreUnique() {
        Set<String> codes=new HashSet<>();
        for (ResultCode code:ResultCodeEnum.values()) assertThat(codes.add(code.getCode())).isTrue();
        for (ResultCode code:SystemResultCodeEnum.values()) assertThat(codes.add(code.getCode())).isTrue();
    }
    @Test void successPaginationTreeAndCsrfAreWrappedExactlyOnce() throws Exception {
        // 用户业务接口已迁移到 /api/system/user 动作式路径；CSRF 端点保持在原路径。
        for (MvcResult result:List.of(
                mvc.perform(post(USER_LIST_API).with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                        .contentType("application/json").content(EMPTY_QUERY)).andReturn(),
                mvc.perform(get("/api/system/organization/get-organization-tree").with(user("manager").roles("SYSTEM_ADMIN"))).andReturn(),
                mvc.perform(get("/api/system/menus/tree").with(user("manager").roles("SYSTEM_ADMIN"))).andReturn(),
                mvc.perform(get(CSRF_API).with(user("manager").roles("SYSTEM_ADMIN"))).andReturn())) {
            envelope(result,200,"200");
            assertThat(json.readTree(result.getResponse().getContentAsString()).get("resultData").has("resultCode")).isFalse();
        }
    }
    @Test void securityErrorsUseJsonAndPreserveAuthenticationChallenge() throws Exception {
        // 列表已改为 POST，未认证的 POST 会先被 CSRF 过滤器拒绝；认证挑战用 GET 详情验证。
        var missing=mvc.perform(get(USER_DETAIL_API+"1")).andReturn();
        envelope(missing,401,"UNAUTHENTICATED");
        assertThat(missing.getResponse().getHeader("WWW-Authenticate")).startsWith("Basic ");
        envelope(mvc.perform(get(USER_DETAIL_API+"1").with(httpBasic(ADMIN_NAME,"wrong"))).andReturn(),401,"UNAUTHENTICATED");
        envelope(mvc.perform(get(USER_DETAIL_API+"1").with(user("ordinary").roles("USER"))).andReturn(),403,"FORBIDDEN");
        envelope(mvc.perform(post(USER_LIST_API).with(user("manager").roles("SYSTEM_ADMIN"))
                .contentType("application/json").content(EMPTY_QUERY)).andReturn(),403,"CSRF_INVALID");
        envelope(mvc.perform(post(USER_LIST_API).with(user("manager").roles("SYSTEM_ADMIN")).with(csrf().useInvalidToken())
                .contentType("application/json").content(EMPTY_QUERY)).andReturn(),403,"CSRF_INVALID");
    }
    @Test void protocolAndValidationErrorsUseTheSameEnvelope() throws Exception {
        envelope(mvc.perform(post(USER_LIST_API).with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                .contentType("application/json")
                .content("{\"pageNum\":0,\"pageSize\":20,\"filterList\":[]}")).andReturn(),400,"INVALID_REQUEST");
        envelope(mvc.perform(post(USER_LIST_API).with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                .contentType("application/json").content("{broken")).andReturn(),400,"INVALID_REQUEST");
        envelope(mvc.perform(get(USER_DETAIL_API+"999999").with(user("manager").roles("SYSTEM_ADMIN"))).andReturn(),404,"USER_NOT_FOUND");
        envelope(mvc.perform(get("/api/system/unknown").with(user("manager").roles("SYSTEM_ADMIN"))).andReturn(),404,"NOT_FOUND");
        var method=mvc.perform(patch(USER_LIST_API).with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())).andReturn();
        envelope(method,405,"METHOD_NOT_ALLOWED");assertThat(method.getResponse().getHeader("Allow")).contains("POST");
        envelope(mvc.perform(post(USER_LIST_API).with(user("manager").roles("SYSTEM_ADMIN")).with(csrf())
                .contentType("text/plain").content("text")).andReturn(),415,"UNSUPPORTED_MEDIA_TYPE");
        // 内容协商用组织树 GET 端点验证，避免被不存在的用户记录提前返回 404。
        envelope(mvc.perform(get("/api/system/organization/get-organization-tree")
                .with(user("manager").roles("SYSTEM_ADMIN")).accept("text/html")).andReturn(),406,"NOT_ACCEPTABLE");
    }
    @Test void internalErrorsAndErrorDispatchCannotLeakExceptionDetails() throws Exception {
        for(String path:List.of("unexpected","database")) {
            var result=mvc.perform(get("/test-response/"+path).with(user("manager").roles("SYSTEM_ADMIN"))).andReturn();
            envelope(result,path.equals("database")?503:500,path.equals("database")?"DATABASE_UNAVAILABLE":"INTERNAL_ERROR");
            assertThat(result.getResponse().getContentAsString()).doesNotContain("private-secret","stackTrace","SELECT");
        }
        var challenge=mvc.perform(get("/error").with(request -> { request.setDispatcherType(DispatcherType.ERROR); return request; })
                .requestAttr(RequestDispatcher.ERROR_STATUS_CODE,401)).andReturn();
        envelope(challenge,401,"UNAUTHENTICATED");
        assertThat(challenge.getResponse().getHeader("WWW-Authenticate")).startsWith("Basic ");
        envelope(mvc.perform(get("/error").with(request -> { request.setDispatcherType(DispatcherType.ERROR); return request; })
                .requestAttr(RequestDispatcher.ERROR_STATUS_CODE,500)).andReturn(),500,"INTERNAL_ERROR");
    }
    // 这些测试探针仅在专用测试profile出现，不会打入生产JAR。
    @RestController @Profile("response-contract-test")
    static class ProbeController {
        @GetMapping("/test-response/unexpected") void unexpected() { throw new IllegalArgumentException("private-secret"); }
        @GetMapping("/test-response/database") void database() {
            throw new org.springframework.dao.DataAccessResourceFailureException("SELECT private-secret");
        }
    }
}
