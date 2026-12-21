/**
 * @file DictTypeEntity.java
 * @description Dictionary entity contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.entity;

/** 字典Type持久化记录；仅由Mapper使用，不直接作为HTTP响应。 */
public record DictTypeEntity(
    /** 分类主键 */
    Long id,
    /** 所属分组主键 */
    Long categoryId,
    /** 分类名称 */
    String dictTypeName,
    /** 分类稳定编码 */
    String dictTypeCode,
    /** 分类启用状态 */
    Integer status,
    /** 分类备注 */
    String dictTypeRemark,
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
