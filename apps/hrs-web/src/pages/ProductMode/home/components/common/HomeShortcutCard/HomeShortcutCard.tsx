/**
 * @file HomeShortcutCard.tsx
 * @description 首页快捷模式卡片：左侧图标、标题与说明、右侧箭头，用于切换生成模式。
 * @author Lensgcx (GaoCangxiong)
 */
import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { cn } from '@utils/cn';

export interface HomeShortcutCardProps {
  /** 卡片标题，必填 */
  titleMsg: string;
  /** 卡片说明，必填 */
  descriptionMsg: string;
  /** 左侧图标节点，可选；缺省时展示 iconTextMsg */
  iconNode?: ReactNode;
  /** 图标文字，如 Aa，默认 'Aa' */
  iconTextMsg?: string;
  /** 是否处于当前选中模式，默认 false */
  isSelectedState?: boolean;
  /** 点击卡片回调，必填 */
  selectShortcutFn: () => void;
  /** 追加到卡片根节点的 class，可选 */
  className?: string;
}

/** 快捷模式卡片。 */
export function HomeShortcutCard({
  titleMsg,
  descriptionMsg,
  iconNode,
  iconTextMsg = 'Aa',
  isSelectedState = false,
  selectShortcutFn,
  className,
}: HomeShortcutCardProps) {
  return (
    <button
      type="button"
      className={cn(
        'flex min-h-[60px] items-center gap-[9px] rounded-2xl border border-[var(--studio-line)] bg-[var(--studio-surface)] p-[9px_10px] text-left text-[14px] font-semibold text-[var(--studio-ink)] shadow-[var(--studio-shadow)] transition-colors hover:bg-[var(--studio-hover)]',
        isSelectedState && 'bg-[var(--studio-selected)]',
        className,
      )}
      aria-pressed={isSelectedState}
      onClick={selectShortcutFn}
    >
      <span
        aria-hidden
        className="grid size-[31px] shrink-0 place-items-center rounded-[9px] bg-[var(--studio-soft)] [&_svg]:size-[17px]"
      >
        {iconNode ?? iconTextMsg}
      </span>
      <span className="min-w-0">
        {titleMsg}
        <small className="mt-0.5 block">{descriptionMsg}</small>
      </span>
      <ArrowRight className="ml-auto size-3.5 shrink-0" aria-hidden />
    </button>
  );
}
