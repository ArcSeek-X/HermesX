/**
 * @file DictTypeQueryDTO.java
 * @description 分类分页入参：分组编码指定整棵子树，独立于通用筛选条件。
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.dto;

import hermesx.common.dto.FilterConditionDTO;
import hermesx.common.dto.PageQueryDTO;
import jakarta.validation.constraints.Pattern;
import java.util.List;

/** 分类查询包含指定分组自身与所有后代；空编码或未传表示全部分组。 */
public record DictTypeQueryDTO(
    /** 页码，从1开始，省略时为1。 */
    Integer pageNum,
    /** 每页条数，1～100，省略时为20。 */
    Integer pageSize,
    /** 分组编码，非空时须与分组创建时的编码规则一致。 */
    @Pattern(regexp="^(?:dc_[a-z][a-z0-9_]{0,95})?$") String dictCategoryCode,
    /** 分类名称、编码、启用状态条件，不包含分组ID。 */
    List<FilterConditionDTO> filterList) {

    /** 复用common的分页默认值；纯空白编码按查询全部处理。 */
    public DictTypeQueryDTO {
        var pagination = new PageQueryDTO(pageNum, pageSize, filterList);
        pageNum = pagination.pageNum();
        pageSize = pagination.pageSize();
        filterList = pagination.filterList();
        dictCategoryCode = dictCategoryCode == null ? "" : dictCategoryCode.trim();
    }

    /** 转换为common分页对象，复用条件白名单及分页范围校验。 */
    public PageQueryDTO pageQuery() {
        return new PageQueryDTO(pageNum, pageSize, filterList);
    }
}
