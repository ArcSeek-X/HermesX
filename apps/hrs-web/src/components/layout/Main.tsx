/**
 * @file Main.tsx
 * @description 应用主内容滚动容器组件（hrs-page-container）。
 *
 * 作为 Shell 右侧列的唯一滚动容器，承载业务页和业务页自己的背景。
 *
 * 关键布局约束（与 Shell 协同）：
 * - 盒子需贴到视口底边：竖向 padding 归属本组件自身（而非外层列），否则被
 *   [contain:layout_paint] 裁剪的 fixed 背景底部会露出一条留白。
 * - [contain:layout_paint] 让本组件成为其 fixed 后代的「包含块 + 裁剪边界」，
 *   使背景相对本容器固定且不随内容滚动，同时不会越界盖到侧边栏/页头。
 *
 * 路由缓存联动：本组件经 ScrollContainerContext 暴露 `<main>` 元素引用，供
 * KeepAliveOutlet 在切页时保存 / 恢复各页滚动偏移（ADR-002）。
 *
 * @author Lensgcx (GaoCangxiong)
 */
import type React from 'react';
import { useRef } from 'react';
import { ScrollContainerProvider } from '../../contexts/ScrollContainerContext';
import { cn } from '../../utils/cn';

/** Main 组件的 Props 定义 */
interface MainProps {
  /** 业务页内容节点，通常为 <Outlet /> / RouteOutletBoundary 渲染结果 */
  children?: React.ReactNode;
  /** 透传到 <main> 的额外类名：经 cn（tailwind-merge）与外部类合并，不覆盖布局约束类 */
  className?: string;
}

/**
 * 应用主内容滚动容器组件。
 *
 * 渲染带统一布局约束的主内容区，由业务页自行组合视觉背景。
 *
 * @param props.children - 业务页内容
 * @param props.className - 追加到 <main> 的外部类名
 * @returns 带滚动容器与子内容的页面主内容区
 */
export const Main: React.FC<MainProps> = ({ children, className }) => {
  // 滚动容器自身引用：经 ScrollContainerContext 提供给 KeepAliveOutlet 做滚动偏移保存/恢复
  const scrollRef = useRef<HTMLElement>(null);

  return (
    <ScrollContainerProvider value={scrollRef}>
      <main ref={scrollRef} className={cn(
        `hrs-page-container
        min-h-0 min-w-0 pt-4 pb-3 sm:pb-4
        flex-1 overflow-y-auto touch-pan-y
        [contain:layout_paint] will-change-[width]`,
        className,
      )}
      >
        {children}
      </main>
    </ScrollContainerProvider>
  );
};
