/**
 * @file HomePanelCard.tsx
 * @description 首页卡片与面板共用的表面容器：提供暖色主题下的描边、半透明底和顶部高光，支持标题与右侧操作插槽。
 * @author Lensgcx (GaoCangxiong)
 */
import type { ReactNode } from 'react';
import { cn } from '@utils/cn';

export interface HomePanelCardProps {
  /** 卡片标题，显示在左上角，必填 */
  titleMsg: string;
  /** 头部右侧插槽，可放状态文本或轻量操作按钮，可选 */
  headerActionNode?: ReactNode;
  /** 卡片主体内容，必填 */
  children: ReactNode;
  /** 追加到卡片根节点的 class，可选 */
  className?: string;
}

/** 首页通用面板卡片容器。 */
export function HomePanelCard({
  titleMsg,
  headerActionNode,
  children,
  className,
}: HomePanelCardProps) {
  return (
    <section className={cn(
      'min-w-0 rounded-2xl border border-[var(--studio-line)] bg-[var(--studio-surface)] p-3 shadow-[var(--studio-shadow)]',
      className,
    )}>
      <header className="mb-2.5 flex items-center justify-between gap-2 text-xs">
        <h2 className="font-bold">{titleMsg}</h2>
        {headerActionNode && (
          <div className="text-[11px] text-[var(--studio-muted)]">{headerActionNode}</div>
        )}
      </header>
      {children}
    </section>
  );
}
