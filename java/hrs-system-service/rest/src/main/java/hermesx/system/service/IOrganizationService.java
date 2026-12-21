package hermesx.system.service;

import hermesx.system.dto.OrganizationTreeQueryDTO;
import hermesx.system.dto.OrganizationWriteDTO;
import hermesx.system.dto.UserOrganizationScopeDTO;
import hermesx.common.dto.PageQueryDTO;
import hermesx.common.vo.ListPageVO;
import hermesx.system.vo.OrganizationVO;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;

/** 业务接口：校验契约在接口声明，所有入口都通过Service执行。 */
public interface IOrganizationService {
    OrganizationVO create(@Valid @NotNull OrganizationWriteDTO data);
    OrganizationVO get(@Positive long id);
    List<OrganizationVO> tree(@Positive Long enterpriseId);
    /**
     * 带筛选条件的组织树：filterList 与列表查询同构，命中节点保留完整祖先路径。
     * @param organizationTreeQuery 企业归属与筛选条件；filterList 为空即不过滤
     * @return 过滤后的组织树根节点
     */
    List<OrganizationVO> tree(@NotNull OrganizationTreeQueryDTO organizationTreeQuery);
    ListPageVO<OrganizationVO> queryOrganizations(@NotNull PageQueryDTO organizationQuery);
    OrganizationVO update(@Positive long id, @Valid @NotNull OrganizationWriteDTO data);
    void delete(@Positive long id);
    /**
     * 用户管理同服务公开调用此方法，不能绕过组织归属校验直接写UserMapper。
     * 返回组织名称快照与继承的企业归属；allowDisabled 用于编辑时保留原有停用归属。
     */
    UserOrganizationScopeDTO resolveUserOrganization(@Positive Long organizationId, boolean allowDisabled);
}
