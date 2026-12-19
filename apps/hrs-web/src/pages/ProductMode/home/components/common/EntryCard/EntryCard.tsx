/**
 * @file EntryCard.tsx
 * @description 首页入口卡片：左侧图标插槽、标题与说明、右侧箭头，用于切换生成模式。
 * @author Lensgcx (GaoCangxiong)
 */
import type { ReactNode } from 'react';
import { ArrowRight, Type } from 'lucide-react';
import { AnimCard } from '@components';
import { cn } from '@utils/cn';

export interface EntryCardProps {
  /** 卡片标题，必填 */
  title: string;
  /** 卡片说明，必填 */
  description: string;
  /** 左侧图标插槽，可选；缺省时展示内置图标 */
  leftSlotNode?: ReactNode;
  /** 是否处于当前激活模式，默认 false */
  isActived?: boolean;
  /** 点击卡片回调，必填 */
  onClick: () => void;
  /** 追加到卡片根节点的 class，可选 */
  className?: string;
}

/*
 * 半透明底色 + backdrop-blur 形成毛玻璃。Tailwind 只扫描完整字面量，故 hover/激活态各自写全，修改时需同步。
 */
const glassHoverClass = 'hover:bg-[linear-gradient(135deg,hsl(var(--elevated)/0.72),hsl(var(--card)/0.55))] hover:backdrop-blur-md';
const glassActiveClass = 'bg-[linear-gradient(135deg,hsl(var(--elevated)/0.72),hsl(var(--card)/0.55))] backdrop-blur-md';

/** 入口卡片。 */
export function EntryCard({
  title,
  description,
  leftSlotNode,
  isActived = false,
  onClick,
  className,
}: EntryCardProps) {
  return (
    <AnimCard
      borderStyle="shadow"
      backStyle="transparent"
      className={cn(
        glassHoverClass,
        'group min-h-[60px] p-[9px_10px]',
        isActived && `card-shadow-strong ${glassActiveClass}`,
        className,
      )}
      aria-label={title}
      onClick={onClick}
    >
      <div className="flex h-full w-full items-center gap-[9px]">
        <span
          aria-hidden
          className="grid size-[31px] shrink-0 place-items-center rounded-[9px] bg-[var(--studio-soft)] [&_svg]:size-[17px]"
        >
          {leftSlotNode ?? <Type />}
        </span>
        <span className="min-w-0 text-[14px] font-semibold text-[var(--studio-ink)]">
          {title}
          <small className="mt-0.5 block">{description}</small>
        </span>
        <ArrowRight
          aria-hidden
          className="ml-auto size-3.5 shrink-0 opacity-0 -translate-x-1.5
          transition-[translate,opacity] duration-2000 ease-out
          group-hover:translate-x-0 group-hover:opacity-100 motion-reduce:transition-none"
        />
      </div>
    </AnimCard>
  );
}
