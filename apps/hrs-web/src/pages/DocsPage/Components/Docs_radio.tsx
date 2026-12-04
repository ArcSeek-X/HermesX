/**
 * @file Docs_radio.tsx
 * @description HrsRadio 单选组组件文档演示页：受控 / 非受控绑定、分组说明、校验状态、横向排列与尺寸。
 * @author Lensgcx (GaoCangxiong)
 * @date 2026-12-02
 */

import React, { useState } from 'react';
import { HrsRadio, type HrsRadioOptionDef, type HrsRadioSize } from '@components';
import { AppPage } from '@components/layout/AppPage';
import { useUiLanguage } from '../../../contexts/UiLanguageContext';
import { DocsSection } from '../DocsSection';

/** 订阅方案示例选项。 */
const planOptionsData: HrsRadioOptionDef[] = [
  { value: 'basic', label: '基础版', description: '适合个人试用' },
  { value: 'premium', label: '专业版', description: '包含高级分析报告' },
  { value: 'business', label: '企业版', description: '支持团队协作与不限量消息' },
];

/** 横向排列示例选项，用于演示横向布局与错误提示。 */
const horizontalOptionsData: HrsRadioOptionDef[] = [
  { value: 'standard', label: '标准配送' },
  { value: 'express', label: '加急配送' },
];

/** 配送方式示例选项，用于演示单项禁用。 */
const deliveryOptionsData: HrsRadioOptionDef[] = [
  { value: 'standard', label: '标准配送' },
  { value: 'express', label: '加急配送' },
  { value: 'pickup', label: '到店自提', isDisabled: true },
];

/** 校验示例选项。 */
const requiredOptionsData: HrsRadioOptionDef[] = [
  { value: 'email', label: '邮件通知' },
  { value: 'sms', label: '短信通知' },
];

export const DocsRadioPage: React.FC = () => {
  const { t } = useUiLanguage();
  const [selectedPlanCode, setSelectedPlanCodeFn] = useState('premium');
  const [uncontrolledPlanCode, setUncontrolledPlanCodeFn] = useState('basic');
  const [horizontalDeliveryCode, setHorizontalDeliveryCodeFn] = useState('');
  const [requiredContactCode, setRequiredContactCodeFn] = useState('');

  return (
    <AppPage>
      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-lg font-semibold text-primary-text">{t('layout.nav.development.docsRadio.title')}</h1>
          <p className="text-xs text-muted">
            基于 HeroUI RadioGroup 封装的单选组（HrsRadio）。只需传 options 与表单绑定值，
            分组标题、说明、校验提示与圆形控件结构由组件统一渲染。
          </p>
        </header>

        <DocsSection
          title="示例一：受控单选组"
          description="value 为 option.value，onChange 直接回传选中的字符串值。"
        >
          <span className="text-xs text-secondary-text">当前选中：{selectedPlanCode || '无'}</span>
          <HrsRadio
            name="plan"
            label="订阅方案"
            description="选择一个适合当前团队的方案"
            value={selectedPlanCode}
            onChange={setSelectedPlanCodeFn}
            options={planOptionsData}
          />
        </DocsSection>

        <DocsSection
          title="示例二：非受控单选组"
          description="不传 value 时使用 defaultValue 作为初始选中项；onChange 仍会回传最新值。"
        >
          <span className="text-xs text-secondary-text">
            最近选择：{uncontrolledPlanCode || '无'}
          </span>
          <HrsRadio
            name="uncontrolledPlan"
            label="默认方案"
            defaultValue="basic"
            onChange={setUncontrolledPlanCodeFn}
            options={planOptionsData}
          />
        </DocsSection>

        <DocsSection
          title="示例三：横向排列与错误提示"
          description="orientation 设为 horizontal 可横向排列；组件级 isInvalid + errorMessage 在组下方提示。"
        >
          <span className="text-xs text-secondary-text">当前选中：{horizontalDeliveryCode || '无'}</span>
          <HrsRadio
            name="horizontalDelivery"
            label="配送方式"
            orientation="horizontal"
            value={horizontalDeliveryCode}
            onChange={setHorizontalDeliveryCodeFn}
            isInvalid={!horizontalDeliveryCode}
            errorMessage={horizontalDeliveryCode ? undefined : '请选择一种配送方式'}
            options={horizontalOptionsData}
          />
        </DocsSection>

        <DocsSection
          title="示例四：单项禁用"
          description="选项用 disabled 禁用（内部映射为 Radio 的 isDisabled）。"
        >
          <HrsRadio
            name="delivery"
            label="配送方式"
            defaultValue="standard"
            options={deliveryOptionsData}
          />
        </DocsSection>

        <DocsSection
          title="示例五：尺寸（size）"
          description="size 支持 xs / sm / md / lg，默认 md，同时缩放圆形控件、白色小圆与文案。"
        >
          <div className="flex flex-wrap items-start gap-10">
            {(['xs', 'sm', 'md', 'lg'] as HrsRadioSize[]).map((size) => (
              <HrsRadio
                key={size}
                name={`size-${size}`}
                size={size}
                defaultValue="basic"
                options={[{ value: 'basic', label: `size=${size}` }]}
              />
            ))}
          </div>
        </DocsSection>

        <DocsSection
          title="示例六：必填与错误提示"
          description="isRequired / isInvalid 由 RadioGroup 透传，errorMessage 渲染为 HeroUI FieldError。"
        >
          <span className="text-xs text-secondary-text">当前选中：{requiredContactCode || '无'}</span>
          <HrsRadio
            value={requiredContactCode}
            name="contactPreference"
            label="通知渠道"
            description="请选择一种接收方式"
            isRequired
            isInvalid={!requiredContactCode}
            errorMessage={requiredContactCode ? undefined : '请至少选择一种通知渠道'}
            onChange={setRequiredContactCodeFn}
            options={requiredOptionsData}
          />
        </DocsSection>
      </div>
    </AppPage>
  );
};

export default DocsRadioPage;
