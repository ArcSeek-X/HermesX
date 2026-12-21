package hermesx.system.dto;

import jakarta.validation.constraints.*;

/** 完整更新可编辑资料；账号不可改，密码不通过这个接口更新。可选字段传 null 表示清空。 */
public record UpdateUserDTO(
        @NotNull @Positive Long userId,
        @NotBlank @Size(max = 64) String userName,
        @Size(max = 64) String userNickname,
        @Size(max = 32) String userPhone,
        @Email @Size(max = 128) String userEmail,
        @Size(max = 500) String userAvatar,
        @Min(0) @Max(1) Integer userSex,
        @Min(0) @Max(150) Integer userAge,
        // 组织归属只接收 organizationId；所属组织名称与企业归属由服务端从组织表带入。
        @Positive Long organizationId,
        @Size(max = 100) String userPosition,
        @Size(max = 100) String userJob,
        @NotNull @Min(0) @Max(1) Integer userEmploymentState,
        @NotNull @Min(0) @Max(1) Integer userStatus,
        @NotNull @PositiveOrZero Integer userOrder,
        @Size(max = 500) String userRemark) {}
