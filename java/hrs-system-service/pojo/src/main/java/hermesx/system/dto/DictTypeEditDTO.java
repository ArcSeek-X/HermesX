/**
 * @file DictTypeEditDTO.java
 * @description Dictionary dto contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.dto;
import jakarta.validation.constraints.*;

/** 完整编辑字典Type，审计和归属由服务端管理。 */
public record DictTypeEditDTO(
    /** 分类主键 */
    @NotNull @Positive Long id,
    /** 所属分组主键 */
    @NotNull @Positive Long categoryId,
    /** 分类名称 */
    @NotBlank @Size(max=100) String dictTypeName,
    /** 分类稳定编码 */
    @NotBlank @Pattern(regexp="^(?:dt_)?[a-z][a-z0-9_]{0,95}$") String dictTypeCode,
    /** 分类启用状态 */
    @NotNull @Min(0) @Max(1) Integer status,
    /** 分类备注 */
    @Size(max=500) String dictTypeRemark) {
    /** 提取可写字段，主键单独用于定位。 */
    public DictTypeWriteDTO fields() { return new DictTypeWriteDTO(categoryId,dictTypeName,dictTypeCode,status,dictTypeRemark); }
}
