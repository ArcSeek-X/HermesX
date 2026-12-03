/**
 * SearchConditions完整Demo：单个案例展示配置JSON → 真实控件 → 标准筛选条件 → 查询请求。
 * 所有数据仅在当前页面内存中维护，不调用后端、不持久化。
 * @author Lensgcx (GaoCangxiong)
 */
import { useState } from 'react';
import { AppPage } from '@components/layout/AppPage';
import { HrsCheckbox } from '@components/basic/HrsCheckbox';
import { JsonViewer } from '@components';
import { SearchConditions, type SearchFilterDef } from '@components/common/SearchConditions';
import { DocsSection } from '../DocsSection';
import { searchDemoConditionsData, searchRadioDemoConditionsData } from './Docs_searchConditions.data';

/** 股票分析报告检索的单个筛选器实例；变化条件和查询条件分别展示，便于理解提交时机。 */
export default function DocsSearchConditionsPage() {
  const [searchDraftFiltersData, setSearchDraftFiltersFn] = useState<SearchFilterDef[]>([]);
  const [searchSubmittedFiltersData, setSearchSubmittedFiltersFn] = useState<SearchFilterDef[]>([]);
  const [isSearchDisabledState, setSearchDisabledFn] = useState(false);
  const [radioDraftFiltersData, setRadioDraftFiltersFn] = useState<SearchFilterDef[]>([]);
  const [radioSubmittedFiltersData, setRadioSubmittedFiltersFn] = useState<SearchFilterDef[]>([]);
  return (
    <AppPage className="flex flex-col gap-4">
      <header>
        <h1 className="text-lg font-semibold">SearchConditions 公共筛选器</h1>
        <p className="mt-1 text-xs text-foreground-dim">股票分析报告检索示例：配置决定控件，操作生成筛选条件，查询提交请求；此页面不发送接口请求。</p>
      </header>
      <DocsSection title="分析报告筛选联动案例" description="使用股票代码、分析评分、报告状态等业务字段，包含NumberField、单日/范围日期选择器及各选择控件；所属企业输入框禁用。">
        <div className="mb-4 flex items-center justify-end">
          <HrsCheckbox size="sm" label="禁用整个筛选器" isSelected={isSearchDisabledState}
            onChange={searchValueData => { if (typeof searchValueData === 'boolean') setSearchDisabledFn(searchValueData); }} />
        </div>
        <div role="region" aria-label="分析报告筛选器">
          <SearchConditions conditionsData={searchDemoConditionsData} onChangeFn={setSearchDraftFiltersFn}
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
