package hermesx.system.service.impl;

import hermesx.common.dto.FilterConditionDTO;
import hermesx.common.dto.PageQueryDTO;
import hermesx.common.enums.FilterOperatorEnum;
import hermesx.common.rest.ResultCodeEnum;
import hermesx.common.vo.ListPageVO;
import hermesx.system.dao.UserMapper;
import hermesx.system.dto.CreateUserDTO;
import hermesx.system.dto.UpdateUserDTO;
import hermesx.system.dto.UserOrganizationScopeDTO;
import hermesx.system.dto.UserQueryDTO;
import hermesx.system.entity.UserEntity;
import hermesx.system.exception.ManagementException;
import hermesx.system.exception.UserNotFoundException;
import hermesx.system.security.CurrentUser;
import hermesx.system.service.IOrganizationService;
import hermesx.system.service.IUserService;
import hermesx.system.vo.UserVO;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.validation.annotation.Validated;

/** 业务层负责权限、规则与事务；即使被其他入口调用，也不能绕过这些检查。 */
@Service
@Validated
public class UserServiceImpl implements IUserService {
    /** 与 BCrypt 的 72 字节上限一致：中文密码不能只判断字符数量。 */
    private static final int PASSWORD_MAX_BYTES = 72;
    private static final int MAX_PAGE_SIZE = 100;
    /** 单个用户最多提交 9 个筛选字段；与文档契约一致，超出直接拒绝。 */
    private static final int MAX_FILTER_COUNT = 9;
    private static final int MAX_KEYWORD_LENGTH = 128;
    /** 与 user_position、user_job 列长度一致。 */
    private static final int MAX_POSITION_LENGTH = 100;
    private static final int MAX_JOB_LENGTH = 100;

    private final UserMapper mapper;
    private final PasswordEncoder passwords;
    private final CurrentUser currentUser;
    private final IOrganizationService organizations;

    public UserServiceImpl(UserMapper mapper, PasswordEncoder passwords, CurrentUser currentUser, IOrganizationService organizations) {
        this.mapper = mapper;
        this.passwords = passwords;
        this.currentUser = currentUser;
        this.organizations = organizations;
    }

    @Override @Transactional
    public UserVO create(CreateUserDTO data) {
        String operator = currentUser.requireAdmin();
        assertPasswordWithinByteLimit(data.userPassword());
        // 新增只能挂到启用组织；组织名称与企业归属由服务端推导，不接收客户端提交。
        UserOrganizationScopeDTO organizationScope = organizations.resolveUserOrganization(data.organizationId(), false);
        long userId = mapper.insert(withDefaults(data), passwords.encode(data.userPassword()), organizationScope, operator);
        return view(find(userId));
    }

    @Override public UserVO get(long userId) {
        currentUser.requireAdmin();
        return view(find(userId));
    }

    @Override @Transactional(readOnly = true)
    public ListPageVO<UserVO> queryUsers(PageQueryDTO userQuery) {
        currentUser.requireAdmin();
        if (userQuery.pageNum() < 1 || userQuery.pageSize() < 1 || userQuery.pageSize() > MAX_PAGE_SIZE) {
            throw invalidQuery();
        }
        UserQueryDTO query = normalizeQuery(userQuery.filterList());
        long total = mapper.count(query);
        List<UserVO> userList = total == 0
                ? List.of()
                : mapper.list(query, userQuery.pageSize(), (long) (userQuery.pageNum() - 1) * userQuery.pageSize())
                        .stream().map(this::view).toList();
        int pageCount = (int) ((total + userQuery.pageSize() - 1) / userQuery.pageSize());
        return new ListPageVO<>(userList, total, pageCount, userQuery.pageNum(), userQuery.pageSize());
    }

    @Override @Transactional
    public UserVO update(long userId, UpdateUserDTO data) {
        String operator = currentUser.requireAdmin();
        UserEntity current = find(userId);
        // 编辑保留原有停用归属，只拒绝把用户新调入停用组织。
        boolean keepCurrentOrganization = current.organizationId() != null
                && current.organizationId().equals(data.organizationId());
        UserOrganizationScopeDTO organizationScope = organizations.resolveUserOrganization(data.organizationId(), keepCurrentOrganization);
        if (mapper.update(userId, data, organizationScope, operator) == 0) {
            throw new UserNotFoundException();
        }
        return view(find(userId));
    }

    @Override @Transactional
    public void delete(long userId) {
        if (mapper.softDelete(userId, currentUser.requireAdmin()) == 0) {
            throw new UserNotFoundException();
        }
    }

    @Override @Transactional
    public UserVO changeUserStatus(long userId, int userStatus) {
        String operator = currentUser.requireAdmin();
        // 先确认存在，避免 UPDATE 影响 0 行时被误判成成功。
        find(userId);
        if (mapper.changeStatus(userId, userStatus, operator) == 0) {
            throw new UserNotFoundException();
        }
        return view(find(userId));
    }

    private UserEntity find(long userId) {
        return mapper.find(userId).orElseThrow(UserNotFoundException::new);
    }

    private void assertPasswordWithinByteLimit(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > PASSWORD_MAX_BYTES) {
            throw ManagementException.invalid(ResultCodeEnum.INVALID_REQUEST, "密码不能超过72个UTF-8字节。");
        }
    }

    /** 省略在职状态、账号状态与顺序时使用表默认值，与 DDL 的 NOT NULL DEFAULT 保持一致。 */
    private CreateUserDTO withDefaults(CreateUserDTO data) {
        return new CreateUserDTO(data.userAccount(), data.userPassword(), data.userName(), data.userNickname(),
                data.userPhone(), data.userEmail(), data.userAvatar(), data.userSex(), data.userAge(),
                data.organizationId(), data.userPosition(), data.userJob(),
                data.userEmploymentState() == null ? 1 : data.userEmploymentState(),
                data.userStatus() == null ? 1 : data.userStatus(),
                data.userOrder() == null ? 0 : data.userOrder(),
                data.userRemark());
    }

    /** 把通用 filterList 归一成已校验的查询条件；未知字段、错误操作符与重复条件一律拒绝。 */
    private UserQueryDTO normalizeQuery(List<FilterConditionDTO> userFilters) {
        if (userFilters.size() > MAX_FILTER_COUNT) throw invalidQuery();
        String keyword = null;
        Long organizationId = null;
        Long enterpriseId = null;
        Integer userEmploymentState = null;
        Integer userStatus = null;
        String userPosition = null;
        String userJob = null;
        Integer userSex = null;
        boolean includeDescendants = false;
        Set<String> filterFields = new HashSet<>();
        for (FilterConditionDTO userFilter : userFilters) {
            if (userFilter == null || userFilter.fieldName() == null || !filterFields.add(userFilter.fieldName())) {
                throw invalidQuery();
            }
            Object filterValue = userFilter.fieldValue();
            switch (userFilter.fieldName()) {
                case "keyword" -> {
                    if (userFilter.comparison() != FilterOperatorEnum.LIKE || !(filterValue instanceof String keywordValue)
                            || keywordValue.isBlank() || keywordValue.length() > MAX_KEYWORD_LENGTH) throw invalidQuery();
                    keyword = keywordValue.trim();
                }
                case "organizationId" -> organizationId = positiveId(userFilter, filterValue);
                case "enterpriseId" -> enterpriseId = positiveId(userFilter, filterValue);
                case "includeDescendants" -> {
                    if (userFilter.comparison() != FilterOperatorEnum.EQUAL || !(filterValue instanceof Boolean includeDescendantValue)) {
                        throw invalidQuery();
                    }
                    includeDescendants = includeDescendantValue;
                }
                case "userEmploymentState" -> userEmploymentState = binaryState(userFilter, filterValue, "在职状态");
                case "userStatus" -> userStatus = binaryState(userFilter, filterValue, "账号状态");
                case "userSex" -> userSex = binaryState(userFilter, filterValue, "性别");
                case "userPosition" -> userPosition = textFilter(userFilter, filterValue, MAX_POSITION_LENGTH, "岗位");
                case "userJob" -> userJob = textFilter(userFilter, filterValue, MAX_JOB_LENGTH, "职位");
                default -> throw invalidQuery();
            }
        }
        // 只勾选「包含下级」而不指定组织没有意义，无法确定范围。
        if (includeDescendants && organizationId == null) throw invalidQuery();
        return new UserQueryDTO(keyword, organizationId, includeDescendants, enterpriseId, userEmploymentState,
                userStatus, userPosition, userJob, userSex);
    }

    /** 名称类筛选只支持字面包含匹配，长度与列定义保持一致。 */
    private String textFilter(FilterConditionDTO userFilter, Object filterValue, int maxLength, String fieldLabel) {
        if (userFilter.comparison() != FilterOperatorEnum.LIKE || !(filterValue instanceof String textValue)
                || textValue.isBlank() || textValue.length() > maxLength) {
            throw ManagementException.invalid(ResultCodeEnum.INVALID_REQUEST, fieldLabel + "筛选只支持包含匹配");
        }
        return textValue.trim();
    }

    private Long positiveId(FilterConditionDTO userFilter, Object filterValue) {
        if (userFilter.comparison() != FilterOperatorEnum.EQUAL
                || !(filterValue instanceof Integer || filterValue instanceof Long)) throw invalidQuery();
        long idValue = ((Number) filterValue).longValue();
        if (idValue < 1) throw invalidQuery();
        return idValue;
    }

    private Integer binaryState(FilterConditionDTO userFilter, Object filterValue, String fieldLabel) {
        if (userFilter.comparison() != FilterOperatorEnum.EQUAL
                || !(filterValue instanceof Integer stateValue) || (stateValue != 0 && stateValue != 1)) {
            throw ManagementException.invalid(ResultCodeEnum.INVALID_REQUEST, fieldLabel + "筛选只支持 0 或 1");
        }
        return stateValue;
    }

    private ManagementException invalidQuery() {
        return ManagementException.invalid(ResultCodeEnum.INVALID_REQUEST, "用户筛选字段、比较方式、值或分页参数不合法");
    }

    private UserVO view(UserEntity userEntity) {
        return new UserVO(userEntity.userId(), userEntity.userAccount(), userEntity.userName(), userEntity.userNickname(),
                userEntity.userPhone(), userEntity.userEmail(), userEntity.userAvatar(), userEntity.userSex(),
                userEntity.userAge(), userEntity.userCertificateType(), userEntity.userCertificateNumber(),
                userEntity.organizationId(), userEntity.organizationName(), userEntity.enterpriseId(),
                userEntity.userPosition(), userEntity.userJob(), userEntity.userEmploymentState(),
                userEntity.userStatus(), userEntity.userOrder(), userEntity.userRemark(),
                userEntity.createBy(), userEntity.updateBy(), userEntity.createTime(), userEntity.updateTime());
    }
}
