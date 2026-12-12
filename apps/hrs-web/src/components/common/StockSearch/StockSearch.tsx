/**
 * 股票搜索输入框：本地索引模糊匹配、键盘导航与输入法组合态处理。
 * 下拉经 Portal 挂 body 避免被父级裁切；渲染异常由错误边界整体卸载。
 *
 * 交互要点：
 * - 失焦延迟收起，延迟期间重新聚焦会取消收起，避免刚点回来下拉又被关掉；
 * - 下拉定位按动画帧合并，滚动 / resize 时位置未变就不提交状态；
 * - 输入法组合期间不搜索，组合结束后用最终文本补一次搜索；
 * - 键盘高亮通过 aria-activedescendant 暴露，列表负责把高亮项滚入可视区。
 */

import { Component, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, CompositionEvent, ErrorInfo, KeyboardEvent, ReactNode } from 'react';
import { Label, SearchField } from '@heroui/react';
import { createPortal } from 'react-dom';
import { useStockIndex } from '../../../hooks/useStockIndex';
import { useStockAutoComplete } from './hooks/useStockAutoComplete';
import { useUiLanguage } from '../../../contexts/UiLanguageContext';
import { SEARCH_CONFIG } from '../../../utils/stockIndexSchema';
import { searchStocks } from '../../../utils/searchStocks';
import { getStockDisplayLabel } from '../../../utils/stock/stockNameDisplay';
import { StockSearchList } from './StockSearchList';
import { cn } from '../../../utils/cn';
import type { StockSuggestion } from '../../../types/stockIndex';
import type { StockSearchSelection, StockSearchSize } from './types';
import { FORM_HEIGHT_SIZE, FORM_RADIUS_SIZE, FORM_TEXT_SIZE } from '../../config/formSize';

/** 失焦后延迟收起下拉，给候选点击留出触发窗口 */
const SUGGESTION_BLUR_CLOSE_DELAY_MS = 200;

/** 下拉定位：相对视口的 fixed 坐标 */
interface SuggestionDropdownPosition {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
}

export interface StockSearchProps {
  /** 搜索框上方的可见标签。 */
  label?: ReactNode;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  placeholder?: string;
  /** 受控值，通常是解析后的纯代码 */
  value: string;
  /** 展示标签「名称（规范代码）」；仅用于初始化 / 重置，优先级：编辑原文 > 本值 > value */
  displayValue?: string;
  onChange: (value: string) => void;
  onSubmit?: (stock: StockSearchSelection) => void;
  isDisabled?: boolean;
  size?: StockSearchSize;
  className?: string;
  onClear?: () => void;
  isClearable?: boolean;
  /** 原位渲染下拉（默认经 Portal 挂 body） */
  originalRender?: boolean;
}

/** 渲染异常时整体卸载搜索框，避免破损 UI 扩散到页面其它区域 */
class StockSearchBoundary extends Component<{ children: ReactNode }, { hasRenderError: boolean }> {
  override state = { hasRenderError: false };

  static getDerivedStateFromError(): { hasRenderError: boolean } {
    return { hasRenderError: true };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('StockSearch render error; search box unmounted.', error, errorInfo);
  }

  override render() {
    return this.state.hasRenderError ? null : this.props.children;
  }
}

function StockSearchInner({
  label,
  ariaLabel,
  ariaLabelledBy,
  placeholder,
  value,
  displayValue,
  onChange,
  onSubmit,
  onClear,
  isClearable = Boolean(onClear),
  isDisabled = false,
  size = 'sm',
  className,
  originalRender = false,
}: StockSearchProps) {
  const { t } = useUiLanguage();
  const { index: stockIndex, loading: isStockIndexLoading } = useStockIndex();
  const {
    setQuery: updateSuggestionQuery,
    suggestions: stockSuggestions,
    isOpen: isSuggestionDropdownOpen,
    highlightedIndex: highlightedSuggestionIndex,
    setHighlightedIndex: setHighlightedSuggestionIndex,
    highlightPrevious: highlightPreviousSuggestion,
    highlightNext: highlightNextSuggestion,
    close: closeAutocomplete,
    reset: resetAutocomplete,
    cancelPendingSearch: cancelPendingSuggestionSearch,
    runtimeFallback: isAutocompleteRuntimeFallback,
    isComposing: isImeComposing,
    setIsComposing: setIsImeComposing,
  } = useStockAutoComplete(stockIndex);

  // 每个实例独立的下拉/选项 DOM id，避免同页多个搜索框生成重复 id
  const suggestionListId = useId();

  const searchFieldGroupRef = useRef<HTMLDivElement>(null);
  const previousStockCodeRef = useRef(value);
  const isClearInFlightRef = useRef(false);
  /** 挂起的失焦收起定时器，重新聚焦或选中候选时取消 */
  const blurCloseTimerRef = useRef<number | null>(null);
  /** 待执行的定位同步帧，避免滚动时每事件一帧 */
  const positionFrameRef = useRef<number | null>(null);
  /** 最近一次已提交的定位，用于跳过无变化的 setState */
  const dropdownPositionRef = useRef<SuggestionDropdownPosition | null>(null);

  const [suggestionDropdownPosition, setSuggestionDropdownPosition] =
    useState<SuggestionDropdownPosition | null>(null);
  const [stockQueryDraft, setStockQueryDraft] = useState<string | null>(null);
  const [confirmedStockLabel, setConfirmedStockLabel] = useState(displayValue ?? '');

  // displayValue 变化时同步已确认标签：在渲染期同步，比 effect 少一帧旧文案闪烁
  const [syncedDisplayValue, setSyncedDisplayValue] = useState(displayValue);
  if (syncedDisplayValue !== displayValue) {
    setSyncedDisplayValue(displayValue);
    setConfirmedStockLabel(displayValue ?? '');
  }

  // 父级把 value 同步为空时，清掉编辑草稿与展示标签（同样放渲染期，避免 effect 内级联渲染）
  const [previousClearedCode, setPreviousClearedCode] = useState(value);
  if (previousClearedCode !== value) {
    setPreviousClearedCode(value);
    if (value === '') {
      setConfirmedStockLabel('');
      setStockQueryDraft(null);
    }
  }

  const visibleInputText = stockQueryDraft ?? (confirmedStockLabel || value);
  const stockSearchPlaceholder = placeholder ?? t('component.stockSearch.placeholder');

  /** 读取输入框位置；位置没变化时不提交状态 */
  const syncSuggestionDropdownPosition = useCallback(() => {
    const groupElement = searchFieldGroupRef.current;
    if (!groupElement) {
      if (dropdownPositionRef.current === null) return;
      dropdownPositionRef.current = null;
      setSuggestionDropdownPosition(null);
      return;
    }
    const groupRect = groupElement.getBoundingClientRect();
    const gap = 8;
    const spaceBelow = window.innerHeight - groupRect.bottom - gap * 2;
    const spaceAbove = groupRect.top - gap * 2;
    const openAbove = spaceBelow < 240 && spaceAbove > spaceBelow;
    const nextPosition: SuggestionDropdownPosition = {
      top: openAbove ? undefined : groupRect.bottom + gap,
      bottom: openAbove ? window.innerHeight - groupRect.top + gap : undefined,
      left: groupRect.left,
      width: groupRect.width,
      maxHeight: Math.max(0, Math.min(400, openAbove ? spaceAbove : spaceBelow)),
    };
    const previousPosition = dropdownPositionRef.current;
    if (
      previousPosition &&
      previousPosition.top === nextPosition.top &&
      previousPosition.bottom === nextPosition.bottom &&
      previousPosition.left === nextPosition.left &&
      previousPosition.width === nextPosition.width &&
      previousPosition.maxHeight === nextPosition.maxHeight
    ) {
      return;
    }
    dropdownPositionRef.current = nextPosition;
    setSuggestionDropdownPosition(nextPosition);
  }, []);

  /** 滚动 / resize 可能连续触发，合并到下一帧只同步一次 */
  const scheduleSuggestionDropdownSync = useCallback(() => {
    if (positionFrameRef.current !== null) return;
    positionFrameRef.current = window.requestAnimationFrame(() => {
      positionFrameRef.current = null;
      syncSuggestionDropdownPosition();
    });
  }, [syncSuggestionDropdownPosition]);

  const cancelScheduledDropdownClose = useCallback(() => {
    if (blurCloseTimerRef.current === null) return;
    window.clearTimeout(blurCloseTimerRef.current);
    blurCloseTimerRef.current = null;
  }, []);

  const closeSuggestionDropdown = useCallback(() => {
    cancelScheduledDropdownClose();
    // close() 会取消挂起防抖，否则定时器到期后下拉会重新弹出
    closeAutocomplete();
    dropdownPositionRef.current = null;
    setSuggestionDropdownPosition(null);
  }, [cancelScheduledDropdownClose, closeAutocomplete]);

  /** 失焦后延迟收起：留出候选点击窗口，重新聚焦前不会误关 */
  const scheduleDropdownClose = useCallback(() => {
    cancelScheduledDropdownClose();
    blurCloseTimerRef.current = window.setTimeout(() => {
      blurCloseTimerRef.current = null;
      closeSuggestionDropdown();
    }, SUGGESTION_BLUR_CLOSE_DELAY_MS);
  }, [cancelScheduledDropdownClose, closeSuggestionDropdown]);

  // ClearButton 会同时触发 onChange('') 与 onClear，去重保证一次点击只清空一次
  const handleStockSearchClear = useCallback(() => {
    if (isClearInFlightRef.current) return;
    isClearInFlightRef.current = true;
    setStockQueryDraft(null);
    setConfirmedStockLabel('');
    resetAutocomplete();
    closeSuggestionDropdown();
    onChange('');
    onClear?.();
    queueMicrotask(() => {
      isClearInFlightRef.current = false;
    });
  }, [closeSuggestionDropdown, onChange, onClear, resetAutocomplete]);

  const commitStockSuggestion = useCallback((suggestion: StockSuggestion) => {
    // 点击候选前输入框已失焦，先把挂起的收起取消，避免收起逻辑与选中重复执行
    cancelScheduledDropdownClose();
    setStockQueryDraft(null);
    const displayLabel = getStockDisplayLabel(suggestion.name, suggestion.canonicalCode);
    setConfirmedStockLabel(displayLabel);
    onChange(suggestion.displayCode);
    closeSuggestionDropdown();
    onSubmit?.({
      ...suggestion,
      code: suggestion.displayCode,
      displayLabel,
      source: 'autocomplete',
    });
  }, [cancelScheduledDropdownClose, closeSuggestionDropdown, onChange, onSubmit]);

  const clearSuggestionHighlight = useCallback(
    () => setHighlightedSuggestionIndex(-1),
    [setHighlightedSuggestionIndex],
  );

  const handleStockSearchKeyDown = useCallback((event: KeyboardEvent<HTMLInputElement>) => {
    // 输入法组合期间方向键 / 回车属于候选词确认，交给浏览器处理
    if (isImeComposing || event.nativeEvent.isComposing) return;

    switch (event.key) {
      case 'ArrowDown':
        if (!isSuggestionDropdownOpen) break;
        event.preventDefault();
        highlightNextSuggestion();
        break;
      case 'ArrowUp':
        if (!isSuggestionDropdownOpen) break;
        event.preventDefault();
        highlightPreviousSuggestion();
        break;
      case 'Enter': {
        event.preventDefault();
        // 提交可见文本而非外部 value：快速输入后回车时 value 可能仍是上一轮旧值
        const submittedText = visibleInputText.trim();
        setStockQueryDraft(null);

        // 优先提交展开列表中的高亮项或首项，复用已有结果。防抖尚未完成时，只接受精确匹配。
        // 已确认标签可从括号内取出规范代码，保留交易所后缀，避免同代码跨市场误选。
        let suggestionToCommit: StockSuggestion | undefined;
        if (!isAutocompleteRuntimeFallback && submittedText) {
          if (isSuggestionDropdownOpen) {
            suggestionToCommit = stockSuggestions[highlightedSuggestionIndex] ?? stockSuggestions[0];
          } else {
            const searchText = confirmedStockLabel === submittedText
              ? submittedText.match(/[（(]([^()（）]+)[）)]$/)?.[1] ?? submittedText
              : submittedText;
            const [exactCandidate] = searchStocks(searchText, stockIndex, { limit: 1 });
            if (exactCandidate?.matchType === 'exact') suggestionToCommit = exactCandidate;
          }
        }
        if (suggestionToCommit) {
          commitStockSuggestion(suggestionToCommit);
          break;
        }

        closeSuggestionDropdown();
        if (submittedText) {
          onSubmit?.({
            canonicalCode: submittedText,
            code: submittedText,
            displayLabel: submittedText,
            source: 'manual',
          });
        }
        break;
      }
      case 'Escape':
        event.preventDefault();
        closeSuggestionDropdown();
        break;
    }
  }, [
    isImeComposing,
    highlightNextSuggestion,
    highlightPreviousSuggestion,
    visibleInputText,
    confirmedStockLabel,
    isSuggestionDropdownOpen,
    stockSuggestions,
    highlightedSuggestionIndex,
    isAutocompleteRuntimeFallback,
    stockIndex,
    commitStockSuggestion,
    closeSuggestionDropdown,
    onSubmit,
  ]);

  // 组合开始：组合中的拼音串不是最终查询，先取消待执行的搜索
  const handleCompositionStart = () => {
    setIsImeComposing(true);
    closeSuggestionDropdown();
  };

  // 组合结束：用最终文本补一次搜索，否则中文输入要等下一次按键才出候选
  const handleCompositionEnd = (event: CompositionEvent<HTMLInputElement>) => {
    setIsImeComposing(false);
    const composedText = event.currentTarget.value;
    if (!confirmedStockLabel && composedText.length >= SEARCH_CONFIG.MIN_QUERY_LENGTH) {
      updateSuggestionQuery(composedText);
    }
  };

  // 输入：同步草稿与对外值；组合期间只同步文本，不触发搜索
  const handleInputChange = (raw: string) => {
    if (raw === '') {
      handleStockSearchClear();
      return;
    }
    setStockQueryDraft(raw);
    setConfirmedStockLabel('');
    if (!isImeComposing) updateSuggestionQuery(raw);
    onChange(raw);
  };

  // 外部 value 变化时：不在编辑则收起下拉，正在编辑则用新值补一次搜索。
  // 清空场景已在渲染期同步状态，这里只负责收起下拉。
  useEffect(() => {
    if (previousStockCodeRef.current === value) return;
    previousStockCodeRef.current = value;
    if (value === '' || stockQueryDraft === null) {
      // 外部清空或回填股票时收起下拉并取消挂起搜索。
      // eslint-disable-next-line react-hooks/set-state-in-effect
      closeSuggestionDropdown();
      return;
    }
    // 父级回显本次输入时，输入事件已安排搜索。组合中也只同步文本。
    if (!isImeComposing && value !== stockQueryDraft) updateSuggestionQuery(stockQueryDraft);
  }, [value, updateSuggestionQuery, stockQueryDraft, closeSuggestionDropdown, isImeComposing]);

  const shouldOpenSuggestions = !isDisabled && isSuggestionDropdownOpen;
  useEffect(() => {
    if (!shouldOpenSuggestions) return;

    // 打开时先安排定位，滚动与尺寸变化统一按帧更新。
    scheduleSuggestionDropdownSync();
    const group = searchFieldGroupRef.current;
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleSuggestionDropdownSync);
    if (group) observer?.observe(group);
    window.addEventListener('resize', scheduleSuggestionDropdownSync);
    window.addEventListener('scroll', scheduleSuggestionDropdownSync, { capture: true, passive: true });

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', scheduleSuggestionDropdownSync);
      window.removeEventListener('scroll', scheduleSuggestionDropdownSync, true);
      if (positionFrameRef.current !== null) {
        window.cancelAnimationFrame(positionFrameRef.current);
        positionFrameRef.current = null;
      }
    };
  }, [shouldOpenSuggestions, scheduleSuggestionDropdownSync]);

  // 卸载时清掉挂起的失焦收起。
  useEffect(() => cancelScheduledDropdownClose, [cancelScheduledDropdownClose]);

  const isSuggestionExpanded = shouldOpenSuggestions && Boolean(suggestionDropdownPosition);
  const activeOptionId =
    isSuggestionExpanded && stockSuggestions[highlightedSuggestionIndex]
      ? `${suggestionListId}-option-${highlightedSuggestionIndex}`
      : undefined;

  // 定位对象只随位置变化重建，配合列表 memo 避免每次渲染都产生新 style
  const suggestionDropdownStyle = useMemo<CSSProperties | undefined>(() => {
    if (!suggestionDropdownPosition) return undefined;
    return { position: 'fixed', ...suggestionDropdownPosition };
  }, [suggestionDropdownPosition]);

  const renderSuggestionDropdown = () => {
    if (!isSuggestionExpanded || !suggestionDropdownStyle) return null;
    const suggestionDropdown = (
      <StockSearchList
        style={suggestionDropdownStyle}
        listId={suggestionListId}
        stockSuggestions={stockSuggestions}
        highlightedSuggestionIndex={highlightedSuggestionIndex}
        size={size}
        onSelectSuggestion={commitStockSuggestion}
        onHighlightSuggestion={setHighlightedSuggestionIndex}
        onClearSuggestionHighlight={clearSuggestionHighlight}
      />
    );
    return originalRender ? suggestionDropdown : createPortal(suggestionDropdown, document.body);
  };

  return (
    // stock-autocomplete 是 global.scss 中首页 placeholder/边框覆盖的选择器钩子，不可删
    <div className="relative stock-autocomplete">
      <SearchField
        name="stock-search"
        value={visibleInputText}
        aria-label={label ? undefined : ariaLabel ?? (ariaLabelledBy ? undefined : stockSearchPlaceholder)}
        aria-labelledby={label ? undefined : ariaLabelledBy}
        // react-aria 的 ClearButton 走 onClear，不能只依赖 onChange('')，否则展示标签可能残留
        onClear={handleStockSearchClear}
        onChange={handleInputChange}
      >
        {Boolean(label) && <Label className="mb-1 block form-field-label">{label}</Label>}
        <SearchField.Group
          ref={searchFieldGroupRef}
          className={cn(
            FORM_HEIGHT_SIZE[size],
            FORM_RADIUS_SIZE[size],
            'form-field-surface w-full flex items-center transition-all focus:outline-none',
            'disabled:cursor-not-allowed disabled:opacity-60',
            Boolean(label) && 'relative',
            className,
          )}
        >
          <SearchField.SearchIcon />
          <SearchField.Input
            className={cn(
              'h-full ![overflow:visible] ![text-overflow:clip]',
              FORM_TEXT_SIZE[size],
            )}
            type="text"
            placeholder={stockSearchPlaceholder}
            disabled={isDisabled}
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            role="combobox"
            aria-autocomplete={isAutocompleteRuntimeFallback ? 'none' : 'list'}
            aria-expanded={isSuggestionExpanded}
            aria-haspopup="listbox"
            aria-controls={isSuggestionExpanded ? suggestionListId : undefined}
            aria-activedescendant={activeOptionId}
            onFocus={() => {
              // 重新聚焦时取消待执行的收起，展开的候选保持可选。
              cancelScheduledDropdownClose();
              if (isSuggestionDropdownOpen) {
                syncSuggestionDropdownPosition();
              } else if (!confirmedStockLabel && visibleInputText.length >= SEARCH_CONFIG.MIN_QUERY_LENGTH) {
                // 已确认的展示标签在用户再次输入前无需搜索。
                updateSuggestionQuery(visibleInputText);
              }
            }}
            onKeyDown={handleStockSearchKeyDown}
            onCompositionStart={handleCompositionStart}
            onCompositionEnd={handleCompositionEnd}
            onBlur={() => {
              setStockQueryDraft(null);
              cancelPendingSuggestionSearch();
              scheduleDropdownClose();
            }}
          />
          {isStockIndexLoading && (
            <span
              className="mr-1 w-4 h-4 shrink-0 rounded-full border-2 border-cyan/20 border-t-cyan animate-spin"
              aria-hidden="true"
            />
          )}
          {visibleInputText && isClearable && !isDisabled && (
            <SearchField.ClearButton aria-label={t('common.clear')} />
          )}
        </SearchField.Group>
      </SearchField>

      {renderSuggestionDropdown()}
    </div>
  );
}

export function StockSearch(props: StockSearchProps) {
  return (
    <StockSearchBoundary>
      <StockSearchInner {...props} />
    </StockSearchBoundary>
  );
}

export default StockSearch;
