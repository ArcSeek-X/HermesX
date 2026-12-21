package hermesx.system.vo;

/** 返回给调用方的用户视图：刻意没有密码字段，也不暴露删除标记。 */
public record UserVO(Long userId, String userAccount, String userName, String userNickname,
        String userPhone, String userEmail, String userAvatar, Integer userSex, Integer userAge,
        String userCertificateType, String userCertificateNumber,
        Long organizationId, String organizationName, Long enterpriseId,
        String userPosition, String userJob, int userEmploymentState, int userStatus, int userOrder,
        String userRemark, String createBy, String updateBy, String createTime, String updateTime) {}
