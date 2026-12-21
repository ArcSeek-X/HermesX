package hermesx.system.entity;

/** 数据库行模型：字段与 hrs_system_user 的 26 列对应，不能直接作为 HTTP 响应。 */
public record UserEntity(Long userId, String userAccount, String userName, String userNickname,
        String userPassword, String userPhone, String userEmail, String userAvatar,
        Integer userSex, Integer userAge, String userCertificateType, String userCertificateNumber,
        Long organizationId, String organizationName, Long enterpriseId,
        String userPosition, String userJob, int userEmploymentState, int userStatus, int userOrder,
        String userRemark, int deleteFlag, String createBy, String updateBy, String createTime, String updateTime) {
    @Override public String toString() { return "UserEntity[userId=" + userId + ", userPassword=<redacted>]"; }
}
