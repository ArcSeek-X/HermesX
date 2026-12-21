package hermesx.system.dto;

import hermesx.common.dto.FilterConditionDTO;
import java.util.List;

/**
 * 组织树查询条件：enterpriseId 下推到 SQL，filterList 复用与列表查询一致的谓词校验。
 * 不传 filterList 即返回完整组织树，保持原有行为。
 */
public record OrganizationTreeQueryDTO(Long enterpriseId, List<FilterConditionDTO> filterList) {
    public OrganizationTreeQueryDTO {
        filterList = filterList == null ? List.of() : filterList;
    }
}
