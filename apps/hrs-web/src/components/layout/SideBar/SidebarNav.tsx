/**
 * @file SidebarNav.tsx
 * @description 轻量侧边导航组件 SidebarNav（纯 React + Tailwind 自研，零第三方 UI 依赖）。
 *
 * 作用：渲染品牌区 + 主菜单（content）+ 底部菜单（footer），支持两级菜单、运行模式（产品/调试）切换、
 *   AlphaSift 开关过滤「选股」、三态折叠联动、模式切换后自动跳转首个可跳转菜单。
 * 使用场景：由 Shell 布局层在桌面端固定侧栏处渲染，文档页也用作组件示例。
 *
 * 职责划分：
 * - 本文件：菜单数据组织（从 MenuStore 取 currentMenuData / AlphaSift 过滤 / content-footer 分区）+ 展开态 + 页面骨架
 * - ./MenuNode.tsx：单个菜单节点的渲染、路由高亮、跳转与子级递归
 * - ./useNavThumb.ts：滑行玻璃的定位、动画与同步副作用（本文件只做 DOM 接线）
 *
 * 样式全部用 Tailwind + 主题 CSS 变量（--nav-*，来源 src/style/palette.css），
 * 与侧边栏 v1（SidebarNav-old.tsx）共用同一套视觉令牌，保证明暗主题一致。
 *
 * @author Lensgcx (GaoCangxiong)
 * @date 2026-09-14
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import logoImg from '../../../assets/hermesX-logo.png';
import MenuNode, { type SidebarMenuMode } from './MenuNode';
import { isPathInMenu, matchPath, useNavThumb } from './useNavThumb';
import { ScrollShadow } from '../../index';
import { ALPHASIFT_CONFIG_CHANGED_EVENT, SYSTEM_CONFIG_CHANGED_EVENT, alphasiftApi } from '@/api/discover/alphasift';
import { useUiLanguage } from '../../../contexts/UiLanguageContext';
import { cn } from '../../../utils/cn';
import styles from './SidebarNav.module.scss';

import { useMenuStore } from '../../../stores';
import type { NavMenuNode } from '../../../types/moduleMenu';
import type { MenuCollapsedState } from '../../../stores';
import type { SidebarTheme } from '../../../types/theme';

/** 一级菜单展示模式：定义于 MenuNode.tsx，此处 re-export 以保持对外 API 不变 */
export type { SidebarMenuMode };
/** 侧栏视觉主题类型已下沉 types/theme.ts（单真源），此处 re-export 保持对外 API 不变 */
export type { SidebarTheme };

/**
 * 主题配置（模块级常量，避免每次渲染重建）：按主题分组的
 * - width：三态宽度（px），CSS 过渡（transition-[width]）的目标值
 * - aside_container：外层容器按状态的类名（如 pill 的 p-3、fully 时隐藏边框）
 * - aside：侧栏面板自身的圆角 / 边框 / 阴影
 */
const THEME_CONFIG: Record<
  SidebarTheme,
  {
    width: Record<MenuCollapsedState, number>;
    aside_container: Record<MenuCollapsedState, string>;
    aside: string;
  }
> = {
  pill: {
    width: { offcanvas: 160, collapsed: 80, fully: 0 },
    aside_container: { offcanvas: 'p-3', collapsed: 'p-3', fully: 'invisible border-none' },
    aside: 'rounded-md border border-primary/30 shadow-[0_4px_12px_-4px_hsl(var(--primary)/0.3)]',
  },
  square: {
    width: { offcanvas: 160, collapsed: 64, fully: 0 },
    aside_container: { offcanvas: '', collapsed: '', fully: '' },
    aside: 'border-r border-r-[var(--nav-divider)]',
  },
};

type SidebarNavProps = {
  /** 根节点容器（div）的额外类名，可选，不传则无附加样式 */
  className?: string;
  /** 导航完成后的回调（如移动端抽屉跳转后关闭），可选，不传则不处理 */
  onNavigate?: () => void;
  /** 一级菜单展示模式：collapse=可折叠项 / group=分区标题，可选，默认 collapse */
  menuMode?: SidebarMenuMode;
  /** 视觉主题，决定容器圆角与三态宽度：pill=大圆角 / square=方角，可选，默认 square */
  theme?: SidebarTheme;
  /**
   * 侧栏折叠状态（三态）：offcanvas=正常 / collapsed=半折叠(64px 图标栏) / fully=完全收起。
   * 由外部（Shell 的 useLayoutStore）传入，本组件不自行订阅 store，便于复用与测试。必填。
   */
  menuCollapsedState: MenuCollapsedState;
};

/**
 * 轻量侧边导航：渲染品牌区 + 主菜单（content）+ 底部菜单（footer）。
 * 宽度由本组件根节点（div）按折叠态做 CSS 过渡动画（transition-[width]）；折叠态由外部传入（Shell 取自 useLayoutStore）。
 */
export const SidebarNav: React.FC<SidebarNavProps> = ({
  className,
  onNavigate,
  menuMode = 'collapse',
  theme = 'square',
  menuCollapsedState,
}) => {
  const { t } = useUiLanguage();
  // 菜单数据统一从 MenuStore 的 currentMenuData 获取（已按当前模块筛选、含 menuPosition）
  const currentMenuData = useMenuStore((s) => s.currentMenuData);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // collapsed 为 64px 图标栏：菜单只显示图标、品牌区只显示 logo
  const isCollapsedRail = menuCollapsedState === 'collapsed';

  // AlphaSift 是否启用，控制「选股」入口显隐
  const [showAlphaSiftNav, setShowAlphaSiftNav] = useState(false);

  // 查询 AlphaSift 启用状态并监听配置变更；isMounted 标志避免卸载后更新状态
  useEffect(() => {
    let isMounted = true;
    const refreshAlphaSiftStatus = async () => {
      try {
        const status = await alphasiftApi.getStatus();
        if (isMounted) setShowAlphaSiftNav(status.enabled);
      } catch {
        // 查询失败时默认隐藏选股入口
        if (isMounted) setShowAlphaSiftNav(false);
      }
    };

    // 事件回调需为同步函数（不关心 async 返回值），故包一层
    const handleConfigChanged = () => {
      void refreshAlphaSiftStatus();
    };

    void refreshAlphaSiftStatus();
    window.addEventListener(ALPHASIFT_CONFIG_CHANGED_EVENT, handleConfigChanged);
    window.addEventListener(SYSTEM_CONFIG_CHANGED_EVENT, handleConfigChanged);

    return () => {
      isMounted = false;
      window.removeEventListener(ALPHASIFT_CONFIG_CHANGED_EVENT, handleConfigChanged);
      window.removeEventListener(SYSTEM_CONFIG_CHANGED_EVENT, handleConfigChanged);
    };
  }, []);

  /**
   * 菜单分区：从 currentMenuData 过滤 AlphaSift「选股」+ 按 menuPosition 分 content / footer。
   * screening 已归入 discover 的 children，故除顶层过滤外还需过滤分组下的子项，否则子项仍会渲染。用 useMemo 缓存。
   */
  const { contentItems, footerItems } = useMemo(() => {
    const filtered = showAlphaSiftNav
      ? currentMenuData
      : currentMenuData
          .filter((item) => item.menuCode !== 'screening')
          .map((item) =>
            item.children
              ? { ...item, children: item.children.filter((child) => child.menuCode !== 'screening') }
              : item,
          );
    return {
      contentItems: filtered.filter((item) => item.menuPosition === 'content'),
      footerItems: filtered.filter((item) => item.menuPosition === 'footer'),
    };
  }, [currentMenuData, showAlphaSiftNav]);

  /**
   * 展开态：用户手动切换覆盖数据里的 menuExpanded 默认值（「用户显式值 ?? 数据默认」派生，
   * 不用 effect 同步，也免去模式切换后重置）。
   */
  const [userExpanded, setUserExpanded] = useState<Record<string, boolean>>({});
  // 依据节点当前有效展开态取反落新值（由 MenuNode 传入），不要对 prev[menuCode] 取反：
  // 首次点击时覆盖值尚不存在，!undefined 会得到 true，导致「展开态菜单首次点击无反应」。
  const toggle = useCallback((menuCode: string, expanded: boolean) => {
    setUserExpanded((prev) => ({ ...prev, [menuCode]: !expanded }));
  }, []);
  // 展开判定：用户显式切换过则用其值，否则回退数据里的 menuExpanded；
  // 若某子项命中当前路由（深链 / 刷新直达子页），父级自动展开，保证激活叶子在 DOM 中、滑行玻璃能落到它。
  const isExpanded = useCallback(
    (node: NavMenuNode) => {
      if (userExpanded[node.menuCode] !== undefined) return userExpanded[node.menuCode];
      if (node.children?.some((child) => matchPath(child.menuRoutePath, child.exact, pathname))) return true;
      return node.menuExpanded;
    },
    [userExpanded, pathname],
  );

  // 用户显式切换应用后，自动跳转到新模块菜单栏第一个可跳转菜单：
  // 第一个一级菜单含二级时，跳到其内部第一个二级菜单；否则跳该一级菜单本身。
  // 跳过首次挂载；若当前路由已命中新模块菜单（路由驱动的模块同步），也不跳转，避免覆盖 /settings 这类深链。
  const prevMenuDataRef = useRef<NavMenuNode[] | undefined>(undefined);
  useEffect(() => {
    const prevMenuData = prevMenuDataRef.current;
    prevMenuDataRef.current = currentMenuData;
    if (prevMenuData === undefined || prevMenuData === currentMenuData) return;
    if (isPathInMenu(currentMenuData, pathname)) return;
    const firstItem = contentItems[0];
    if (!firstItem) return;
    const landingItem = firstItem.children?.length ? firstItem.children[0] : firstItem;
    if (landingItem?.menuRoutePath) navigate(landingItem.menuRoutePath);
  }, [currentMenuData, contentItems, navigate, pathname]);

  // 全量菜单（主 + 底部）：稳定引用，供玻璃子系统解析落点 + 重建时重新登记 ResizeObserver
  const menuItems = useMemo(() => [...contentItems, ...footerItems], [contentItems, footerItems]);

  // 滑行玻璃子系统：落点解析（resolveHighlightMenuCode）、定位计算、滑行动画与滚动/resize 同步全部封装于 ./useNavThumb；
  // 本组件只保留 DOM 接线（三个 ref 挂到菜单区/玻璃块/滚动容器）。highlightMenuCode 由子系统解析后回传，供 MenuNode 标记 data-active 与兄弟让位。
  const { menuAreaRef, thumbRef, navScrollRef, highlightMenuCode } = useNavThumb({
    menuItems,
    pathname,
    isExpanded,
    collapsedState: menuCollapsedState,
  });

  // 列表渲染：ul > MenuNode，二级由 MenuNode 内部再嵌一层 ul
  const renderList = (nodes: NavMenuNode[]) => (
    <ul className={cn('nav-list flex flex-col gap-1.5', styles.navList)}>
      {nodes.map((menuNode) => (
        <MenuNode
          key={menuNode.menuCode}
          node={menuNode}
          level={0}
          collapsedState={menuCollapsedState}
          menuMode={menuMode}
          isExpanded={isExpanded}
          onToggle={toggle}
          onNavigate={onNavigate}
          highlightMenuCode={highlightMenuCode}
        />
      ))}
    </ul>
  );

  // 从模块级配置取出当前主题下的三态宽度与容器 / aside 类名（THEME_CONFIG 在模块级定义，避免每次渲染重建）
  const themeConfig = THEME_CONFIG[theme];
  const sidebarWidth = themeConfig.width[menuCollapsedState];
  const containerClass = themeConfig.aside_container[menuCollapsedState];
  const asideClass = themeConfig.aside;

  return (
    // 根节点：三态宽度动画（首屏不触发）。改用纯 CSS 过渡驱动 width，并提升为合成层
    // （transform-gpu + will-change:width），避免 motion 逐帧在主线程改 width 触发整页重排。
    <div
      style={{ width: sidebarWidth, willChange: 'width' }}
      className={cn(
        'hrs-sidebar h-full shrink-0 overflow-hidden z-1 transform-gpu',
        'transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
        'motion-reduce:transition-none',
        containerClass,
        className,
      )}
    >
      <aside className={cn('flex h-full w-full flex-col ', asideClass)} aria-label={t('layout.desktopSidebar')}>
        {/* 品牌区：图标栏态仅显示 logo */}
        <div className={cn('flex items-center gap-3 px-6 pt-3 pb-3', isCollapsedRail && 'justify-center px-0')}>
          <img className="h-9 w-9 shrink-0 rounded-lg object-contain" src={logoImg} alt="HermesX logo" />
          {/* 品牌文字常驻挂载：折叠态用 hidden 完全移出布局，避免 gap 把 logo 挤偏；与展开态结构一致，避免切换瞬间 DOM 增删 */}
          <span
            className={cn(
              'truncate text-md font-semibold text-foreground transition-all duration-200',
              isCollapsedRail && 'hidden',
            )}
          >
            HRS
          </span>
        </div>

        {/* 菜单区（定位父级）：包裹主菜单 nav + footer，首子节点为唯一滑行玻璃块 */}
        <div ref={menuAreaRef} className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* 滑行玻璃块：绝对定位，选中项变化时靠 transform 滑到该项；pointer-events:none 不挡点击 */}
          <div ref={thumbRef} className={styles.navThumb} aria-hidden="true" />

          {/* 主菜单区：占满剩余空间并在自身内部滚动；上下边缘随滚动位置渐隐（封装于 ScrollShadow） */}
          <ScrollShadow
            ref={navScrollRef}
            as="nav"
            className="hrs-sidebar-content min-h-0 flex-1 overflow-y-auto px-2 pt-2 scrollbar-none"
            aria-label={t('layout.mainNav')}
          >
            {renderList(contentItems)}
          </ScrollShadow>

          {/* 底部菜单区：固定在底部，不随主菜单滚动 */}
          {footerItems.length > 0 ? (
            <div className="shrink-0 px-2 pb-2">
              <div className="mx-1.5 h-px bg-[var(--nav-divider)]" />
              <div className="pt-3">{renderList(footerItems)}</div>
            </div>
          ) : null}
        </div>
      </aside>

    </div>
  );
};

export default SidebarNav;
