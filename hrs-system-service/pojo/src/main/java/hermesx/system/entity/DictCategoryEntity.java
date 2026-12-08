/**
 * @file DictCategoryEntity.java
 * @description Dictionary entity contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.entity;

/** 字典Category持久化记录；仅由Mapper使用，不直接作为HTTP响应。 */
public record DictCategoryEntity(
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
    String updateTime) {}
