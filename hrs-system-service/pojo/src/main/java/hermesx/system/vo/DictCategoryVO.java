/**
 * @file DictCategoryVO.java
 * @description Dictionary vo contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.vo;

/** 字典Category查询响应；不返回删除标志。 */
public record DictCategoryVO(
    /** 分组主键 */
    Long id,
    /** 上级分组主键 */
    Long parentId,
    /** 分组名称 */
    String dictCategoryName,
    /** 分组稳定编码 */
    String dictCategoryCode,
    /** 同级分组顺序 */
    Integer sort,
    /** 分组备注 */
    String dictCategoryRemark,
    /** 所属企业元数据 */
    Long enterpriseId,
    /** 所属组织元数据 */
    Long organizationId,
    /** 创建人 */
    String createBy,
    /** 最后更新人 */
    String updateBy,
    /** 创建UTC时间 */
    String createTime,
    /** 最后更新UTC时间 */
    String updateTime, java.util.List<DictCategoryVO> children) {}
