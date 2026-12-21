package hermesx.system.service;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import hermesx.common.dto.PageQueryDTO;
import hermesx.common.vo.ListPageVO;
import hermesx.system.dto.*;
import hermesx.system.vo.UserVO;

/** 业务契约：不暴露 SQL、HTTP 请求、数据库连接或密码密文。 */
public interface IUserService {
    UserVO create(@Valid CreateUserDTO data);
    UserVO get(@Positive long userId);
    ListPageVO<UserVO> queryUsers(@NotNull PageQueryDTO userQuery);
    UserVO update(@Positive long userId, @Valid UpdateUserDTO data);
    /** 账号启停：只改 user_status，不复用完整编辑契约。 */
    UserVO changeUserStatus(@Positive long userId, @Min(0) @Max(1) int userStatus);
    void delete(@Positive long userId);
}
