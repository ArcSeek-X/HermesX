/**
 * @file RouteSync.tsx
 * @description 路由 → 全局状态的常驻同步器：在路由变化时把 pathname 分发给需要它的全局 store。
 *   自身不渲染任何 DOM（返回 null），只作为副作用挂载点。
 *
 * 为什么放在 Shell 而不是别处：
 * - 依赖 useLocation，必须处于 RouterProvider 之内；App.tsx 在 RouterProvider 外层，不可用。
 * - 必须是单例：SidebarNav 会被文档页渲染多个预览实例（Docs_sideBar.tsx），
 *   若挂在那里会重复同步、互相覆盖；Shell 是所有已登录页面的唯一布局根，天然单例。
 * - 状态的使用方（侧栏、顶部「我的应用」、聊天角标）都在 Shell 子树内，
 *   在 Shell 挂载可保证它们消费到的始终是同步后的状态。
 *
 * @author Lensgcx (GaoCangxiong)
 */
import type React from 'react';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAgentChatStore, useMenuStore } from '../../stores';
import { findModuleCodeByPath } from './SideBar/useNavThumb';

/**
 * 路由同步器：集中处理两件「路由变化 → 全局状态」的副作用。
 *
 * 1. agentChatStore：记住当前 pathname，供离开 /chat 时判断是否弹出 completionBadge。
 *    这条与菜单无关，纯粹让聊天模块感知所在页面。
 *
 * 2. menuStore.currentModuleCode：按 pathname 反查所属顶层模块并同步。
 *    这是修复「直达 /settings 却显示系统管理侧栏」的关键：
 *    此前 currentModuleCode 只在用户点击「我的应用」时设置，并持久化在 localStorage；
 *    直接访问或刷新深链时读到的是上次选中的旧模块，侧栏和高亮都跟着旧值走。
 *    现在路由成为模块状态的驱动源，侧栏与「我的应用」高亮自然跟随当前页面。
 *
 * 边界：若 pathname 不匹配任何模块菜单（如未来新增的独立页），findModuleCodeByPath 返回 null，
 * 此时保留当前模块不做纠正——安全回退，避免把用户从未知页面强行拽到某个模块首页。
 *
 * 与 SidebarNav 自动跳转 effect 的配合：
 * SidebarNav 在 currentMenuData 变化时会跳到新模块首页（用户显式切换应用时的预期行为）。
 * 本组件驱动的模块切换，pathname 已命中新模块菜单，SidebarNav 里的 isPathInMenu 判断会拦截该跳转，
 * 保证 /settings 这类深链不被重定向。两者分工：本组件负责「模块跟随路由」，
 * SidebarNav 负责「用户切应用后跳首页」，互不干扰。
 */
export const RouteSync: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    // 路径一变就把最新 pathname 写入 agentChatStore：
    // 聊天模块据此判断用户是否已离开 /chat，决定是否弹出分析完成角标。
    useAgentChatStore.getState().setCurrentRoute(pathname);
    // 只依赖 pathname：聊天模块只关心「当前在哪个页面」，与菜单数据变化无关。
  }, [pathname]);

  useEffect(() => {
    // 一次性取当前快照：menuData 是按 moduleCode 索引的菜单树，currentModuleCode 是侧栏当前模块，
    // setCurrentModuleCode 会同时更新侧栏数据并持久化，用 getState 读取避免为同步副作用订阅整个 store。
    const { menuData, currentModuleCode, setCurrentModuleCode } = useMenuStore.getState();
    // 用当前路径在各模块菜单树里反查最佳命中，得到它所属的顶层模块；
    // 返回 null 表示路径不在任何模块内（如未知页），此时不做任何改动。
    const matchedModuleCode = findModuleCodeByPath(menuData, pathname);
    // 只在「命中了模块」且「与当前模块不同」时才切换：
    // 避免重复写入 localStorage，也避免无命中时把用户错误地拽到某个模块首页。
    if (matchedModuleCode && matchedModuleCode !== currentModuleCode) {
      setCurrentModuleCode(matchedModuleCode);
    }
    // 只依赖 pathname：菜单数据由登录后 buildMenuData 构建，此处用快照读取即可；
    // 若把 menuData 加入依赖，登录重建菜单时会额外触发一次同步，语义重复。
  }, [pathname]);

  return null;
};
