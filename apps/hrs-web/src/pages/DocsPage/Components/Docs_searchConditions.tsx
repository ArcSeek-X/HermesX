/**
 * SearchConditions完整Demo：单个案例展示配置JSON → 真实控件 → 标准筛选条件 → 查询请求。
 * 国家选项读取系统字典，筛选结果仅在当前页面内展示。
 * @author Lensgcx (GaoCangxiong)
 */
import { useMemo, useState } from 'react';
import { useSystemCountries } from '@/hooks/useSystemCountries';
import { AppPage } from '@components/layout/AppPage';
import { PageHeader } from '@components/layout/PageLayout/PageHeader';
import { HrsCheckbox } from '@components/basic/HrsCheckbox';
import { HrsSelect } from '@components/basic/HrsSelect';
import { JsonViewer } from '@components';
import { SearchConditions, type SearchConditionsProps, type SearchFilterDef } from '@components/common/SearchConditions';
import { DocsSection } from '../DocsSection';
import { buildSearchDemoConditions, searchRadioDemoConditionsData } from './Docs_searchConditions.data';

/** 股票分析报告检索的单个筛选器实例；变化条件和查询条件分别展示，便于理解提交时机。 */
export default function DocsSearchConditionsPage() {
  const { countryOptions, countriesDegraded, countriesError, isFetchingCountries } = useSystemCountries();
  const searchDemoConditionsData = useMemo(() => buildSearchDemoConditions(countryOptions), [countryOptions]);
  const [searchDraftFiltersData, setSearchDraftFiltersFn] = useState<SearchFilterDef[]>([]);
  const [searchSubmittedFiltersData, setSearchSubmittedFiltersFn] = useState<SearchFilterDef[]>([]);
  const [isSearchDisabledState, setSearchDisabledFn] = useState(false);
  const [searchSize, setSearchSizeFn] = useState<NonNullable<SearchConditionsProps['size']>>('sm');
  const [radioDraftFiltersData, setRadioDraftFiltersFn] = useState<SearchFilterDef[]>([]);
  const [radioSubmittedFiltersData, setRadioSubmittedFiltersFn] = useState<SearchFilterDef[]>([]);
  return (
    <AppPage className="flex flex-col gap-4">
      <PageHeader
        title="SearchConditions 公共筛选器"
        description="股票分析报告检索示例。国家选项来自系统字典，点击查询仅展示请求 JSON。"
        rightSlot={(
          <div className="flex flex-wrap items-end gap-3">
            <HrsSelect
              label="筛选器尺寸"
              className="w-32"
              value={searchSize}
              options={[
                { value: 'xs', label: '小尺寸（xs）' }, { value: 'sm', label: '标准尺寸（sm）' },
                { value: 'md', label: '中尺寸（md）' }, { value: 'lg', label: '大尺寸（lg）' },
              ]}
              onChange={searchSizeValue => {
                if (searchSizeValue === 'xs' || searchSizeValue === 'sm' || searchSizeValue === 'md' || searchSizeValue === 'lg') {
                  setSearchSizeFn(searchSizeValue);
                }
              }} />
            <HrsCheckbox size="sm" label="禁用整个筛选器" isSelected={isSearchDisabledState}
              onChange={searchValueData => { if (typeof searchValueData === 'boolean') setSearchDisabledFn(searchValueData); }} />
          </div>
        )}
      />
      <DocsSection title="分析报告筛选联动案例" description="可按股票、国家/市场、分析评分、报告日期与状态等条件筛选。股票搜索框内按回车确认候选，点击查询提交筛选条件。">
        {(isFetchingCountries || countriesError || countriesDegraded) && (
          <p role="status" className="mb-2 text-xs text-foreground-dim">
            {isFetchingCountries ? '正在加载国家字典…' : countriesError ?? '国家字典暂不完整，当前展示可用选项。'}
          </p>
        )}
        <div role="region" aria-label="分析报告筛选器">
          <SearchConditions size={searchSize} conditionsData={searchDemoConditionsData} onChangeFn={setSearchDraftFiltersFn}
            onQueryFn={setSearchSubmittedFiltersFn} isDisabledState={isSearchDisabledState} />
        </div>
      </DocsSection>
      <p className="text-sm text-foreground-dim">conditionsData → 表单控件 → onChangeFn（实时条件）→ onQueryFn（查询/重置）→ 请求的 filterList</p>
      <div className="grid min-w-0 gap-4 xl:grid-cols-3">
        <section aria-label="输入配置JSON" className="min-w-0 rounded-lg border border-border p-3">
          <h2 className="mb-2 text-sm font-semibold">1. 输入配置 JSON</h2>
          <p className="mb-2 text-xs text-foreground-dim">与上方渲染使用同一个配置数组。fieldName连接控件和输出字段。</p>
          <JsonViewer data={{ conditionsData: searchDemoConditionsData }} maxHeight="420px" size="xs" />
        </section>
        <section aria-label="实时筛选JSON" className="min-w-0 rounded-lg border border-border p-3">
          <h2 className="mb-2 text-sm font-semibold">2. 实时筛选值 JSON</h2>
          <p className="mb-2 text-xs text-foreground-dim">操作控件立即更新。comparison自动推导，数字0、布尔false和字符串编码保留类型。</p>
          <JsonViewer data={searchDraftFiltersData} maxHeight="420px" size="xs" />
        </section>
        <section aria-label="提交请求JSON" className="min-w-0 rounded-lg border border-border p-3">
          <h2 className="mb-2 text-sm font-semibold">3. 查询请求 JSON</h2>
          <p className="mb-2 text-xs text-foreground-dim">点击查询或回车才更新；重置清空。分页参数由页面组合。</p>
          <JsonViewer data={{ pageNum: 1, pageSize: 20, filterList: searchSubmittedFiltersData }} maxHeight="420px" size="xs" />
        </section>
      </div>
      <DocsSection title="formType: radio 单选筛选" description="单选条件由 HrsRadio 渲染，固定横向排列、sm 尺寸；选项 value 支持字符串与数字，数字 0 与空字符串按原始类型输出，禁用项不可选中。">
        <div role="region" aria-label="radio 筛选器">
          <SearchConditions conditionsData={searchRadioDemoConditionsData}
            onChangeFn={setRadioDraftFiltersFn} onQueryFn={setRadioSubmittedFiltersFn} />
        </div>
        <div className="mt-4 grid min-w-0 gap-4 xl:grid-cols-3">
          <section aria-label="radio 输入配置JSON" className="min-w-0 rounded-lg border border-border p-3">
            <h2 className="mb-2 text-sm font-semibold">1. 输入配置 JSON</h2>
            <p className="mb-2 text-xs text-foreground-dim">第一组为字符串 value（含全部与禁用项），第二组为数字 value（含 0）。</p>
            <JsonViewer data={{ conditionsData: searchRadioDemoConditionsData }} maxHeight="240px" size="xs" />
          </section>
          <section aria-label="radio 实时筛选JSON" className="min-w-0 rounded-lg border border-border p-3">
            <h2 className="mb-2 text-sm font-semibold">2. 实时筛选值 JSON</h2>
            <p className="mb-2 text-xs text-foreground-dim">选择后立即更新；comparison 固定为 EQUAL，数字 0 保留原始类型。</p>
            <JsonViewer data={radioDraftFiltersData} maxHeight="240px" size="xs" />
          </section>
          <section aria-label="radio 提交请求JSON" className="min-w-0 rounded-lg border border-border p-3">
            <h2 className="mb-2 text-sm font-semibold">3. 查询请求 JSON</h2>
            <p className="mb-2 text-xs text-foreground-dim">点击查询或回车更新；重置清空。分页参数由页面组合。</p>
            <JsonViewer data={{ pageNum: 1, pageSize: 20, filterList: radioSubmittedFiltersData }} maxHeight="240px" size="xs" />
          </section>
        </div>
      </DocsSection>
    </AppPage>
  );
}
