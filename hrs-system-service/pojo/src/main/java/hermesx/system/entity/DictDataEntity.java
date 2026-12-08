/**
 * @file DictDataEntity.java
 * @description Dictionary entity contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.entity;

/** 字典Data持久化记录；仅由Mapper使用，不直接作为HTTP响应。 */
public record DictDataEntity(
    /** 字典值记录主键 */
    Long id,
    /** 所属字典分类主键 */
    Long dictTypeId,
    /** 页面显示的选项名称 */
    String dictLabel,
    /** 业务实际保存的稳定键值 */
    String dictValue,
    /** 分类内显示顺序 */
    Integer sort,
    /** 字典值启用状态 */
    Integer status,
    /** 标签样式 */
    String dictTag,
    /** 是否为该分类默认项 */
    Boolean isDefault,
    /** 字典值补充说明 */
    String dictRemark,
    /** 继承类型的企业归属 */
    Long enterpriseId,
    /** 继承类型的组织归属 */
    Long organizationId,
    /** 创建人 */
    String createBy,
    /** 最后更新人 */
    String updateBy,
    /** 创建 UTC 时间 */
    String createTime,
    /** 最后更新 UTC 时间 */
    String updateTime) {}
