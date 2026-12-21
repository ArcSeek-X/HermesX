package hermesx.system.dto;

/**
 * 用户列表查询条件：由 PageQueryDTO.filterList 校验后归一而成，只承载已确认合法的字段。
 * 未提供的条件为 null；includeDescendants 仅在 organizationId 非空时生效。
 */
public record UserQueryDTO(String keyword, Long organizationId, boolean includeDescendants,
        Long enterpriseId, Integer userEmploymentState, Integer userStatus,
        String userPosition, String userJob, Integer userSex) {}
