/** 测量实际换行位置，折叠只隐藏后续行；所有控件始终保留同一个实例。
 * @author Lensgcx (GaoCangxiong)
 */
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { SearchConditionDef, SearchConditionsProps } from '../types';

/** 布局测量结果：首行数量与折叠/展开两态高度。 */
export interface SearchLayoutDef {
  /** 首行容纳的筛选项数量。 */ firstRowCount: number;
  /** 折叠态容器高度（首行底部 + 4px 余量）。 */ collapsedHeight: number;
  /** 展开态容器高度（容器完整滚动高度）。 */ expandedHeight: number;
}

/** 初始布局：假定全部在一行，高度给保守值，测量后即刻修正。 */
const INITIAL_SEARCH_LAYOUT_DATA: SearchLayoutDef = { firstRowCount: 0, collapsedHeight: 40, expandedHeight: 40 };

/**
 * 用实际位置测量首行数量与两态高度，不估算固定列数。
 * @param searchContentData - 承载所有筛选项的容器元素，其直接子元素为各筛选项
 * @returns 首行数量、折叠高度与展开高度
 */
function measureSearchLayoutFn(searchContentData: HTMLElement): SearchLayoutDef {
  const searchFirstItemData = searchContentData.firstElementChild as HTMLElement | null;
  const searchFirstTopCode = searchFirstItemData?.offsetTop ?? 0;
  let firstRowCount = 0;
  let firstRowBottom = 0;
  for (let searchItemData = searchFirstItemData; searchItemData; searchItemData = searchItemData.nextElementSibling as HTMLElement | null) {
    if (searchItemData.offsetTop !== searchFirstTopCode) break;
    firstRowCount += 1;
    firstRowBottom = Math.max(firstRowBottom, searchFirstTopCode + searchItemData.offsetHeight);
  }
  return {
    firstRowCount,
    collapsedHeight: firstRowBottom + 4,
    expandedHeight: searchContentData.scrollHeight,
  };
}

/**
 * 逐字段比较两次测量结果，避免 ResizeObserver 频繁触发导致无谓重渲染。
 * @param searchPreviousData - 上一次的布局结果
 * @param searchNextData - 本次测量得到的布局结果
 * @returns 三项完全一致时返回true
 */
function isSameSearchLayoutFn(searchPreviousData: SearchLayoutDef, searchNextData: SearchLayoutDef): boolean {
  return searchPreviousData.firstRowCount === searchNextData.firstRowCount
    && searchPreviousData.collapsedHeight === searchNextData.collapsedHeight
    && searchPreviousData.expandedHeight === searchNextData.expandedHeight;
}

/**
 * 测量筛选项换行位置，供折叠/展开与"更多"按钮使用。
 * @param conditionsData - 筛选项配置，变化时重新测量
 * @param size - 控件尺寸，变化时重新测量
 * @returns 容器ref（挂在筛选项容器上）与布局结果（首行数量、折叠/展开高度）
 */
export function useSearchConditionsLayout(
  conditionsData: SearchConditionDef[],
  size: NonNullable<SearchConditionsProps['size']>,
): { searchContentRefData: React.RefObject<HTMLDivElement | null>; searchLayoutData: SearchLayoutDef } {
  const searchContentRefData = useRef<HTMLDivElement>(null);
  const [searchLayoutData, setSearchLayoutFn] = useState<SearchLayoutDef>({
    ...INITIAL_SEARCH_LAYOUT_DATA,
    firstRowCount: conditionsData.length,
  });

  const updateSearchLayoutFn = useCallback(() => {
    const searchContentData = searchContentRefData.current;
    if (!searchContentData) return;
    const searchNextLayoutData = measureSearchLayoutFn(searchContentData);
    setSearchLayoutFn(searchPreviousData => isSameSearchLayoutFn(searchPreviousData, searchNextLayoutData)
      ? searchPreviousData : searchNextLayoutData);
  }, []);

  // 配置或尺寸变化可能改变首行位置，即使容器整体大小相同。
  useLayoutEffect(() => {
    updateSearchLayoutFn();
  }, [conditionsData, size, updateSearchLayoutFn]);

  useLayoutEffect(() => {
    const searchContentData = searchContentRefData.current;
    if (!searchContentData || typeof ResizeObserver === 'undefined') return;
    const searchObserverData = new ResizeObserver(updateSearchLayoutFn);
    searchObserverData.observe(searchContentData);
    return () => searchObserverData.disconnect();
  }, [updateSearchLayoutFn]);

  return { searchContentRefData, searchLayoutData };
}
