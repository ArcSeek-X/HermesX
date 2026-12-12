/**
 * @file DictionaryApiIntegrationTest.java
 * @description Dictionary system contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system;
import com.fasterxml.jackson.databind.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import java.nio.file.*;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
/** 正式增量SQL和真实SQLite贯穿16个接口，覆盖事务、默认与关联保护。 */
@SpringBootTest(properties={"spring.cloud.nacos.discovery.enabled=false","spring.sql.init.mode=always","spring.sql.init.schema-locations=classpath:db/hrs-system-service.sql"})
@AutoConfigureMockMvc @WithMockUser(username="dict-test",roles="SYSTEM_ADMIN")
class DictionaryApiIntegrationTest {
    static final Path DATABASE;
    static { try { DATABASE=Files.createTempFile("hermesx-dictionary-",".db"); } catch(Exception e) { throw new ExceptionInInitializerError(e); } }
    @DynamicPropertySource static void properties(DynamicPropertyRegistry r) {
        r.add("HRS_SYSTEM_DB_URL",()->"jdbc:sqlite:"+DATABASE);r.add("HRS_SYSTEM_ADMIN_USERNAME",()->"dict-test");r.add("HRS_SYSTEM_ADMIN_PASSWORD",()->"test-only-dictionary-password");
    }
    @Autowired MockMvc mvc; @Autowired ObjectMapper json; @Autowired JdbcTemplate jdbc;
    @BeforeEach void clear() { for(String table:List.of("data","type","category")) jdbc.update("DELETE FROM hrs_system_dict_"+table); }
    /** HTTP helper preserves expected common envelope and status. */
    JsonNode postCall(String kind,String op,Object body,int status) throws Exception {
        var response=mvc.perform(post("/api/system/dict-"+kind+"/"+op+"-dict-"+kind).with(csrf()).contentType("application/json").content(json.writeValueAsString(body))).andExpect(status().is(status)).andExpect(jsonPath("$.resultCode").exists()).andReturn();
        return json.readTree(response.getResponse().getContentAsString());
    }
    /** 编码统一带业务前缀：分组 dc_、分类 dt_。 */
    Map<String,Object> group(long parent,String code) { return new LinkedHashMap<>(Map.of("parentId",parent,"dictCategoryName",code,"dictCategoryCode","dc_"+code,"sort",0)); }
    Map<String,Object> type(long parent,String code) { return new LinkedHashMap<>(Map.of("categoryId",parent,"dictTypeName",code,"dictTypeCode","dt_"+code,"status",1)); }
    Map<String,Object> value(long type,String code,boolean def) { return new LinkedHashMap<>(Map.of("dictTypeId",type,"dictLabel",code,"dictValue",code,"sort",0,"status",1,"dictTag","primary","isDefault",def)); }
    long add(String kind,Map<String,Object> data) throws Exception { return postCall(kind,"add",data,201).path("resultData").path("id").asLong(); }
    @Test void treeMoveCycleAndDeletionProtection() throws Exception {
        long root=add("category",group(0,"root")),child=add("category",group(root,"child"));
        var cycle=group(child,"root");cycle.put("id",root);postCall("category","edit",cycle,400);
        assertThat(postCall("category","delete",Map.of("id",root),409).path("resultCode").asText()).isEqualTo("DICT_CATEGORY_HAS_CHILDREN");
        mvc.perform(get("/api/system/dict-category/get-dict-category-tree")).andExpect(status().isOk()).andExpect(jsonPath("$.resultData[0].children[0].id").value(child));
        var moved=group(0,"child");moved.put("id",child);postCall("category","edit",moved,200);
        postCall("category","delete",Map.of("id",root),200);
        postCall("category","add",group(0,"root"),409);
    }
    @Test void categoryDeletionRejectsLinkedTypeWithInUseCode() throws Exception {
        long groupId=add("category",group(0,"linked_group"));
        add("type",type(groupId,"linked_type"));
        assertThat(postCall("category","delete",Map.of("id",groupId),409).path("resultCode").asText()).isEqualTo("DICT_CATEGORY_IN_USE");
    }
    @Test void defaultsAreAtomicAndOptionsExcludeDisabled() throws Exception {
        long g=add("category",group(0,"system")),t=add("type",type(g,"sample"));
        long first=add("data",value(t,"001",true)),second=add("data",value(t,"002",true));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM hrs_system_dict_data WHERE is_default=1",Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT is_default FROM hrs_system_dict_data WHERE id=?",Integer.class,first)).isZero();
        postCall("data","add",value(t,"001",true),409);
        assertThat(jdbc.queryForObject("SELECT id FROM hrs_system_dict_data WHERE is_default=1",Long.class)).isEqualTo(second);
        var disabled=value(t,"002",false);disabled.put("id",second);disabled.put("status",0);postCall("data","edit",disabled,200);
        mvc.perform(get("/api/system/dict-type/get-dict-options/dt_sample")).andExpect(status().isOk()).andExpect(jsonPath("$.resultData.options.length()").value(1)).andExpect(jsonPath("$.resultData.options[0].dictValue").value("001"));
        postCall("type","delete",Map.of("id",t),409);
        var off=type(g,"sample");off.put("id",t);off.put("status",0);postCall("type","edit",off,200);
        mvc.perform(get("/api/system/dict-type/get-dict-options/dt_sample")).andExpect(jsonPath("$.resultData.status").value(0)).andExpect(jsonPath("$.resultData.options.length()").value(0));
    }
    @Test void pagingIdentityAndValidation() throws Exception {
        long g=add("category",group(0,"system")),t=add("type",type(g,"sample"));long d=add("data",value(t,"001",false));
        for(String kind:List.of("category","type","data")) mvc.perform(get("/api/system/dict-"+kind+"/detail-dict-"+kind+"/"+(kind.equals("category")?g:kind.equals("type")?t:d))).andExpect(status().isOk()).andExpect(jsonPath("$.resultData.deleteFlag").doesNotExist());
        postCall("type","list",Map.of("pageNum",1,"pageSize",20,"filterList",List.of()),200);
        postCall("data","list",Map.of("filterList",List.of()),400);
        var result=postCall("data","list",Map.of("filterList",List.of(Map.of("fieldName","dictTypeId","comparison","EQUAL","fieldValue",t))),200);assertThat(result.path("resultData").path("total").asInt()).isEqualTo(1);
        var changed=value(t,"changed",false);changed.put("id",d);postCall("data","edit",changed,409);
        var bad=value(t,"003",true);bad.put("status",0);postCall("data","add",bad,400);
        postCall("data","delete",Map.of("id",d),200);postCall("type","delete",Map.of("id",t),200);postCall("category","delete",Map.of("id",g),200);
    }
    /** 真实HTTP/SQLite验证编码范围、空值查询全部、分页及无效条件。 */
    @Test void classificationQueryUsesTopLevelCategoryCode() throws Exception {
        long root=add("category",group(0,"system")),child=add("category",group(root,"organization"));
        long other=add("category",group(0,"research"));
        add("type",type(root,"system_status"));
        add("type",type(child,"organization_type"));
        add("type",type(child,"organization_nature"));
        add("type",type(other,"research_type"));
        var query=new LinkedHashMap<String,Object>(Map.of("dictCategoryCode","dc_organization","pageNum",1,"pageSize",1,"filterList",List.of()));
        var result=postCall("type","list",query,200).path("resultData");
        assertThat(result.path("total").asInt()).isEqualTo(2);
        assertThat(result.path("pages").asInt()).isEqualTo(2);
        assertThat(result.path("list").size()).isEqualTo(1);
        assertThat(result.path("list").get(0).path("categoryId").asLong()).isEqualTo(child);
        long firstId=result.path("list").get(0).path("id").asLong();
        query.put("pageNum",2);
        assertThat(postCall("type","list",query,200).path("resultData").path("list").get(0).path("id").asLong()).isNotEqualTo(firstId);
        query.put("pageNum",1);query.put("pageSize",20);query.put("dictCategoryCode","dc_system");
        assertThat(postCall("type","list",query,200).path("resultData").path("total").asInt()).isEqualTo(3);
        query.put("dictCategoryCode","dc_organization");
        query.put("filterList",List.of(Map.of("fieldName","dictTypeName","comparison","LIKE","fieldValue","nature")));
        assertThat(postCall("type","list",query,200).path("resultData").path("total").asInt()).isEqualTo(1);
        query.put("filterList",List.of());
        for(String code:List.of("","   ")) {
            query.put("dictCategoryCode",code);
            assertThat(postCall("type","list",query,200).path("resultData").path("total").asInt()).isEqualTo(4);
        }
        query.remove("dictCategoryCode");
        assertThat(postCall("type","list",query,200).path("resultData").path("total").asInt()).isEqualTo(4);
        query.put("dictCategoryCode",null);
        assertThat(postCall("type","list",query,200).path("resultData").path("total").asInt()).isEqualTo(4);
        query.put("dictCategoryCode","dc_missing_group");
        assertThat(postCall("type","list",query,404).path("resultCode").asText()).isEqualTo("DICT_CATEGORY_NOT_FOUND");
        query.put("dictCategoryCode","dc_invalid' OR 1=1");postCall("type","list",query,400);
        query.put("dictCategoryCode","");query.put("pageNum",0);postCall("type","list",query,400);
        query.put("pageNum",1);query.put("filterList",List.of(Map.of("fieldName","categoryId","comparison","EQUAL","fieldValue",child)));
        postCall("type","list",query,400);
        long removed=add("category",group(0,"removed_group"));
        postCall("category","delete",Map.of("id",removed),200);
        postCall("type","list",Map.of("dictCategoryCode","dc_removed_group"),404);
    }
    /** 父节点无直接分类时仍聚合多层后代；分页、筛选与总数保持同一范围。 */
    @Test void parentScopeIncludesAllDescendantsWithoutLeakingSiblingBranches() throws Exception {
        long root=add("category",group(0,"system_management"));
        long branch=add("category",group(root,"organization_hr"));
        long leaf=add("category",group(branch,"organization_archive"));
        long deep=add("category",group(leaf,"employment"));
        long sibling=add("category",group(root,"account"));
        long outside=add("category",group(0,"research"));
        long directType=add("type",type(branch,"hr_status"));
        long leafType=add("type",type(leaf,"organization_type"));
        long disabledType=add("type",type(leaf,"organization_nature"));
        long deepType=add("type",type(deep,"employment_status"));
        add("type",type(sibling,"account_status"));
        add("type",type(outside,"research_status"));
        jdbc.update("UPDATE hrs_system_dict_type SET status=0 WHERE id=?",disabledType);
        var query=new LinkedHashMap<String,Object>(Map.of("dictCategoryCode","dc_system_management","pageNum",1,"pageSize",20));
        assertThat(postCall("type","list",query,200).path("resultData").path("total").asInt()).isEqualTo(5);
        query.put("dictCategoryCode","dc_organization_hr");query.put("pageSize",2);
        Set<Long> returnedIds=new HashSet<>();
        for(int page=1;page<=2;page++) {
            query.put("pageNum",page);
            var result=postCall("type","list",query,200).path("resultData");
            assertThat(result.path("total").asInt()).isEqualTo(4);
            assertThat(result.path("pages").asInt()).isEqualTo(2);
            assertThat(result.path("list").size()).isEqualTo(2);
            result.path("list").forEach(row -> assertThat(returnedIds.add(row.path("id").asLong())).isTrue());
        }
        assertThat(returnedIds).containsExactlyInAnyOrder(directType,leafType,disabledType,deepType);
        query.put("pageNum",1);query.put("pageSize",20);
        query.put("filterList",List.of(Map.of("fieldName","dictTypeName","comparison","LIKE","fieldValue","organization"),Map.of("fieldName","status","comparison","EQUAL","fieldValue",1)));
        var filtered=postCall("type","list",query,200).path("resultData");
        assertThat(filtered.path("total").asInt()).isEqualTo(1);
        assertThat(filtered.path("list").get(0).path("id").asLong()).isEqualTo(leafType);
        query.remove("filterList");query.put("dictCategoryCode","dc_employment");
        assertThat(postCall("type","list",query,200).path("resultData").path("total").asInt()).isEqualTo(1);
        jdbc.update("UPDATE hrs_system_dict_type SET delete_flag=1 WHERE id=?",leafType);
        query.put("dictCategoryCode","dc_organization_hr");
        assertThat(postCall("type","list",query,200).path("resultData").path("total").asInt()).isEqualTo(3);
        var moved=group(outside,"organization_hr");moved.put("id",branch);postCall("category","edit",moved,200);
        query.put("dictCategoryCode","dc_system_management");
        assertThat(postCall("type","list",query,200).path("resultData").path("total").asInt()).isEqualTo(1);
        query.put("dictCategoryCode","dc_organization_hr");
        assertThat(postCall("type","list",query,200).path("resultData").path("total").asInt()).isEqualTo(3);
    }
    @Test void csrfAndUnauthenticatedKeepCommonEnvelope() throws Exception {
        mvc.perform(post("/api/system/dict-category/add-dict-category").contentType("application/json").content("{}")).andExpect(status().isForbidden()).andExpect(jsonPath("$.resultCode").value("CSRF_INVALID"));
        mvc.perform(get("/api/system/dict-category/get-dict-category-tree").with(anonymous())).andExpect(status().isUnauthorized());
    }
    /** 编码翻译：无百度密钥时走拼音兜底，返回不带业务前缀的合法编码。 */
    @Test void translationCodeHasNoPrefixWithoutExternalTranslation() throws Exception {
        var response=mvc.perform(post("/api/system/dict-code/get-translation-code").with(csrf()).contentType("application/json")
            .content(json.writeValueAsString(Map.of("kind","type","name","组织性质"))))
            .andExpect(status().isOk()).andExpect(jsonPath("$.resultCode").value("200")).andReturn();
        String code=json.readTree(response.getResponse().getContentAsString()).path("resultData").asText();
        assertThat(code).matches("^[a-z][a-z0-9_]{0,95}$");
        mvc.perform(post("/api/system/dict-code/get-translation-code").with(csrf()).contentType("application/json")
            .content(json.writeValueAsString(Map.of("kind","data","name","组织性质")))).andExpect(status().isBadRequest());
    }
    /** 写入编码缺少业务前缀时由服务端补齐后再落库。 */
    @Test void writeCodeWithoutPrefixIsNormalized() throws Exception {
        var groupData=group(0,"prefix_probe");groupData.put("dictCategoryCode","prefix_probe");
        long groupId=add("category",groupData);
        var typeData=type(groupId,"type_probe");typeData.put("dictTypeCode","type_probe");
        long typeId=add("type",typeData);
        assertThat(jdbc.queryForObject("SELECT dict_category_code FROM hrs_system_dict_category WHERE id=?",String.class,groupId)).isEqualTo("dc_prefix_probe");
        assertThat(jdbc.queryForObject("SELECT dict_type_code FROM hrs_system_dict_type WHERE id=?",String.class,typeId)).isEqualTo("dt_type_probe");
    }
}
