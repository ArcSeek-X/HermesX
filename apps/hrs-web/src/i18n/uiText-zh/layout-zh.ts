/**
 * 简体中文（zh）文案：布局 layout 类别（直属与头部操作区）。
 * 由 uiText-zh.ts 按类别拆分，经 uiText-zh/index.ts 聚合；key 与三语主字典保持一致。
 */

export const layoutZh = {
  // ---- 第 4 类 布局与菜单 layout ----
  // 布局直属 layout.*
  'layout.appFallbackDescription': 'Web workspace', // 应用回退描述文案
  'layout.appFallbackTitle': 'HermesX', // 应用回退标题
  'layout.collapseSidebar': '折叠侧边栏', // 折叠侧边栏按钮
  'layout.desktopSidebar': '桌面侧边导航', // 桌面端侧边栏标签
  'layout.expandSidebar': '展开侧边栏', // 展开侧边栏按钮
  'layout.logout': '退出', // 退出登录按钮
  'layout.logoutConfirm': '确认退出', // 退出确认按钮
  'layout.logoutMessage': '确认退出当前登录状态吗？退出后需要重新输入密码登录。', // 退出确认提示文案
  'layout.logoutTitle': '退出登录', // 退出登录弹窗标题
  'layout.mainNav': '主导航', // 主导航区域标签
  'layout.newChatMessage': '问股有新消息', // 问股新消息提示
  'layout.openNav': '打开导航菜单', // 打开导航菜单提示
  // 头部操作区 layout.header.*
  'layout.header.goHome': '回到主页', // 头部回到主页按钮
  'layout.header.language': '界面语言', // 头部中英文切换按钮
  'layout.header.myApps': '我的应用', // 头部我的应用按钮
  'layout.header.myApps.current': '当前', // 我的应用 - 当前模块标记
  'layout.header.myApps.frequentEntry': '常用入口', // 我的应用 - 卡片内常用入口标题
  'layout.header.themeSettings': '主题设置', // 头部主题设置按钮
  'layout.header.userSettings': '个人设置', // 头部个人设置按钮
  'layout.header.userSettings.personal': '个人设置', // 用户菜单 - 个人设置
  'layout.header.userSettings.system': '系统设置', // 用户菜单 - 系统设置
  'layout.header.userSettings.about': '系统关于', // 用户菜单 - 系统关于
  'layout.header.userSettings.logout': '退出登录', // 用户菜单 - 退出登录
  'layout.header.fullscreen': '全屏', // 头部全屏切换按钮（进入全屏）
  'layout.header.exitFullscreen': '退出全屏', // 头部全屏切换按钮（退出全屏）

} as const;
