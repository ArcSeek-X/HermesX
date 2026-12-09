/**
 * @file Docs_hrsSwitch.tsx
 * @description HrsSwitch 开关组件文档演示页：受控 / 非受控绑定、说明与错误提示、尺寸、禁用与滑块图标。
 * @author Lensgcx (GaoCangxiong)
 * @date 2026-12-04
 */

import React, { useState } from 'react';
import { Sun } from 'lucide-react';
import { HrsSwitch, JsonViewer, type HrsSwitchSize } from '@components';
import { AppPage } from '@components/layout/AppPage';
import { PageHeader } from '@components/layout/PageLayout/PageHeader';
import { useUiLanguage } from '../../../contexts/UiLanguageContext';
import { DocsSection } from '../DocsSection';

/** 示例用的自定义开 / 关值。 */
const NOTIFY_MODE_ACTIVE = '自定义 - on';
const NOTIFY_MODE_INACTIVE = '自定义 - off';

export const DocsHrsSwitchPage: React.FC = () => {
  const { t } = useUiLanguage();
  const [notifyEnabled, setNotifyEnabledFn] = useState(true);
  const [notifyMode, setNotifyModeFn] = useState<string>(NOTIFY_MODE_INACTIVE);
  const [termsAgreed, setTermsAgreedFn] = useState(false);

  return (
    <AppPage>
      <div className="flex flex-col gap-6">
        <PageHeader
          title={t('layout.nav.development.docsHrsSwitch.title')}
          description="基于 HeroUI Switch 封装的开关组件（HrsSwitch）。isSelected 控制选中状态，isDisabled / description / errorMessage 等常用属性已提供，原生表单属性继续透传。"
        />

        <DocsSection
          title="示例一：受控开关"
          description="value 为绑定值：打开时等于 activeValue（默认 true），关闭时等于 inactiveValue（默认 false）；onChange 回传对应的值。"
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <span className="text-xs text-secondary-text">
                  布尔绑定：当前 {notifyEnabled ? '开启' : '关闭'}
                </span>
                <HrsSwitch
                  name="notify"
                  label="启用通知"
                  description="开启后将接收系统更新提醒"
                  value={notifyEnabled}
                  onChange={setNotifyEnabledFn}
                />
              </div>
              <div className="flex flex-col gap-2 border-t border-border/60 pt-3">
                <span className="text-xs text-secondary-text">
                  自定义开关值：activeValue=&quot;{NOTIFY_MODE_ACTIVE}&quot; / inactiveValue=&quot;{NOTIFY_MODE_INACTIVE}&quot;，当前 value：{notifyMode}
                </span>
                <HrsSwitch
                  name="notifyMode"
                  label="状态模式"
                  description={`打开回传 ${NOTIFY_MODE_ACTIVE}，关闭回传 ${NOTIFY_MODE_INACTIVE}`}
                  value={notifyMode}
                  activeValue={NOTIFY_MODE_ACTIVE}
                  inactiveValue={NOTIFY_MODE_INACTIVE}
                  onChange={setNotifyModeFn}
                />
              </div>
            </div>
            <section aria-label="开关实时值JSON" className="min-w-0 rounded-lg border border-border p-3">
              <h2 className="mb-2 text-sm font-semibold">实时值 JSON</h2>
              <p className="mb-2 text-xs text-foreground-dim">
                切换开关立即更新：notify 为布尔绑定值，notifyMode 为自定义开/关字符串值。
              </p>
              <JsonViewer
                data={{ notify: notifyEnabled, notifyMode }}
                maxHeight="180px"
                size="xs"
              />
            </section>
          </div>
        </DocsSection>

        <DocsSection
          title="示例二：非受控开关"
          description="不传 isSelected 时使用 defaultSelected 作为初始状态；errorMessage 在 isInvalid 时显示，并替代 description。"
        >
          <span className="text-xs text-secondary-text">是否已同意：{termsAgreed ? '是' : '否'}</span>
          <HrsSwitch
            name="terms"
            label="我已阅读并同意《用户协议》"
            defaultSelected={false}
            onChange={(nextOn: boolean) => setTermsAgreedFn(nextOn)}
          />
          <div className="flex flex-col gap-2 border-t border-border/60 pt-3">
            <span className="text-[11px] text-muted">isInvalid + errorMessage（未开启时显示错误提示）</span>
            <HrsSwitch
              aria-label="同意隐私政策"
              label="我已阅读并同意《隐私政策》"
              description="开启后表示已阅读隐私政策"
              isSelected={termsAgreed}
              isInvalid={!termsAgreed}
              errorMessage={termsAgreed ? undefined : '请先开启开关以同意《隐私政策》'}
              onChange={(nextOn: boolean) => setTermsAgreedFn(nextOn)}
            />
          </div>
        </DocsSection>

        <DocsSection
          title="示例三：尺寸（size）"
          description="size 支持 xs / sm / md / lg，默认 md，用于调整滑轨与滑块。标签使用统一的表单标签字号。"
        >
          <div className="flex flex-wrap items-start gap-10">
            {(['xs', 'sm', 'md', 'lg'] as HrsSwitchSize[]).map((size) => (
              <HrsSwitch key={size} size={size} aria-label={`size=${size}`} label={`size=${size}`} defaultSelected />
            ))}
          </div>
        </DocsSection>

        <DocsSection
          title="示例四：禁用与滑块图标"
          description="isDisabled 为 HeroUI 原生禁用属性；thumbIconNode 渲染在滑块内。"
        >
          <div className="flex flex-wrap items-start gap-10">
            <HrsSwitch aria-label="禁用开关" label="禁用开关" isDisabled />
            <HrsSwitch
              aria-label="滑块图标"
              label="滑块图标"
              defaultSelected
              thumbIconNode={<Sun className="size-2.5" />}
            />
          </div>
        </DocsSection>
      </div>
    </AppPage>
  );
};

export default DocsHrsSwitchPage;
