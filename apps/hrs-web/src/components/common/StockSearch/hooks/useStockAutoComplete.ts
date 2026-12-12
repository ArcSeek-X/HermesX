/**
 * useStockAutoComplete —— 股票搜索（自动搜索补全）
 *
 * 位置：components/common/StockSearch/hooks/，与 StockSearch 组件同目录维护，
 * 仅服务于该搜索框；页面级公共 Hook 仍放在 src/hooks/。
 *
 * 文件作用：
 * 管理搜索框"输入即提示"的完整交互逻辑：接收股票索引（来自 useStockIndex），
 * 在用户输入时基于本地索引做模糊搜索（支持代码/中文名/拼音全拼/拼音简拼/别名），
 * 通过防抖避免高频输入频繁计算，并对外暴露：
 *   - 候选列表（suggestions）与下拉开关（isOpen）、键盘高亮索引（highlightedIndex）
 *   - 键盘上下选择（highlightPrevious/highlightNext）、回车确认（handleSelect）
 *   - IME 输入法组合态（isComposing）、运行时降级标记（runtimeFallback）
 * 调用方：StockSearch 搜索框组件（K 线页、聊天页等复用）。
 *
 * 注意：本文件是"股票索引搜索"版本；曾因误被替换为"通用 fetcher 自动补全"版本
 * 导致搜索框组件渲染崩溃并永久降级，请勿再混淆。
 */

import { searchStocks } from '@utils/searchStocks';
import { SEARCH_CONFIG } from '@utils/stockIndexSchema';
import { useState, useCallback, useRef, useEffect } from 'react';
import type { StockIndexItem, StockSuggestion } from '../../../../types/stockIndex';

/** useStockAutoComplete 可配置项 */
export interface UseStockAutoCompleteOptions {
  /** 触发搜索的最小输入长度（低于该长度不匹配，默认取 SEARCH_CONFIG.MIN_QUERY_LENGTH=2） */
  minLength?: number;
  /** 输入防抖延迟（毫秒，默认取 SEARCH_CONFIG.DEBOUNCE_MS=150） */
  debounceMs?: number;
  /** 候选结果条数上限（默认取 SEARCH_CONFIG.DEFAULT_LIMIT=10） */
  limit?: number;
}

/** useStockAutoComplete 返回的状态与方法集合 */
export interface UseStockAutoCompleteResult {
  /** 当前输入文本 */
  query: string;
  /** 更新输入文本（内部带防抖，防抖结束后触发搜索） */
  setQuery: (value: string) => void;
  /** 搜索候选列表（StockSuggestion[]，含匹配类型/匹配字段/得分） */
  suggestions: StockSuggestion[];
  /** 是否展开下拉列表 */
  isOpen: boolean;
  /** 键盘高亮的候选索引（-1 表示未高亮任何项） */
  highlightedIndex: number;
  /** 手动设置高亮索引 */
  setHighlightedIndex: (index: number) => void;
  /** 高亮上移（循环到末尾） */
  highlightPrevious: () => void;
  /** 高亮下移（循环到开头） */
  highlightNext: () => void;
  /** 选中某个候选：回填代码、收起下拉、清空高亮 */
  handleSelect: (suggestion: StockSuggestion) => void;
  /** 关闭下拉并清空高亮（同时取消防抖） */
  close: () => void;
  /** 取消尚未结算的防抖搜索：提交搜索但不想让下拉继续弹出时使用 */
  cancelPendingSearch: () => void;
  /** 重置全部搜索状态（清空输入、候选、下拉、高亮） */
  reset: () => void;
  /** 是否处于输入法组合输入中（组合期间不响应回车等快捷键） */
  isComposing: boolean;
  /** 设置输入法组合状态 */
  setIsComposing: (composing: boolean) => void;
  /** 是否已进入运行时降级模式（搜索逻辑抛错后置 true，调用方退化为普通输入框） */
  runtimeFallback: boolean;
  /** 搜索流程捕获到的运行时错误 */
  error: Error | null;
}

/**
 * 自动补全 Hook
 *
 * @param index   股票索引数据（由 useStockIndex 提供）
 * @param options 配置项（最小长度 / 防抖 / 结果上限，均可省略走默认值）
 * @returns 自动补全状态与方法（见 UseStockAutoCompleteResult）
 */
export function useStockAutoComplete(
  index: StockIndexItem[],
  options: UseStockAutoCompleteOptions = {}
): UseStockAutoCompleteResult {
  // 从配置项取值，缺省时使用股票索引字段表里统一定义的默认值
  const {
    minLength = SEARCH_CONFIG.MIN_QUERY_LENGTH,
    debounceMs = SEARCH_CONFIG.DEBOUNCE_MS,
    limit = SEARCH_CONFIG.DEFAULT_LIMIT,
  } = options;

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<StockSuggestion[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [isComposing, setIsComposing] = useState(false);
  // 运行时降级标记：本地搜索抛错后置 true，之后不再搜索，交回调用方降级处理
  const [runtimeFallback, setRuntimeFallback] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // 防抖定时器引用（组件卸载时统一清理）
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 索引仍在加载时，仅保留最新且尚未取消的查询。
  const waitingForIndexRef = useRef<string | null>(null);

  // 实际搜索函数（由防抖定时器在延迟结束后调用）
  const search = useCallback((q: string) => {
    // 已降级则不再执行搜索，避免反复抛错
    if (runtimeFallback) {
      return;
    }

    // 输入过短（如只有一个字符）直接清空候选并收起下拉
    if (q.length < minLength) {
      setSuggestions([]);
      setIsOpen(false);
      setHighlightedIndex(-1);
      return;
    }

    try {
      // 本地索引模糊匹配：代码/名称/拼音全拼/简拼/别名，返回按得分排序的候选
      const results = searchStocks(q, index, { limit });
      setSuggestions(results);
      // 有匹配才展开下拉；匹配不到时收起，避免空列表闪烁
      setIsOpen(results.length > 0);
      // 每次新搜索默认不高亮任何项，由用户按方向键主动选择
      setHighlightedIndex(-1);
    } catch (caught) {
      // 搜索逻辑异常（理论上不该发生）：记录错误并进入降级模式，
      // 调用方（StockSearch）会退化为普通输入框，保证搜索功能不整体失效
      const runtimeError = caught instanceof Error ? caught : new Error('Autocomplete search failed');
      console.error('Autocomplete search failed. Falling back to plain input.', runtimeError);
      setError(runtimeError);
      setRuntimeFallback(true);
      setSuggestions([]);
      setIsOpen(false);
      setHighlightedIndex(-1);
    }
  }, [index, minLength, limit, runtimeFallback]);

  // 关闭下拉、选中或重置时，同时取消防抖和等待索引的查询，避免候选重新弹出。
  const cancelPendingSearch = useCallback(() => {
    waitingForIndexRef.current = null;
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  // 输入变化立即收起旧候选。连续输入只对最后一次查询执行搜索。
  const handleInputChange = useCallback((value: string) => {
    cancelPendingSearch();
    setQuery(value);
    setSuggestions(previous => previous.length ? [] : previous);
    setIsOpen(false);
    setHighlightedIndex(-1);
    if (runtimeFallback || value.length < minLength) return;
    if (index.length === 0) {
      waitingForIndexRef.current = value;
      return;
    }

    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      search(value);
    }, debounceMs);
  }, [cancelPendingSearch, debounceMs, index.length, minLength, runtimeFallback, search]);

  // 首次加载完成后补查仍在等待的输入。使用同一入口管理定时器与取消逻辑。
  useEffect(() => {
    const waitingQuery = waitingForIndexRef.current;
    if (index.length === 0 || waitingQuery === null) return;
    const timer = setTimeout(() => {
      if (waitingForIndexRef.current !== waitingQuery) return;
      waitingForIndexRef.current = null;
      search(waitingQuery);
    }, 0);
    return () => clearTimeout(timer);
  }, [index.length, search]);

  // 选中候选：把候选的展示代码回填到输入框，并取消防抖、收起下拉、清空高亮
  const handleSelect = useCallback((suggestion: StockSuggestion) => {
    cancelPendingSearch();
    setQuery(suggestion.displayCode);
    // 已确认的代码只用于回填，无需等待索引补查。
    setIsOpen(false);
    setSuggestions([]);
    setHighlightedIndex(-1);
  }, [cancelPendingSearch]);

  // 高亮上移：无候选时不动；已在首项则循环跳到最后一项
  const highlightPrevious = useCallback(() => {
    if (!isOpen || suggestions.length === 0) return;
    setHighlightedIndex(prev => {
      if (prev <= 0) return suggestions.length - 1;
      return prev - 1;
    });
  }, [isOpen, suggestions.length]);

  // 高亮下移：无候选时不动；已在末项则循环跳到第一项
  const highlightNext = useCallback(() => {
    if (!isOpen || suggestions.length === 0) return;
    setHighlightedIndex(prev => {
      if (prev >= suggestions.length - 1) return 0;
      return prev + 1;
    });
  }, [isOpen, suggestions.length]);

  // 关闭下拉并清空高亮（如失焦、按 Esc、提交搜索）；同时取消挂起防抖，避免下拉复活
  const close = useCallback(() => {
    cancelPendingSearch();
    setIsOpen(false);
    setHighlightedIndex(-1);
  }, [cancelPendingSearch]);

  // 重置全部状态（清空输入内容与候选）
  const reset = useCallback(() => {
    cancelPendingSearch();
    setQuery('');
    setSuggestions([]);
    setIsOpen(false);
    setHighlightedIndex(-1);
  }, [cancelPendingSearch]);

  // 组件卸载时清理防抖定时器，防止卸载后定时器触发 setState
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  return {
    // 当前输入文本，选中候选后为回填的展示代码
    query,
    // 受控输入入口：更新文本并启动防抖搜索，命名保持 setQuery 以便直接对接受控输入框
    setQuery: handleInputChange,
    // 按得分排序的候选；输入过短、无匹配或已降级时为空数组
    suggestions,
    // 是否展开下拉，仅在存在候选时为 true
    isOpen,
    // 键盘高亮下标，-1 表示未高亮任何项
    highlightedIndex,
    // 手动设置高亮，供鼠标悬停等场景同步高亮项
    setHighlightedIndex,
    // 高亮上移，越界时循环到末项
    highlightPrevious,
    // 高亮下移，越界时循环到首项
    highlightNext,
    // 选中候选：回填展示代码，同时收起下拉并清空候选与高亮
    handleSelect,
    // 收起下拉并清空高亮，同时丢弃挂起的防抖搜索
    close,
    // 只取消挂起的防抖搜索、不改动下拉状态，用于提交搜索后阻止下拉重新弹出
    cancelPendingSearch,
    // 清空输入文本与全部搜索状态，用于表单重置
    reset,
    // 输入法组合中标记，组合期间调用方应忽略回车与方向键
    isComposing,
    // 由输入框的 compositionstart / compositionend 事件驱动
    setIsComposing,
    // 搜索抛错后置 true，调用方据此退化为普通输入框
    runtimeFallback,
    // 捕获到的搜索异常，未出错时为 null
    error,
  };
}

/**
 * 默认导出 Hook（与具名导出等价，便于按需 import 风格使用）
 */
export default useStockAutoComplete;
