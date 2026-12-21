/**
 * @file DictCategoryDeleteDTO.java
 * @description Dictionary dto contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.dto;
import jakarta.validation.constraints.*;
/** 删除请求，仅接收当前记录主键。 */
public record DictCategoryDeleteDTO(
    /** 分组主键 */
    @NotNull @Positive Long id) {}
