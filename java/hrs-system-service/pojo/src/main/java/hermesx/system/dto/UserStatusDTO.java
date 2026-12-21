package hermesx.system.dto;

import jakarta.validation.constraints.*;

/** 账号启停只接收用户主键与目标状态，不触碰其他资料字段。 */
public record UserStatusDTO(
        @NotNull @Positive Long userId,
        @NotNull @Min(0) @Max(1) Integer userStatus) {}
