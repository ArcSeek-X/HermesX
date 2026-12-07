/**
 * 公共筛选器：管理本地草稿，按配置渲染控件，直接输出API filterList。
 * 不请求接口、不管理分页、不持久化数据。
 * @author Lensgcx (GaoCangxiong)
 */
import { useCallback, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { useSearchConditionsLayout } from './hooks/useSearchConditionsLayout';
import { HrsButton } from '@components/basic/HrsButton';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { cn } from '@/utils/cn';
import { SearchConditionControl } from './SearchConditionControl';
import { querySearchFiltersFn } from './utils/searchConditionUtils';
import type { SearchConditionsProps, SearchValueDef } from './types';

/**
 * 配置驱动的可展开筛选器：内部维护控件草稿，对外只输出标准 filterList。
 * @returns 包含全部筛选项及查询、重置按钮的 form 元素。
 */
export function SearchConditions({
  conditionsData, // 筛选项配置，决定控件类型、字段名与顺序；fieldName 在同一组件内须唯一
  onQueryFn, // 查询/回车/重置时提交标准条件，入参为 filterList；重置时传空数组
  onChangeFn, // 控件变化时同步标准条件，可选；不传则只在提交时通知
  isDisabledState = false, // 是否禁用整个筛选器，默认 false；禁用时控件与按钮均不可交互
  size = 'sm',
  queryLabel, // 查询按钮文案，默认取 i18n 的 component.searchConditions.query
  resetLabel, // 重置按钮文案，默认取 i18n 的 component.searchConditions.reset
  className // 表单根节点附加类名；默认首行展示，更多按钮展开后续行
}: SearchConditionsProps) {
  const { t } = useUiLanguage();
  const [isSearchExpandedState, setSearchExpandedFn] = useState(false);
  const searchContentIdCode = useId();
  const { searchContentRefData, searchLayoutData } = useSearchConditionsLayout(conditionsData, size);
  const hasSearchOverflowState = searchLayoutData.firstRowCount < conditionsData.length;

  const [searchValuesData, setSearchValuesFn] = useState<Record<string, SearchValueDef>>({});
  /** 同步引用保证控件变更后紧接提交时，读取的也是最新草稿。 */
  const searchValuesRefData = useRef(searchValuesData);
  // 保持传给各控件的变更回调稳定，同时使用最新的已提交配置。
  const searchChangeConfigRef = useRef({ conditionsData, onChangeFn });
  useLayoutEffect(() => {
    searchChangeConfigRef.current = { conditionsData, onChangeFn };
  }, [conditionsData, onChangeFn]);

  /** 输入和重置共用更新入口，变化通知统一使用filterList格式。 */
  const updateSearchValuesFn = useCallback((searchNextValuesData: Record<string, SearchValueDef>) => {
    searchValuesRefData.current = searchNextValuesData;
    setSearchValuesFn(searchNextValuesData);
    const { conditionsData, onChangeFn } = searchChangeConfigRef.current;
    onChangeFn?.(querySearchFiltersFn(conditionsData, searchNextValuesData));
  }, []);

  const changeSearchFieldFn = useCallback((fieldName: string, searchValueData: SearchValueDef) => {
    updateSearchValuesFn({ ...searchValuesRefData.current, [fieldName]: searchValueData });
  }, [updateSearchValuesFn]);

  /** 查询按钮与原生表单回车走同一提交入口，禁用态不提交。 */
  function submitSearchFn(searchEventData: FormEvent<HTMLFormElement>) {
    searchEventData.preventDefault();
    if (!isDisabledState) onQueryFn(querySearchFiltersFn(conditionsData, searchValuesRefData.current));
  }

  /** 清空控件并提交空条件，分页和分组范围由页面决定。 */
  function resetSearchFn(searchEventData: FormEvent<HTMLFormElement>) {
    searchEventData.preventDefault();
    if (isDisabledState) return;
    updateSearchValuesFn({});
    onQueryFn([]);
  }

  return (
    <form className={cn('flex w-full min-w-0 items-start gap-3', className)}
      onSubmit={submitSearchFn}
      onReset={resetSearchFn}
    >
      <div
        id={searchContentIdCode}
        className="min-w-0 flex-1 overflow-hidden transition-[height] duration-150 ease-out motion-reduce:transition-none"
        style={{ height: isSearchExpandedState ? searchLayoutData.expandedHeight : searchLayoutData.collapsedHeight }}
      >
        <div ref={searchContentRefData} className="relative flex flex-wrap items-start gap-3 py-1">
          {conditionsData.map((searchConditionData, searchIndexCode) => (
            <SearchConditionControl
              key={searchConditionData.fieldName}
              conditionData={searchConditionData}
              valueData={searchValuesData[searchConditionData.fieldName]}
              size={size}
              isDisabledState={isDisabledState}
              isSearchHiddenState={!isSearchExpandedState && searchIndexCode >= searchLayoutData.firstRowCount}
              onChangeFn={changeSearchFieldFn} />
          ))}
        </div>
      </div>
      <div className={cn('flex shrink-0 items-center gap-2 py-1',
        conditionsData.slice(0, searchLayoutData.firstRowCount).some(searchConditionData => searchConditionData.fieldLabel) && 'pt-6')}>
        <HrsButton
          className={cn(!hasSearchOverflowState && 'invisible')}
          type="button"
          size={size}
          variant="ghost"
          isDisabled={isDisabledState || !hasSearchOverflowState}
          tabIndex={hasSearchOverflowState ? 0 : -1}
          aria-expanded={isSearchExpandedState}
          aria-controls={searchContentIdCode}
          aria-hidden={!hasSearchOverflowState || undefined}
          onClick={() => setSearchExpandedFn(!isSearchExpandedState)}>
          {t(isSearchExpandedState ? 'component.searchConditions.less' : 'component.searchConditions.more')}
          <ChevronDown size={14} aria-hidden="true" className={cn('transition-transform motion-reduce:transition-none', isSearchExpandedState && 'rotate-180')} />
        </HrsButton>
        <HrsButton size={size} type="submit" isDisabled={isDisabledState}>{queryLabel ?? t('component.searchConditions.query')}</HrsButton>
        <HrsButton size={size} type="reset" variant="outline" isDisabled={isDisabledState}>{resetLabel ?? t('component.searchConditions.reset')}</HrsButton>
      </div>
    </form>
  );
}
