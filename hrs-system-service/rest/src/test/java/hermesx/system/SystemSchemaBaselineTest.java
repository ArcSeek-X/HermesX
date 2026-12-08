package hermesx.system;

import java.nio.file.Path;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import static org.assertj.core.api.Assertions.*;

/** 验证正式SQL的基线与逐段升级，使用临时SQLite。重复部署由手动工具的历史记录控制。 */
class SystemSchemaBaselineTest {
    @TempDir Path directory;

    private String formalSql() throws Exception {
        return new ClassPathResource("db/hrs-system-service.sql").getContentAsString(StandardCharsets.UTF_8);
    }

    /** 执行指定区间之外的SQL段；用于隔离单个升级段的验证。 */
    private void executeSegment(DriverManagerDataSource source, String sql, int start, int end) {
        new ResourceDatabasePopulator(new ByteArrayResource(sql.substring(start, end).getBytes(StandardCharsets.UTF_8)))
                .execute(source);
    }

    @Test void organizationMigrationPreservesPrimaryKeysAndParentPaths() throws Exception {
        var source = new DriverManagerDataSource("jdbc:sqlite:" + directory.resolve("organization.db"));
        String sql = formalSql();
        int organizationStart = sql.indexOf("-- BEGIN ORGANIZATION_20261124");
        int organizationEnd = sql.indexOf("-- END ORGANIZATION_20261124");
        executeSegment(source, sql, 0, organizationStart);
        var jdbc = new JdbcTemplate(source);
        jdbc.update("INSERT INTO hrs_system_organization(id,dept_name,enterprise_id,organization_id,create_by,update_by) "
                + "VALUES (7,'总部',100,2001,'fixture','fixture')");
        jdbc.update("INSERT INTO hrs_system_organization(id,parent_id,ancestors,dept_name,email,phone,leader,enterprise_id,organization_id,delete_flag,create_by,update_by) "
                + "VALUES (8,7,'7','研发部','rnd@example.com','010123','负责人',100,2001,1,'fixture','fixture')");
        // 组织迁移必须保留旧 id 作为 organization_id，并保持 parent_id 与 ancestors 指向不变。
        executeSegment(source, sql, organizationStart, organizationEnd);
        var organization = jdbc.queryForMap("SELECT * FROM hrs_system_organization WHERE organization_id=8");
        assertThat(organization).containsEntry("organization_name", "研发部").containsEntry("ancestors", "7")
                .containsEntry("organization_email", "rnd@example.com").containsEntry("organization_phone", "010123")
                .containsEntry("organization_leader", "负责人").containsEntry("delete_flag", 1)
                .containsEntry("organization_short_name", null).doesNotContainKey("id");
        assertThat(((Number) organization.get("parent_id")).longValue()).isEqualTo(7);
        assertThat(jdbc.queryForObject("PRAGMA integrity_check", String.class)).isEqualTo("ok");
    }

    @Test void userMigrationRebuildsTargetColumnsAndDropsLegacyOnes() throws Exception {
        var source = new DriverManagerDataSource("jdbc:sqlite:" + directory.resolve("user.db"));
        String sql = formalSql();
        int userStart = sql.indexOf("-- BEGIN USER_20261208");
        int userEnd = sql.indexOf("-- END USER_20261208");
        // 只执行基线之前的部分，得到旧用户表结构，再验证升级段整表重建的结果。
        executeSegment(source, sql, 0, userStart);
        var jdbc = new JdbcTemplate(source);
        List<String> legacyColumns = jdbc.queryForList("PRAGMA table_info(hrs_system_user)").stream()
                .map(column -> (String) column.get("name")).toList();
        assertThat(legacyColumns).contains("id", "username", "nickname", "dept_id", "last_login_time");

        executeSegment(source, sql, userStart, userEnd);
        List<String> targetColumns = jdbc.queryForList("PRAGMA table_info(hrs_system_user)").stream()
                .map(column -> (String) column.get("name")).toList();
        assertThat(targetColumns).hasSize(26)
                .startsWith("user_id", "user_account", "user_name", "user_nickname", "user_password")
                .contains("organization_id", "organization_name", "enterprise_id", "user_employment_state",
                        "user_status", "user_order", "delete_flag", "create_by", "update_by", "create_time", "update_time")
                .doesNotContain("id", "username", "nickname", "dept_id", "last_login_time");
        assertThat(jdbc.queryForList("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='hrs_system_user'")
                .stream().map(index -> (String) index.get("name")))
                .contains("uk_hrs_system_user_account", "idx_hrs_system_user_organization");
        assertThat(jdbc.queryForObject("PRAGMA integrity_check", String.class)).isEqualTo("ok");
    }

    @Test void userAccountStaysUniqueAndOrderingUsesUserId() throws Exception {
        var source = new DriverManagerDataSource("jdbc:sqlite:" + directory.resolve("account.db"));
        new ResourceDatabasePopulator(new ClassPathResource("db/hrs-system-service.sql")).execute(source);
        var jdbc = new JdbcTemplate(source);
        String insert = "INSERT INTO hrs_system_user(user_account,user_password,user_name,user_order,create_by,update_by) "
                + "VALUES (?,?,?,0,'fixture','fixture')";
        jdbc.update(insert, "learner", "test-hash", "学习用户");
        assertThatThrownBy(() -> jdbc.update(insert, "learner", "other-hash", "重复账号"))
                .isInstanceOf(DataAccessException.class);
        jdbc.update(insert, "second", "test-hash", "第二个用户");
        long firstUserId = jdbc.queryForObject("SELECT user_id FROM hrs_system_user WHERE user_account='learner'", Long.class);
        long secondUserId = jdbc.queryForObject("SELECT user_id FROM hrs_system_user WHERE user_account='second'", Long.class);
        assertThat(secondUserId).isGreaterThan(firstUserId);
        // 逻辑删除后账号仍保留，唯一索引继续覆盖已删除记录。
        jdbc.update("UPDATE hrs_system_user SET delete_flag=1 WHERE user_account='learner'");
        assertThatThrownBy(() -> jdbc.update(insert, "learner", "other-hash", "复用账号"))
                .isInstanceOf(DataAccessException.class);
    }

    @Test void activeMenuKeysStayUniqueAcrossRepeatedSoftDeleteAndRecreate() {
        var source = new DriverManagerDataSource("jdbc:sqlite:" + directory.resolve("menu.db"));
        new ResourceDatabasePopulator(new ClassPathResource("db/hrs-system-service.sql")).execute(source);
        var jdbc = new JdbcTemplate(source);
        jdbc.update("INSERT INTO hrs_system_menu(menu_code,menu_name,menu_type,create_by,update_by) "
                + "VALUES ('product','产品','module','fixture','fixture')");
        long parent = jdbc.queryForObject("SELECT id FROM hrs_system_menu WHERE menu_code='product'", Long.class);
        String insert = "INSERT INTO hrs_system_menu(menu_parent_id,menu_code,menu_name,menu_type,menu_route_path,"
                + "menu_page_path,create_by,update_by) VALUES (?,'kline','K线','page','/stock/kline','pages/Kline','fixture','fixture')";
        jdbc.update(insert, parent);
        assertThatThrownBy(() -> jdbc.update(insert, parent)).isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> jdbc.update("INSERT INTO hrs_system_menu(menu_parent_id,menu_code,menu_name,menu_type,"
                + "menu_route_path,menu_page_path,create_by,update_by) "
                + "VALUES (?,'another','重复路径','page','/stock/kline','pages/Other','fixture','fixture')", parent))
                .isInstanceOf(DataAccessException.class);
        for (int i = 0; i < 2; i++) {
            jdbc.update("UPDATE hrs_system_menu SET delete_flag=1 WHERE menu_code='kline' AND delete_flag=0");
            jdbc.update(insert, parent);
        }
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM hrs_system_menu WHERE menu_code='kline' AND delete_flag=1", Integer.class))
                .isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM hrs_system_menu WHERE menu_code='kline' AND delete_flag=0", Integer.class))
                .isEqualTo(1);
    }
}
