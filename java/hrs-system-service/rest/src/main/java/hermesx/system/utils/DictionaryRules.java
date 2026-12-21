/**
 * @file DictionaryRules.java
 * @description Dictionary utils contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.utils;
import hermesx.common.dto.*;
import hermesx.common.enums.FilterOperatorEnum;
import hermesx.common.rest.ResultCodeEnum;
import hermesx.system.exception.ManagementException;
import java.util.*;
/** 字典查询的显式白名单校验，不接受SQL列名或任意表达式。 */
public final class DictionaryRules {
    private DictionaryRules() {}
    /** 分组编码前缀。 */
    public static final String CATEGORY_PREFIX = "dc_";
    /** 分类编码前缀。 */
    public static final String TYPE_PREFIX = "dt_";
    public static final String ORGANIZATIONAL_NATURE_CODE = "dt_organizational_nature";
    public static final String ORGANIZATION_TYPE_CODE = "dt_organization_type";
    /** 无效输入统一走common参数错误。 */
    public static ManagementException invalid() { return ManagementException.invalid(ResultCodeEnum.INVALID_REQUEST,"字典字段、条件或分页参数不合法"); }
    /** 可选备注的空输入规范为NULL。 */
    public static String remark(String value) { return value==null || value.isBlank()?null:value.trim(); }
    /** 写入前补齐业务前缀；已带前缀时保持原值，避免重复拼接。 */
    public static String withPrefix(String prefix, String value) {
        String trimmed=value==null?"":value.trim();
        return trimmed.startsWith(prefix)?trimmed:prefix+trimmed;
    }
    /** 校验白名单及值类型；包含匹配由SQL instr实现，不把用户输入作为LIKE模式。 */
    public static Map<String,Object> filters(PageQueryDTO query,boolean data) {
        if(query.pageNum()<1 || query.pageSize()<1 || query.pageSize()>100 || query.filterList().size()>4) throw invalid();
        Set<String> text=data?Set.of("dictLabel","dictValue"):Set.of("dictTypeName","dictTypeCode");
        String parent=data?"dictTypeId":"categoryId";
        Map<String,Object> result=new HashMap<>();
        for(var filter:query.filterList()) {
            if(filter==null || filter.fieldName()==null || result.containsKey(filter.fieldName())) throw invalid();
            String field=filter.fieldName(); Object value=filter.fieldValue();
            if(text.contains(field)) {
                if(filter.comparison()!=FilterOperatorEnum.LIKE || !(value instanceof String s) || s.isBlank() || s.length()>100) throw invalid();
                value=((String)value).trim();
            } else if(field.equals("status")) {
                if(filter.comparison()!=FilterOperatorEnum.EQUAL || !(value instanceof Integer n) || (n!=0 && n!=1)) throw invalid();
            } else if(data && field.equals(parent)) {
                if(filter.comparison()!=FilterOperatorEnum.EQUAL || !(value instanceof Integer || value instanceof Long) || ((Number)value).longValue()<1) throw invalid();
                value=((Number)value).longValue();
            } else throw invalid();
            result.put(field,value);
        }
        if(data && !result.containsKey(parent)) throw invalid();
        return result;
    }
}
