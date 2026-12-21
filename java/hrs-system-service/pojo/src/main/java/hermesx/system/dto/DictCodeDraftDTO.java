/**
 * @file DictCodeDraftDTO.java
 * @description 根据中文名生成字典稳定编码的请求体。
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.dto;
import jakarta.validation.constraints.*;

/** 编码翻译请求：kind 标识业务类型，name 为待翻译的中文名。 */
public record DictCodeDraftDTO(
    /** 实体类型：category 或 type */
    @NotBlank @Pattern(regexp="category|type") String kind,
    /** 待翻译的中文名称 */
    @NotBlank @Size(max=100) String name) {
}
