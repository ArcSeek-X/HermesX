/** 股票搜索候选下拉：市场徽标 | 名称 + 代码 | 匹配类型徽标 */

import { memo, useLayoutEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import type { StockSuggestion } from '../../../types/stockIndex';
import type { StockSearchSize } from './types';
import { Chip } from '../../basic/Chip';
import { cn } from '../../../utils/cn';
import AnimCard from '../Card/AnimCard/AnimCard';
import { ScrollShadow } from '../../basic/ScrollShadow';
import { FORM_TEXT_SIZE } from '../../config/formSize';

const SUGGESTION_DROPDOWN_CORNER_CLASS: Record<StockSearchSize, string> = {
  xs: 'rounded-b-sm',
  sm: 'rounded-b-sm',
  md: 'rounded-b-md',
  lg: 'rounded-b-lg',
};

const MARKET_BADGE_STYLES = {
  CN: { label: 'A股', color: 'danger' },
  HK: { label: '港股', color: 'success' },
  US: { label: '美股', color: 'indigo' },
  JP: { label: '日股', color: 'purple' },
  KR: { label: '韩股', color: 'purple' },
  INDEX: { label: '指数', color: 'warning' },
  ETF: { label: 'ETF', color: 'warning' },
  BSE: { label: '北交所', color: 'blue' },
} as const;

const MATCH_TYPE_BADGE_STYLES = {
  exact: { label: '精确', color: 'accent', variant: 'primary' },
  prefix: { label: '前缀', color: 'success', variant: 'soft' },
  contains: { label: '包含', color: 'warning', variant: 'soft' },
  fuzzy: { label: '模糊', color: 'default', variant: 'soft' },
} as const;

export interface StockSearchListProps {
  /** listbox 的 DOM id，同时用于派生的 option id（供 aria-activedescendant 引用） */
  listId?: string;
  /** 本地索引匹配出的候选股票 */
  stockSuggestions: StockSuggestion[];
  /** 键盘高亮的候选索引；-1 表示无高亮 */
  highlightedSuggestionIndex: number;
  size?: StockSearchSize;
  /** Portal 的 fixed 定位 */
  style?: CSSProperties;
  /** 选中候选（点击或回车确认） */
  onSelectSuggestion: (suggestion: StockSuggestion) => void;
  /** 鼠标移入候选时设置高亮 */
  onHighlightSuggestion: (suggestionIndex: number) => void;
  /** 鼠标移出列表时清除高亮 */
  onClearSuggestionHighlight?: () => void;
}

/** 单行候选：props 全为稳定引用，高亮变化时只重渲染前后两行 */
interface SuggestionOptionProps {
  suggestion: StockSuggestion;
  suggestionIndex: number;
  optionId?: string;
  isHighlighted: boolean;
  textSizeClass: string;
  onSelectSuggestion: (suggestion: StockSuggestion) => void;
  onHighlightSuggestion: (suggestionIndex: number) => void;
}

const SuggestionOption = memo(function SuggestionOption({
  suggestion,
  suggestionIndex,
  optionId,
  isHighlighted,
  textSizeClass,
  onSelectSuggestion,
  onHighlightSuggestion,
}: SuggestionOptionProps) {
  return (
    <li
      className={cn(
        'px-2 py-2 rounded-md cursor-pointer grid grid-cols-[auto_1fr_auto] gap-3 items-center',
        'hover:bg-primary-faint',
        isHighlighted && 'bg-primary-subtle',
      )}
      id={optionId}
      role="option"
      aria-selected={isHighlighted}
      onMouseEnter={() => onHighlightSuggestion(suggestionIndex)}
      onMouseDown={event => {
        // 鼠标按下时保留输入焦点，点击再统一提交候选。
        if (event.button === 0) event.preventDefault();
      }}
      onClick={() => onSelectSuggestion(suggestion)}
    >
      <MarketBadge market={suggestion.market} />
      {/* min-w-0 防止长名称撑破栅格 */}
      <div className="flex flex-col min-w-0 overflow-hidden">
        <span
          className={cn('font-medium text-foreground-dim break-all line-clamp-2', textSizeClass)}
          title={suggestion.name}
        >
          {suggestion.name}
        </span>
        <span className="text-xs text-foreground-soft truncate">
          {suggestion.displayCode}
        </span>
      </div>
      <MatchTypeBadge matchType={suggestion.matchType} />
    </li>
  );
});

export const StockSearchList = memo(function StockSearchList({
  stockSuggestions,
  highlightedSuggestionIndex,
  listId,
  onSelectSuggestion,
  onHighlightSuggestion,
  onClearSuggestionHighlight,
  size = 'md',
  style,
}: StockSearchListProps) {
  const listRef = useRef<HTMLElement>(null);
  const textSizeClass = FORM_TEXT_SIZE[size];

  // 高亮项超出可视区时只滚动列表，避免带动页面或弹窗滚动。
  useLayoutEffect(() => {
    const list = listRef.current;
    const option = list?.children[highlightedSuggestionIndex];
    if (!list || !option || list.scrollHeight <= list.clientHeight) return;
    const listBounds = list.getBoundingClientRect();
    const optionBounds = option.getBoundingClientRect();
    if (optionBounds.top < listBounds.top) {
      list.scrollTop += optionBounds.top - listBounds.top;
    } else if (optionBounds.bottom > listBounds.bottom) {
      list.scrollTop += optionBounds.bottom - listBounds.bottom;
    }
  }, [highlightedSuggestionIndex, stockSuggestions]);

  if (stockSuggestions.length === 0) return null;

  return (
    // z-[100000] 与 HeroUI 遮罩持平；Portal 挂 body 且晚于遮罩，同层级按 DOM 顺序胜出
    <AnimCard
      className="relative z-[100000]"
      style={style}
      backStyle="gradientBackground"
      borderStyle="lightBorder"
    >
      {/* 内容层需置于 ::before 渐变之上；滚动条仅悬浮时显示，边缘做渐隐 */}
      <ScrollShadow
        ref={listRef}
        className={cn('overscroll-contain px-2 py-2', SUGGESTION_DROPDOWN_CORNER_CLASS[size])}
        style={{ maxHeight: style?.maxHeight ?? 400 }}
        id={listId}
        as="ul"
        role="listbox"
        onMouseLeave={onClearSuggestionHighlight}
      >
        {stockSuggestions.map((suggestion, suggestionIndex) => (
          <SuggestionOption
            key={suggestion.canonicalCode}
            optionId={listId ? `${listId}-option-${suggestionIndex}` : undefined}
            suggestion={suggestion}
            suggestionIndex={suggestionIndex}
            textSizeClass={textSizeClass}
            isHighlighted={suggestionIndex === highlightedSuggestionIndex}
            onSelectSuggestion={onSelectSuggestion}
            onHighlightSuggestion={onHighlightSuggestion}
          />
        ))}
      </ScrollShadow>
    </AnimCard>
  );
});

/** 未知市场抛错，由 StockSearch 的错误边界整体卸载搜索框 */
function MarketBadge({ market }: { market: string }) {
  const marketBadgeStyle = MARKET_BADGE_STYLES[market as keyof typeof MARKET_BADGE_STYLES];
  if (!marketBadgeStyle) throw new Error(`Unsupported market in stock suggestion: ${market}`);

  return (
    <Chip className="min-w-[3rem] justify-center" color={marketBadgeStyle.color} size="xs" radius="sm">
      {marketBadgeStyle.label}
    </Chip>
  );
}

function MatchTypeBadge({ matchType }: { matchType: StockSuggestion['matchType'] }) {
  const matchTypeBadgeStyle = MATCH_TYPE_BADGE_STYLES[matchType];

  return (
    <Chip className="shrink-0" variant={matchTypeBadgeStyle.variant} color={matchTypeBadgeStyle.color} size="xs" radius="sm">
      {matchTypeBadgeStyle.label}
    </Chip>
  );
}

export default StockSearchList;
