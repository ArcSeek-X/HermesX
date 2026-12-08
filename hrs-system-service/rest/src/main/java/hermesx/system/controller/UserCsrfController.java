package hermesx.system.controller;

import hermesx.common.rest.RestResult;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * CSRF 令牌端点：保持 /api/system/users/csrf 路径不变。
 * 该路径属于安全基础设施，不随用户业务接口迁移到 /api/system/user 分组。
 */
@RestController
@RequestMapping("/api/system/users")
public class UserCsrfController {
    @GetMapping("/csrf")
    public RestResult<CsrfToken> csrf(CsrfToken token) { return RestResult.success(token); }
}
