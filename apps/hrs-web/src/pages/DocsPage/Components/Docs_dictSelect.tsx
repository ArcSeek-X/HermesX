/**
 * @file Docs_dictSelect.tsx
 * @description HrsDictSelect 组件文档页：字典选项加载、非就绪态提示与重试、历史编码回显、多选与尺寸。
 */

import React, { useCallback, useRef, useState } from 'react';
import { dictionaryApi } from '@/api/system/dictionary';
import { HrsButton, HrsDictSelect, JsonViewer } from '@components';
import { AppPage } from '@components/layout/AppPage';
import { ORG_NATURE_DICT_CODE } from '@components/common/OrgTree/config/orgTreeFilterConfig';
import { useUiLanguage } from '../../../contexts/UiLanguageContext';
import { DocsSection } from '../DocsSection';

/** 请求不存在的分类编码，用于演示「该字典不存在」。 */
const MISSING_DICT_CODE = 'dt_docs_not_exists';

/** 已停用的分类编码，用于演示「该字典已停用」；服务端返回 status=0 且不带候选。 */
const DISABLED_DICT_CODE = 'dt_legacy_risk_strategy';

/**
 * 字典选择器组件文档演示页。
 *
 * HrsDictSelect 与 HrsSelect 的差别只在选项来源：候选由字典服务按 dictCode 获取，
 * 组件自身负责把 dictValue 映射为选中值、dictLabel 映射为显示文本，并处理
 * 加载中 / 停用 / 缺失 / 空 / 失败五种状态与已保存的历史编码。
 */
export const DocsDictSelectPage: React.FC = () => {
  const { t } = useUiLanguage();
  // 示例一：单选受控值
  const [nature, setNature] = useState<string | null>(null);
  // 示例二：已保存值（历史编码）遇到可用字典，选中值原样回填
  const [historicalNature, setHistoricalNature] = useState<string | null>('LEGACY_CODE');
  const hasSimulatedFailure = useRef(false);
  const loadRetryExampleOptions = useCallback(async (dictCode: string) => {
    if (!hasSimulatedFailure.current) {
      hasSimulatedFailure.current = true;
      throw new Error('字典选项请求模拟失败');
    }
    return dictionaryApi.queryOptionsFn(dictCode);
  }, []);
  // 示例四：多选受控值
  const [multipleNature, setMultipleNature] = useState<string[]>([]);
  // 示例六：form 提交时读取的真实值
  const [formValue, setFormValue] = useState<string | null>(null);

  return (
    <AppPage>
      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-lg font-semibold text-primary-text">
            {t('layout.nav.development.docsDictSelect.title')}
          </h1>
          <p className="text-xs text-muted">
            基于字典服务的选择器（HrsDictSelect）。入参只多一个 dictCode：候选取该分类下的有效选项，
            dictValue 作为选中值、dictLabel 作为显示文本；加载过程不自动预选、不触发 onChange，
            非就绪态的状态提示与重试入口都在下拉弹层内。
          </p>
        </header>

        {/* 1. 基础用法 */}
        <DocsSection
          title="示例一：基础用法（dictCode 驱动候选）"
          description="传入字典分类编码即可，无需自行组装 options。options 在弹层内渲染，dictValue 通过 onChange 回传给业务字段。"
        >
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <HrsDictSelect
              dictCode={ORG_NATURE_DICT_CODE}
              label="组织性质"
              value={nature}
              onChange={value => setNature(value === null || typeof value === 'string' ? value : null)}
            />
            <JsonViewer data={{ value: nature }} size="xs" />
          </div>
        </DocsSection>

        {/* 2. 历史编码回显 */}
        <DocsSection
          title="示例二：历史编码回显（已保存值不在候选中）"
          description="options 就绪后，选中值里不在候选中的编码不会进入列表；单选时借用 placeholder 回显，多选时在下方以「当前值」列出，避免旧数据被静默丢弃。"
        >
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-3">
              <HrsDictSelect
                dictCode={ORG_NATURE_DICT_CODE}
                label="组织性质（预置历史编码）"
                placeholder="请选择组织性质"
                value={historicalNature}
                onChange={value => setHistoricalNature(value === null || typeof value === 'string' ? value : null)}
              />
              <span className="text-xs text-secondary-text">
                历史编码 LEGACY_CODE 不在字典候选中，但不会触发 onChange，也不污染候选列表。
              </span>
            </div>
            <JsonViewer data={{ value: historicalNature }} size="xs" />
          </div>
        </DocsSection>

        {/* 3. 非就绪态展示 */}
        <DocsSection
          title="示例三：停用 / 缺失 / 加载失败"
          description="停用和缺失会在弹层内提示原因。「模拟请求失败」首次加载会失败，展开后点「重试」可重新请求组织性质选项。"
        >
          <div className="flex flex-wrap items-start gap-6">
            <div className="flex w-56 flex-col gap-2">
              <span className="text-[11px] text-muted">已停用的字典</span>
              <HrsDictSelect dictCode={DISABLED_DICT_CODE} label="历史风控策略" />
            </div>
            <div className="flex w-56 flex-col gap-2">
              <span className="text-[11px] text-muted">不存在的字典</span>
              <HrsDictSelect dictCode={MISSING_DICT_CODE} label="不存在的分类" />
            </div>
            <div className="flex w-56 flex-col gap-2">
              <HrsDictSelect
                dictCode={ORG_NATURE_DICT_CODE}
                label="模拟请求失败"
                loadOptions={loadRetryExampleOptions}
              />
            </div>
            <div className="flex w-56 flex-col gap-2">
              <span className="text-[11px] text-muted">可用字典（对照）</span>
              <HrsDictSelect dictCode={ORG_NATURE_DICT_CODE} label="组织性质" />
            </div>
          </div>
        </DocsSection>

        {/* 4. 多选 */}
        <DocsSection
          title="示例四：多选（selectionMode=multiple）"
          description="value 为数组；用户勾选时会保留不在候选中的历史编码，不会因为一次选择把旧值冲掉。"
        >
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <HrsDictSelect
              dictCode={ORG_NATURE_DICT_CODE}
              label="组织性质（多选）"
              selectionMode="multiple"
              value={multipleNature}
              onChange={value => setMultipleNature(Array.isArray(value) ? value.map(String) : [])}
            />
            <JsonViewer data={{ value: multipleNature }} inlineArrays size="xs" />
          </div>
        </DocsSection>

        {/* 5. 尺寸与禁用 */}
        <DocsSection
          title="示例五：尺寸与禁用"
          description="size 与 HrsSelect 一致（xs / sm / md / lg）；isDisabled 关闭整个选择器，此时弹层不会展开，也不提供重试。"
        >
          <div className="flex flex-wrap items-end gap-6">
            <div className="flex w-50 flex-col gap-2">
              <span className="text-[11px] text-muted">size=xs</span>
              <HrsDictSelect dictCode={ORG_NATURE_DICT_CODE} placeholder="请选择" size="xs" />
            </div>
            <div className="flex w-50 flex-col gap-2">
              <span className="text-[11px] text-muted">size=lg</span>
              <HrsDictSelect dictCode={ORG_NATURE_DICT_CODE} placeholder="请选择" size="lg" />
            </div>
            <div className="flex w-50 flex-col gap-2">
              <span className="text-[11px] text-muted">isDisabled</span>
              <HrsDictSelect dictCode={ORG_NATURE_DICT_CODE} placeholder="请选择" isDisabled />
            </div>
          </div>
        </DocsSection>

        {/* 6. 表单字段 */}
        <DocsSection
          title="示例六：作为表单字段"
          description="与 HrsSelect 共用 label / description / isRequired / isInvalid / errorMessage 契约，提交时读取的是 dictValue，不是 dictLabel。"
        >
          <div className="flex max-w-64 flex-col gap-3">
            <HrsDictSelect
              dictCode={ORG_NATURE_DICT_CODE}
              label="组织性质（必填）"
              placeholder="请选择组织性质"
              isRequired
              isInvalid={!formValue}
              errorMessage={formValue ? undefined : '组织性质为必填项'}
              description="保存后用于组织画像与筛选"
              value={formValue}
              onChange={value => setFormValue(value === null || typeof value === 'string' ? value : null)}
            />
            <span className="text-xs text-secondary-text">提交值（dictValue）：{formValue ?? '空'}</span>
            <HrsButton type="button" size="xs" variant="ghost" onClick={() => setFormValue(null)}>
              清空
            </HrsButton>
          </div>
        </DocsSection>
      </div>
    </AppPage>
  );
};

export default DocsDictSelectPage;
