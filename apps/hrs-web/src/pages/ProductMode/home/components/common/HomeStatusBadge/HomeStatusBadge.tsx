/**
 * @file HomeStatusBadge.tsx
 * @description 首页项目与渲染预览共用的状态胶囊标签，区分渲染中与已完成两种状态。
 * @author Lensgcx (GaoCangxiong)
 */
import { cn } from '@utils/cn';

export interface HomeStatusBadgeProps {
  /** 是否已完成；true 显示 Ready 绿点，false 显示 Rendering 橙点，默认 false */
  isReadyState?: boolean;
  /** 追加到标签根节点的 class，可选 */
  className?: string;
}

/** 渲染状态胶囊标签。 */
export function HomeStatusBadge({ isReadyState = false, className }: HomeStatusBadgeProps) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1 rounded-full bg-[var(--studio-badge-bg)] px-1.5 py-[3px] text-[10px] text-[var(--studio-badge-ink)]',
      className,
    )}>
      <span
        aria-hidden
        className={cn(
          'inline-block size-1.5 shrink-0 rounded-full',
          isReadyState ? 'bg-[#32d88a]' : 'bg-[#ff723d]',
        )}
      />
      {isReadyState ? 'Ready' : 'Rendering'}
    </span>
  );
}
