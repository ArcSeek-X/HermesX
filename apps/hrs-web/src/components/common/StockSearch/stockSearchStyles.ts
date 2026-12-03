import type { StockSearchSize } from './types';

/** 输入框和候选名称共用的字号，优先覆盖 HeroUI 输入框的响应式字号。 */
export const STOCK_SEARCH_TEXT_SIZE_STYLES: Record<StockSearchSize, string> = {
  xs: '!text-xs',
  sm: '!text-xs',
  md: '!text-sm',
  lg: '!text-sm',
};
