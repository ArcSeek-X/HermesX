package hermesx.system.dto;

import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import java.util.List;

/** 按请求给出的完整分类编码精确读取，可包含重复编码。 */
public record DictOptionsBatchDTO(
        @NotEmpty @JsonDeserialize(contentUsing=StrictStringDeserializer.class) List<@NotBlank String> dictCodes) {}
