/** 测量实际换行位置，折叠只隐藏后续行；所有控件始终保留同一个实例。
 * @author Lensgcx (GaoCangxiong)
 */
import { useLayoutEffect, useRef, useState } from 'react';
import type { SearchConditionDef } from '../types';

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
  const searchItemsData = Array.from(searchContentData.children) as HTMLElement[];
  const searchFirstTopCode = searchItemsData[0]?.offsetTop ?? 0;
  const searchFirstRowData = searchItemsData.filter(searchItemData => searchItemData.offsetTop === searchFirstTopCode);
  return {
    firstRowCount: searchFirstRowData.length,
    collapsedHeight: Math.max(0, ...searchFirstRowData.map(searchItemData => searchItemData.offsetTop + searchItemData.offsetHeight)) + 4,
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
 * @param conditionsData - 筛选项配置数组，数量或内容变化时重新测量
 * @returns 容器ref（挂在筛选项容器上）与布局结果（首行数量、折叠/展开高度）
 */
export function useSearchConditionsLayout(
  conditionsData: SearchConditionDef[], // 筛选项配置数组，数量或内容变化时重新测量
): { searchContentRefData: React.RefObject<HTMLDivElement | null>; searchLayoutData: SearchLayoutDef } {
  const searchContentRefData = useRef<HTMLDivElement>(null);
  const [searchLayoutData, setSearchLayoutFn] = useState<SearchLayoutDef>({
    ...INITIAL_SEARCH_LAYOUT_DATA,
    firstRowCount: conditionsData.length,
  });

  useLayoutEffect(() => {
    const searchContentData = searchContentRefData.current;
    if (!searchContentData) return;

    /** 首轮同步测量；ResizeObserver 回调也复用此入口。 */
    const updateSearchLayoutFn = () => {
      const searchNextLayoutData = measureSearchLayoutFn(searchContentData);
      setSearchLayoutFn(searchPreviousData => isSameSearchLayoutFn(searchPreviousData, searchNextLayoutData)
        ? searchPreviousData : searchNextLayoutData);
    };
    updateSearchLayoutFn();

    // 浏览器使用ResizeObserver；无布局的测试环境仍可执行首轮测量。
    if (typeof ResizeObserver === 'undefined') return;
    const searchObserverData = new ResizeObserver(updateSearchLayoutFn);
    searchObserverData.observe(searchContentData);
    return () => searchObserverData.disconnect();
  }, [conditionsData]);

  return { searchContentRefData, searchLayoutData };
}
