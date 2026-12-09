/**
 * HrsTextArea 组件文档演示页：受控用法、尺寸、行数、交互状态与表单组合。
 */

import React, { useState } from 'react';
import { HrsButton, HrsTextArea, showToast } from '@components';
import { AppPage } from '@components/layout/AppPage';
import { useUiLanguage } from '../../../contexts/UiLanguageContext';
import { DocsSection } from '../DocsSection';

/** 尺寸档位数据（示例二） */
const SIZE_ITEMS = [
  { size: 'xs', label: 'xs（超紧凑）' },
  { size: 'sm', label: 'sm（默认）' },
  { size: 'md', label: 'md' },
  { size: 'lg', label: 'lg' },
] as const;

/** rows 行数档位数据（示例三） */
const ROWS_ITEMS = [
  { rows: 1, label: 'rows=1' },
  { rows: 3, label: 'rows=3' },
  { rows: 5, label: 'rows=5（组件默认）' },
  { rows: 8, label: 'rows=8' },
];

/**
 * 通用多行文本输入组件文档演示页。
 *
 * HrsTextArea 基于 HeroUI TextArea 封装：继承原生 textarea 属性全透传（含受控 value / onChange）；
 * size 四档控制最小高度 / 字号 / 圆角（实际高度仍由 rows 与拖拽共同决定）；rows 默认 5；
 * 默认、悬停和聚焦状态复用项目的表单外观。
 */
export const DocsTextAreaPage: React.FC = () => {
  const { t } = useUiLanguage();
  const [text, setText] = useState('这是一段初始的多行文本内容，用于演示 HrsTextArea 的受控用法。');
  const [limited, setLimited] = useState('');
  const [draft, setDraft] = useState('');

  const handleSubmit = () => {
    const firstLine = draft.split('\n')[0] || '（空）';
    showToast.success({ title: '提交成功', description: `内容首行：${firstLine}` });
  };

  return (
    <AppPage className="min-w-0">
      <div className="flex min-w-0 flex-col gap-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-lg font-semibold text-primary-text">{t('layout.nav.development.docsTextArea.title')}</h1>
          <p className="text-xs text-muted">
            通用多行文本输入组件（HrsTextArea），基于 HeroUI TextArea 封装。继承原生 textarea 属性全透传；
            size 控制字号和圆角，rows 控制可见行数。占位文字、边框、背景和阴影沿用统一表单样式。
          </p>
        </header>

        {/* 1. 基础受控用法 */}
        <DocsSection title="示例一：基础受控用法（value / onChange）" description="通过 value 和 onChange 控制内容并实时回显字数。宽度可通过 className 设置，本例使用 w-full max-w-[600px]，容器不足 600px 时随容器收窄。">
          <HrsTextArea
            className="w-full min-w-0 max-w-[600px]"
            label="多行内容"
            description={`当前 ${text.length} 字`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="输入多行内容"
          />
        </DocsSection>

        {/* 2. 尺寸对比 */}
        <DocsSection title="示例二：尺寸对比" description="size 沿用表单共用的字号和圆角。xs、sm 为 12px，md、lg 为 14px。默认使用 sm。">
          <div className="flex flex-wrap items-end gap-4">
            {SIZE_ITEMS.map((item) => (
              <div key={item.size} className="flex flex-col gap-1">
                <span className="text-xs text-secondary-text">{item.label}</span>
                <HrsTextArea size={item.size} placeholder="请输入内容" />
              </div>
            ))}
          </div>
        </DocsSection>

        {/* 3. rows 可见行数 */}
        <DocsSection title="示例三：rows 与高度" description="初始高度为 size 对应的表单高度乘以 rows。默认 sm 的基准高度是 32px，rows 默认为 5，初始高度为 160px。也可拖拽调整高度。">
          <div className="flex flex-wrap items-end gap-4">
            {ROWS_ITEMS.map((item) => (
              <div key={item.rows} className="flex flex-col gap-1">
                <span className="text-xs text-secondary-text">{item.label}</span>
                <HrsTextArea rows={item.rows} placeholder="输入多行内容" />
              </div>
            ))}
          </div>
        </DocsSection>

        {/* 4. 禁用与只读 + maxLength */}
        <DocsSection title="示例四：禁用与只读 + maxLength" description="disabled 显式禁用；传 value 但未传 onChange 时自动补 readOnly（只读展示语义）；maxLength 原生限制配合字数回显。">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-xs text-secondary-text">禁用态（disabled）</span>
              <HrsTextArea className="w-full" value="禁用的多行内容" disabled />
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-xs text-secondary-text">只读展示（value 无 onChange）</span>
              <HrsTextArea className="w-full" value="不可编辑的只读展示内容" />
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-xs text-secondary-text">字数限制（maxLength）</span>
              <HrsTextArea
                className="w-full"
                value={limited}
                onChange={(e) => setLimited(e.target.value)}
                placeholder="最多输入 100 个字符"
                maxLength={100}
              />
              <p className="text-xs text-secondary-text">已输入 {limited.length} / 100 字</p>
            </div>
          </div>
        </DocsSection>

        {/* 5. 提交表单组合 */}
        <DocsSection title="示例五：提交表单组合（HrsTextArea + HrsButton）" description="模拟备注提交场景：填写多行备注后点击「提交」，经 Toast 回显内容首行。">
          <HrsTextArea
            className="w-full min-w-0 max-w-[600px]"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="填写多行备注内容"
            rows={4}
          />
          <div className="flex flex-wrap gap-3 border-t border-border/60 pt-3">
            <HrsButton variant="primary" size="sm" onClick={handleSubmit}>提交</HrsButton>
            <HrsButton size="sm" variant="ghost" onClick={() => setDraft('')}>清空</HrsButton>
          </div>
        </DocsSection>
      </div>
    </AppPage>
  );
};

export default DocsTextAreaPage;
