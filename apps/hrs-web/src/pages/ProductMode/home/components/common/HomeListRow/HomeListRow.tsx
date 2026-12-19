/**
 * @file HomeListRow.tsx
 * @description 首页横向列表行卡片：组合缩略图、可选时长角标、标题说明、右侧附加文案与箭头，供队列、模板、动态和弹窗复用。
 * @author Lensgcx (GaoCangxiong)
 */
import { ArrowRight } from 'lucide-react';
import { cn } from '@utils/cn';

const ROW_THUMBNAIL_SIZE_STYLES = {
  xs: 'size-[19px]',
  sm: 'size-7',
  md: 'size-[34px]',
  lg: 'size-[38px]',
} as const;

export interface HomeListRowProps {
  /** 缩略图地址，必填 */
  imageSrc: string;
  /** 主标题，必填 */
  titleMsg: string;
  /** 副标题说明，可选 */
  subtitleMsg?: string;
  /** 右侧附加文案，如百分比、时间或 Up next，可选 */
  trailingMsg?: string;
  /** 缩略图左下角时长角标，可选 */
  durationMsg?: string;
  /** 缩略图尺寸档位，默认 'md' */
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** 缩略图是否裁成圆形，默认 false */
  isRoundState?: boolean;
  /** 是否展示卡片表面，默认 false */
  isCardState?: boolean;
  /** 是否展示右侧箭头，默认 false */
  isArrowVisibleState?: boolean;
  /** 点击回调，必填 */
  selectRowFn: () => void;
  /** 追加到根节点的 class，可选 */
  className?: string;
}

/** 横向列表行卡片。 */
export function HomeListRow({
  imageSrc,
  titleMsg,
  subtitleMsg,
  trailingMsg,
  durationMsg,
  size = 'md',
  isRoundState = false,
  isCardState = false,
  isArrowVisibleState = false,
  selectRowFn,
  className,
}: HomeListRowProps) {
  return (
    <button
      type="button"
      className={cn(
        'flex w-full min-w-0 items-center gap-[7px] py-1 text-left text-xs text-[var(--studio-ink)] transition-colors hover:text-[var(--studio-accent)]',
        isCardState && 'rounded-2xl border border-[var(--studio-line)] bg-[var(--studio-surface)] p-2 shadow-[var(--studio-shadow)] hover:bg-[var(--studio-hover)]',
        className,
      )}
      onClick={selectRowFn}
    >
      <span className={cn(
        'relative shrink-0 overflow-hidden',
        ROW_THUMBNAIL_SIZE_STYLES[size],
        isRoundState ? 'rounded-full' : 'rounded-lg',
      )}>
        <img src={imageSrc} alt="" className="size-full object-cover" />
        {durationMsg && (
          <span className="absolute bottom-0 left-0 rounded-[3px] bg-black/70 px-1 text-[8px] leading-[1.3] text-white">
            {durationMsg}
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        {titleMsg}
        {subtitleMsg && <small className="mt-0.5 block">{subtitleMsg}</small>}
      </span>
      {trailingMsg && <small className="ml-auto shrink-0">{trailingMsg}</small>}
      {isArrowVisibleState && <ArrowRight className="size-[13px] shrink-0" aria-hidden />}
    </button>
  );
}
