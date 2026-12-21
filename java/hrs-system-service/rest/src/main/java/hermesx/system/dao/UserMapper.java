package hermesx.system.dao;

import hermesx.system.dto.UserOrganizationScopeDTO;
import hermesx.system.dto.UserQueryDTO;
import hermesx.system.dto.UpdateUserDTO;
import hermesx.system.entity.UserEntity;
import java.util.List;
import java.util.Optional;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * 数据访问接口：这里声明“要查询/写入什么”，具体 SQL 在 resources/mapper/UserMapper.xml。
 * MyBatis 根据 @Mapper 创建代理实现，因此不需要再手写 UserMapperImpl 或转发 DAO。
 * @Param 名称与 XML 中的 #{名称} 对应，所有输入通过参数绑定传递。
 */
@Mapper
public interface UserMapper {
    /** 正常查询排除已删除用户，找不到时返回 Optional.empty()。 */
    Optional<UserEntity> find(@Param("userId") long userId);

    /** 列表与总数共用同一份已归一条件的查询，防止页数据与 total 语义漂移。 */
    long count(@Param("query") UserQueryDTO query);

    List<UserEntity> list(@Param("query") UserQueryDTO query,
            @Param("limit") int limit, @Param("offset") long offset);

    /** INSERT RETURNING 返回本次新增的主键；输入密码已经由业务层转成哈希。 */
    long insert(@Param("data") hermesx.system.dto.CreateUserDTO data,
            @Param("passwordHash") String passwordHash,
            @Param("scope") UserOrganizationScopeDTO scope,
            @Param("operator") String operator);

    /** 返回实际影响行数，由业务层据此判断用户是否存在。 */
    int update(@Param("userId") long userId, @Param("data") UpdateUserDTO data,
            @Param("scope") UserOrganizationScopeDTO scope, @Param("operator") String operator);

    int softDelete(@Param("userId") long userId, @Param("operator") String operator);

    /** 只改账号状态，避免用完整编辑契约做单字段变更而覆盖其他资料。 */
    int changeStatus(@Param("userId") long userId, @Param("userStatus") int userStatus,
            @Param("operator") String operator);

    /** 组织改名时同步该组织下所有未删除用户的组织名称快照。 */
    int updateOrganizationName(@Param("organizationId") long organizationId,
            @Param("organizationName") String organizationName, @Param("operator") String operator);
}
