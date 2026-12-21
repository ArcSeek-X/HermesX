package hermesx.system.dto;

/** 用户组织归属的服务端推导结果：组织名称快照与继承的企业归属。 */
public record UserOrganizationScopeDTO(String organizationName, Long enterpriseId) {}
