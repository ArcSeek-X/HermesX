package hermesx.system.dto;

import jakarta.validation.constraints.*;

/** 删除只接收用户主键。 */
public record UserDeleteDTO(@NotNull @Positive Long userId) {}
