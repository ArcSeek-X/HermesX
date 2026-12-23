/**
 * 简体中文（zh）登录文案（新版与旧版）。
 */

export const authZh = {
  // 新版登录页（/login）
  'auth.login.action.continueApple': '使用 Apple 继续', // 【页面】新登录页-Apple 登录按钮
  'auth.login.action.continueGoogle': '使用 Google 继续', // 【页面】新登录页-Google 登录按钮
  'auth.login.action.or': '或', // 【页面】新登录页-登录方式分隔文案
  'auth.login.action.showOtherOptions': '显示其他选项', // 【页面】新登录页-其他登录方式按钮
  'auth.login.banner.scene1.description': '结构定位，形态择时，量能验真，周期定仓', // 【页面】新登录页-动画第一幕描述
  'auth.login.banner.scene1.title': '解读价格行为', // 【页面】新登录页-动画第一幕标题
  'auth.login.banner.scene2.description': '量能对照，板块轮动，情绪测温，结构留痕', // 【页面】新登录页-动画第二幕描述
  'auth.login.banner.scene2.title': '跟踪每日指数情况', // 【页面】新登录页-动画第二幕标题
  'auth.login.banner.scene3.description': '综合评估、行情快照、技术资金面、风险披露、操作建议', // 【页面】新登录页-动画第三幕描述
  'auth.login.banner.scene3.title': '摩尔线程适合买入吗？', // 【页面】新登录页-动画第三幕标题
  'auth.login.banner.scene4.description': '不预判方向，只解释迹象；在边界处等待，在流动中退场', // 【页面】新登录页-动画第四幕描述
  'auth.login.banner.scene4.title': '赫尔墨斯叙事', // 【页面】新登录页-动画第四幕标题
  'auth.login.credentials.account': '账号', // 【页面】新登录页-账号输入框占位与无障碍标签
  'auth.login.credentials.back': '返回其他登录方式', // 【页面】新登录页-返回其他登录方式按钮
  'auth.login.credentials.divider': '或使用账号密码登录', // 【页面】新登录页-账号密码登录分隔文案
  'auth.login.credentials.password': '密码', // 【页面】新登录页-密码输入框占位与无障碍标签
  'auth.login.credentials.submit': '登录', // 【页面】新登录页-账号密码登录提交按钮
  'auth.login.error.accountRequired': '请输入账号', // 【页面】新登录页-账号为空错误提示
  'auth.login.error.invalidCredentials': '密码错误，请重新输入', // 【页面】新登录页-账号或密码错误提示
  'auth.login.error.passwordRequired': '请输入密码', // 【页面】新登录页-密码为空错误提示
  'auth.login.error.rateLimited': '尝试次数过多，请稍后再试', // 【页面】新登录页-登录尝试过于频繁错误提示
  'auth.login.error.title': '验证未通过', // 【页面】新登录页-登录错误提示标题
  'auth.login.error.unknown': '登录失败，请稍后重试', // 【页面】新登录页-未知异常错误提示
  'auth.login.footer.copyright': '©2026~现在 Cangxiong Gao - ArcSeek-X 版权所有', // 【页面】新登录页-页脚版权信息
  'auth.login.pageTitle': 'HermesX · 登录', // 【页面】新登录页-浏览器标题
  'auth.login.preview.aiBadge': 'AI', // 【页面】新登录页-AI 回答标识
  'auth.login.preview.ariaLabel': '行情分析示意图（示例数据）', // 【页面】新登录页-行情示意图无障碍标签
  'auth.login.theme.coverageValue': '深色 {dark}%，浅色 {light}%', // 【页面】新登录页-主题滑块数值提示
  'auth.login.theme.sliderLabel': '深色主题占比', // 【页面】新登录页-主题滑块无障碍标签
  'auth.login.welcome.brand': 'Hermes', // 【页面】新登录页-欢迎标题品牌名
  'auth.login.welcome.description': '登录以继续', // 【页面】新登录页-登录说明
  'auth.login.welcome.title': '欢迎使用', // 【页面】新登录页-欢迎标题前半 panel

  // 旧版登录页（/login2）
  'auth.login-old.adminLogin': '管理员登录', // 管理员登录标题
  'auth.login-old.description': '管理员登录认证，进入量化决策工作台', // 管理员登录页路由描述（route handle）
  'auth.login-old.hidePassword': '隐藏密码', // 隐藏密码按钮提示
  'auth.login-old.loginDescription': '访问 HRS 量化决策引擎需要有效的身份凭证。', // 登录页描述
  'auth.login-old.loginFailed': '登录失败', // 登录失败提示
  'auth.login-old.loginPassword': '登录密码', // 登录密码标签
  'auth.login-old.loginPasswordPlaceholder': '请输入密码', // 登录密码占位符
  'auth.login-old.loginSubmit': '授权进入工作台', // 登录提交按钮
  'auth.login-old.loginSubmitting': '正在建立连接...', // 登录提交中状态
  'auth.login-old.pageTitle': '登录 - HRS', // 登录页标题
  'auth.login-old.passwordMismatch': '两次输入的密码不一致', // 密码不一致提示
  'auth.login-old.passwordRequired': '请输入密码', // 密码必填校验提示
  'auth.login-old.showPassword': '显示密码', // 显示密码按钮提示
  'auth.login-old.title': '登录页', // 管理员登录页标题（route handle）
  'auth.login-old.username': '账号', // 账号标签
  'auth.login-old.usernamePlaceholder': '请输入账号', // 账号占位符
  'auth.login-old.usernameRequired': '请输入账号', // 账号必填校验提示
  'auth.login-old.validationFailed': '验证未通过', // 验证失败提示
} as const;
