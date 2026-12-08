package hermesx.system.dto;

import jakarta.validation.constraints.*;

/** 新增输入：只允许调用者填写业务字段，ID、审计人和时间由服务端产生。 */
public record CreateUserDTO(
        @NotBlank @Size(max = 64) String userAccount,
        @NotBlank @Size(min = 8, max = 64) String userPassword,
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
        @Min(0) @Max(1) Integer userEmploymentState,
        @Min(0) @Max(1) Integer userStatus,
        @PositiveOrZero Integer userOrder,
        @Size(max = 500) String userRemark) {
    // record 自动生成只读字段和访问方法；避免输出包含密码的默认 toString。
    @Override public String toString() { return "CreateUserDTO[userPassword=<redacted>]"; }
}
