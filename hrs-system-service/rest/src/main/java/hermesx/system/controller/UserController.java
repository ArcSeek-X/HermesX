package hermesx.system.controller;

import hermesx.common.dto.PageQueryDTO;
import hermesx.common.rest.RestResult;
import hermesx.common.vo.ListPageVO;
import hermesx.system.dto.CreateUserDTO;
import hermesx.system.dto.UpdateUserDTO;
import hermesx.system.dto.UserDeleteDTO;
import hermesx.system.dto.UserStatusDTO;
import hermesx.system.service.IUserService;
import hermesx.system.vo.UserVO;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.net.URI;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** HTTP 层：只处理输入输出，所有业务都交给 Service。 */
@RestController
@RequestMapping("/api/system/user")
public class UserController {
    private final IUserService userService;
    public UserController(IUserService userService) { this.userService = userService; }

    @PostMapping("/list-user")
    public RestResult<ListPageVO<UserVO>> queryUsers(@RequestBody PageQueryDTO userQuery) {
        return RestResult.success(userService.queryUsers(userQuery));
    }
    @GetMapping("/detail-user/{userId}")
    public RestResult<UserVO> getUser(@PathVariable("userId") @Positive long userId) {
        return RestResult.success(userService.get(userId));
    }
    @PostMapping("/add-user")
    public ResponseEntity<RestResult<UserVO>> createUser(@Valid @RequestBody CreateUserDTO userFields) {
        UserVO user = userService.create(userFields);
        return ResponseEntity.created(URI.create("/api/system/user/detail-user/" + user.userId()))
                .body(RestResult.success(user));
    }
    @PostMapping("/edit-user")
    public RestResult<UserVO> editUser(@Valid @RequestBody UpdateUserDTO userEdit) {
        return RestResult.success(userService.update(userEdit.userId(), userEdit));
    }
    /** 账号启停：独立动作，只改 user_status，不复用完整编辑契约。 */
    @PostMapping("/change-user-status")
    public RestResult<UserVO> changeUserStatus(@Valid @RequestBody UserStatusDTO userStatus) {
        return RestResult.success(userService.changeUserStatus(userStatus.userId(), userStatus.userStatus()));
    }
    @PostMapping("/delete-user")
    public RestResult<Boolean> deleteUser(@Valid @RequestBody UserDeleteDTO userDelete) {
        userService.delete(userDelete.userId());
        return RestResult.success(true);
    }
}
