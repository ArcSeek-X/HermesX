/**
 * AnimCard 组件文档演示页：基础样式、错位入场动画、渐变边框、渐变背景与透明背景。
 */

import React, { useState } from 'react';
import { AnimCard, HrsNumberField } from '@components';
import { AppPage } from '@components/layout/AppPage';
import { cn } from '../../../utils/cn';
import { useUiLanguage } from '../../../contexts/UiLanguageContext';
import { DocsSection } from '../DocsSection';

/** 示例四矩阵的行取值（borderStyle）。 */
const borderStyleOptions = [
  { value: 'default', label: 'default' },
  { value: 'lightBorder', label: 'lightBorder' },
  { value: 'shadow', label: 'shadow' },
  { value: 'gradient', label: 'gradient' },
] as const;

/** 示例四矩阵的列取值（backStyle）。 */
const backStyleOptions = [
  { value: 'default', label: 'default' },
  { value: 'gradientBackground', label: 'gradientBackground' },
  { value: 'transparent', label: 'transparent' },
] as const;

/**
 * 动画卡片组件文档演示页。
 *
 * AnimCard 是统一封装的动画卡片容器：自带 rounded-lg / bg-card 基础样式与
 * 「淡入 + 上移」入场动画；ordinal 控制错位延迟，borderStyle 支持 default 无边框、
 * lightBorder 浅灰边框与 gradient 渐变边框，backStyle=gradientBackground 叠加主题色渐变背景、transparent 移除卡片底色。
 */
export const DocsAnimCardPage: React.FC = () => {
  const { t } = useUiLanguage();
  const [gradBorderAngleState, setGradBorderAngleState] = useState(135);

  return (
    <AppPage>
      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-lg font-semibold text-primary-text">{t('layout.nav.development.docsAnimCard.title')}</h1>
          <p className="text-xs text-muted">
            统一封装的动画卡片容器（AnimCard）。默认无边框，自带 rounded-lg / bg-card 基础样式与「淡入 + 上移」入场动画；
            ordinal 错位延迟逐个加载，borderStyle 支持 default 无边框 / lightBorder 浅灰边框 / gradient 渐变边框，backStyle=gradientBackground 叠加主题色渐变背景、transparent 移除卡片底色。
          </p>
        </header>

        {/* 1. 基础卡片 + 错位入场 */}
        <DocsSection title="示例一：基础卡片 + ordinal 错位入场" description="ordinal 从 0 起算，每张卡片按 ordinal * 0.05s 错位延迟入场，形成逐个淡入上移的效果（刷新页面可重看动画）。">
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <AnimCard key={index} ordinal={index} className="flex min-h-24 flex-col justify-center gap-1 p-5">
                <span className="text-sm font-medium text-primary-text">卡片 {index + 1}</span>
                <span className="text-xs text-muted-text">ordinal={index}，入场延迟 {(index * 0.05).toFixed(2)}s</span>
              </AnimCard>
            ))}
          </div>
        </DocsSection>

        {/* 2. 浅灰边框 */}
        <DocsSection title="示例二：浅灰边框（borderStyle=lightBorder）" description="lightBorder 使用主题 --border 的浅灰描边，适合筛选栏、面板等需要轻量分区的容器；可与 backStyle=gradientBackground 叠加。">
          <div className="grid gap-4 sm:grid-cols-2">
            <AnimCard borderStyle="lightBorder">
              <div className="flex min-h-28 w-full flex-col items-center justify-center gap-1 p-5 text-center">
                <span className="text-sm font-medium text-primary-text">浅灰边框卡片</span>
                <span className="text-xs text-muted-text">borderStyle=lightBorder</span>
              </div>
            </AnimCard>
            <AnimCard borderStyle="lightBorder" backStyle="gradientBackground">
              <div className="flex h-full min-h-28 w-full flex-col items-center justify-center gap-1 p-5 text-center">
                <span className="text-sm font-medium text-primary-text">浅灰边框 + 渐变背景</span>
                <span className="text-xs text-muted-text">borderStyle=lightBorder，backStyle=gradientBackground</span>
              </div>
            </AnimCard>
          </div>
        </DocsSection>

        {/* 2.5 投影阴影 */}
        <DocsSection title="示例二·补充：投影阴影（borderStyle=shadow）" description="shadow 靠主题阴影 --shadow-soft-card 与底色拉开层级，悬停时加深到 --shadow-soft-card-strong；深色主题改用偏白的柔光外晕，模糊发散而非描边框。适合浮在页面之上的信息块。">
          <div className="grid gap-4 sm:grid-cols-2">
            <AnimCard borderStyle="shadow">
              <div className="flex min-h-28 w-full flex-col items-center justify-center gap-1 p-5 text-center">
                <span className="text-sm font-medium text-primary-text">阴影卡片</span>
                <span className="text-xs text-muted-text">borderStyle=shadow</span>
              </div>
            </AnimCard>
            <AnimCard borderStyle="shadow" backStyle="gradientBackground">
              <div className="flex h-full min-h-28 w-full flex-col items-center justify-center gap-1 p-5 text-center">
                <span className="text-sm font-medium text-primary-text">阴影 + 渐变背景</span>
                <span className="text-xs text-muted-text">borderStyle=shadow，backStyle=gradientBackground</span>
              </div>
            </AnimCard>
          </div>
        </DocsSection>

        {/* 3. 渐变边框 */}
        <DocsSection title="示例三：渐变边框（borderStyle=gradient）" description="borderStyle=gradient 由卡片底色 + ::after 的 1px 渐变描边组成，gradBorderAngle 控制渐变方向（默认 135°）。下方输入框可直接调整角度，观察三张卡片同步变化。">
          <div className="flex flex-col gap-4">
            <HrsNumberField
              className="w-56"
              label="gradBorderAngle（度）"
              description="0–360 之间的角度，对应线性的渐变方向"
              value={gradBorderAngleState}
              minValue={0}
              maxValue={360}
              step={15}
              onChange={setGradBorderAngleState}
            />
            <div className="grid gap-4 sm:grid-cols-3">
              <AnimCard borderStyle="gradient" gradBorderAngle={gradBorderAngleState}>
                <div className="flex min-h-24 flex-col items-center justify-center gap-1 p-5 text-center">
                  <span className="text-sm font-medium text-primary-text">{gradBorderAngleState}°</span>
                  <span className="text-xs text-muted-text">受控角度</span>
                </div>
              </AnimCard>
              {/* 固定 135° 作为默认值参照，与左侧受控卡片对比。 */}
              <AnimCard borderStyle="gradient" gradBorderAngle={135}>
                <div className="flex min-h-24 flex-col items-center justify-center gap-1 p-5 text-center">
                  <span className="text-sm font-medium text-primary-text">135°（默认）</span>
                  <span className="text-xs text-muted-text">gradBorderAngle=135</span>
                </div>
              </AnimCard>
              <AnimCard borderStyle="gradient" gradBorderAngle={270}>
                <div className="flex min-h-24 flex-col items-center justify-center gap-1 p-5 text-center">
                  <span className="text-sm font-medium text-primary-text">270°</span>
                  <span className="text-xs text-muted-text">gradBorderAngle=270</span>
                </div>
              </AnimCard>
            </div>
          </div>
        </DocsSection>

        {/* 4. 渐变背景 */}
        <DocsSection title="示例四：渐变背景（backStyle=gradientBackground）" description="backStyle=gradientBackground 叠加左上角淡蓝色径向渐变 + 顶部白色线性高光，颜色随主题色（--primary）换肤。">
          <div className="grid gap-4 sm:grid-cols-2">
            <AnimCard backStyle="gradientBackground">
              <div className="flex min-h-28 w-full flex-col items-center justify-center gap-1 p-5 text-center">
                <span className="text-sm font-medium text-primary-text">渐变背景卡片</span>
                <span className="text-xs text-muted-text">backStyle=gradientBackground</span>
              </div>
            </AnimCard>
            <AnimCard backStyle="gradientBackground" borderStyle="gradient">
              <div className="flex min-h-28 flex-col items-center justify-center gap-1 p-5 text-center">
                <span className="text-sm font-medium text-primary-text">渐变背景 + 渐变边框</span>
                <span className="text-xs text-muted-text">两者可叠加使用</span>
              </div>
            </AnimCard>
          </div>
        </DocsSection>

        {/* 4.5 透明背景 */}
        <DocsSection title="示例四·补充：透明背景（backStyle=transparent）" description="transparent 移除 card-surface 的渐变底色，只保留圆角、relative 定位与入场动画，适合叠在自定义背景上的卡片；可与任意 borderStyle 叠加。">
          <div className="grid gap-4 sm:grid-cols-2">
            <AnimCard backStyle="transparent">
              <div className="flex min-h-28 w-full flex-col items-center justify-center gap-1 p-5 text-center">
                <span className="text-sm font-medium text-primary-text">透明背景卡片</span>
                <span className="text-xs text-muted-text">backStyle=transparent</span>
              </div>
            </AnimCard>
            <AnimCard backStyle="transparent" borderStyle="lightBorder">
              <div className="flex min-h-28 w-full flex-col items-center justify-center gap-1 p-5 text-center">
                <span className="text-sm font-medium text-primary-text">透明背景 + 浅灰边框</span>
                <span className="text-xs text-muted-text">可与 borderStyle 叠加使用</span>
              </div>
            </AnimCard>
          </div>
        </DocsSection>

        {/* 5. 网格组合 */}
        <DocsSection title="示例五：borderStyle × backStyle 组合矩阵" description="纵轴为 borderStyle，横轴为 backStyle，交叉处即两者的组合效果；ordinal 使整组卡片按顺序错位入场。">
          <div className="overflow-x-auto">
            <div className="grid min-w-[680px] grid-cols-[8rem_1fr_1fr_1fr] items-stretch overflow-hidden rounded-lg border border-subtle">
              {/* 左上角用对角线区分两个轴：右上为横轴 backStyle，左下为纵轴 borderStyle */}
              <div className="relative min-h-14 border-r border-b border-subtle">
                <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
                  <line x1="0" y1="0" x2="100%" y2="100%" stroke="hsl(var(--border-subtle-raw) / 0.12)" strokeWidth="1" />
                </svg>
                <span className="absolute right-2 top-1.5 text-xs text-muted-text">backStyle</span>
                <span className="absolute bottom-1.5 left-2 text-xs text-muted-text">borderStyle</span>
              </div>
              {backStyleOptions.map((backOption, columnIndex) => (
                <div
                  key={backOption.value}
                  className={cn(
                    'flex min-h-14 items-center justify-center border-subtle p-2 text-xs font-medium text-primary-text',
                    columnIndex < backStyleOptions.length - 1 ? 'border-r border-b' : 'border-b',
                  )}
                >
                  {backOption.label}
                </div>
              ))}
              {borderStyleOptions.map((borderOption, rowIndex) => (
                <React.Fragment key={borderOption.value}>
                  <div
                    className={cn(
                      'flex items-center justify-center border-r border-subtle p-2 text-center text-xs font-medium text-primary-text',
                      rowIndex < borderStyleOptions.length - 1 && 'border-b',
                    )}
                  >
                    {borderOption.label}
                  </div>
                  {backStyleOptions.map((backOption, columnIndex) => (
                    <div
                      key={backOption.value}
                      className={cn(
                        'border-subtle p-3',
                        columnIndex < backStyleOptions.length - 1 && 'border-r',
                        rowIndex < borderStyleOptions.length - 1 && 'border-b',
                      )}
                    >
                      <AnimCard
                        className="h-full w-full"
                        ordinal={rowIndex * backStyleOptions.length + columnIndex}
                        borderStyle={borderOption.value}
                        backStyle={backOption.value}
                      >
                        <div className="flex h-full w-full min-h-24 flex-col items-center justify-center gap-1 p-4 text-center">
                          <span className="text-xs font-medium text-primary-text">{borderOption.label}</span>
                          <span className="text-xs text-muted-text">+ {backOption.label}</span>
                        </div>
                      </AnimCard>
                    </div>
                  ))}
                </React.Fragment>
              ))}
            </div>
          </div>
        </DocsSection>

      </div>
    </AppPage>
  );
};

export default DocsAnimCardPage;
