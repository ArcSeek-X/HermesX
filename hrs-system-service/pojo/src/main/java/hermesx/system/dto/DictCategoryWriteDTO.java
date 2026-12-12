/**
 * @file DictCategoryWriteDTO.java
 * @description Dictionary dto contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.dto;
import jakarta.validation.constraints.*;

/** 新增字典Category，审计和归属由服务端管理。 */
public record DictCategoryWriteDTO(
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
}
