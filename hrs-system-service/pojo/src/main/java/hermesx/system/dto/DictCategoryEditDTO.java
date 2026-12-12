/**
 * @file DictCategoryEditDTO.java
 * @description Dictionary dto contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.dto;
import jakarta.validation.constraints.*;

/** 完整编辑字典Category，审计和归属由服务端管理。 */
public record DictCategoryEditDTO(
    /** 分组主键 */
    @NotNull @Positive Long id,
    /** 上级分组主键 */
    @NotNull @PositiveOrZero Long parentId,
    /** 分组名称 */
    @NotBlank @Size(max=100) String dictCategoryName,
    /** 分组稳定编码 */
    @NotBlank @Pattern(regexp="^(?:dc_)?[a-z][a-z0-9_]{0,95}$") String dictCategoryCode,
    /** 同级分组顺序 */
    @NotNull @Min(0) Integer sort,
    /** 分组备注 */
    @Size(max=500) String dictCategoryRemark) {
    /** 提取可写字段，主键单独用于定位。 */
    public DictCategoryWriteDTO fields() { return new DictCategoryWriteDTO(parentId,dictCategoryName,dictCategoryCode,sort,dictCategoryRemark); }
}
