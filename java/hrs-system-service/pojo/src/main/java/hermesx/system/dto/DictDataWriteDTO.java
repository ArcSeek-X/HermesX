/**
 * @file DictDataWriteDTO.java
 * @description Dictionary dto contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.dto;
import jakarta.validation.constraints.*;

/** 新增字典Data，审计和归属由服务端管理。 */
public record DictDataWriteDTO(
    /** 所属字典分类主键 */
    @NotNull @Positive Long dictTypeId,
    /** 页面显示的选项名称 */
    @NotBlank @Size(max=100) String dictLabel,
    /** 业务实际保存的稳定键值 */
    @NotBlank @Size(max=100) String dictValue,
    /** 分类内显示顺序 */
    @NotNull @Min(0) Integer sort,
    /** 字典值启用状态 */
    @NotNull @Min(0) @Max(1) Integer status,
    /** 标签样式 */
    @NotNull @Pattern(regexp="default|primary|success|warning|danger") String dictTag,
    /** 是否为该分类默认项 */
    @NotNull Boolean isDefault,
    /** 字典值补充说明 */
    @Size(max=500) String dictRemark) {
}
