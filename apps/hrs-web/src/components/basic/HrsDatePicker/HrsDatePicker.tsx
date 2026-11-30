/**
 * HrsDatePicker —— 基于 HeroUI DatePicker 封装的通用日期选择器（基础层）。
 *
 * - size 控制高度 / 字号 / 圆角：xs(h-7) / sm(h-8) / md(h-9) / lg(h-10)，默认 sm。
 * - 原生属性（value / onChange / minValue / maxValue / granularity 等）经 ...props 透传。
 * - label / description 分别渲染 HeroUI Label / Description；无可见标签时要求调用方传 aria-label。
 * - clearable：默认开启，选中日期后显示右侧「×」清除按钮（受控回传 null，非受控清空镜像值）。
 * - 采用 HeroUI v3 组合结构：DatePicker + DateField.Group/Input/Segment + DatePicker.Trigger + Popover + Calendar。
 * - 内部用 I18nProvider 跟随项目语言，年月日段与日历星期/月份随语言切换。
 * @author Lensgcx (GaoCangxiong)
 */
import React, { useState } from 'react';
import {
  Calendar,
  DateField,
  DatePicker as HeroDatePicker,
  Description,
  I18nProvider,
  Label,
  TimeField,
  type DateValue,
} from '@heroui/react';
import { X } from 'lucide-react';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { cn } from '../../../utils/cn';

/** DatePicker 尺寸档位。 */
export type HrsDatePickerSize = 'xs' | 'sm' | 'md' | 'lg';

/** 尺寸对应的整体高度 / 圆角，与 HrsInput 对齐。 */
const SIZE_CLASSES: Record<HrsDatePickerSize, string> = {
  xs: 'h-7 rounded-sm',
  sm: 'h-8 rounded-sm',
  md: 'h-9 rounded-md',
  lg: 'h-10 rounded-md',
};

/**
 * 字号单独作用于 DateField.Input：HeroUI 的 .date-input-group__input 写死 text-base sm:text-sm，
 * 必须用 ! 前缀覆盖，否则 Group 上的字号无法生效、四档看起来一样大。
 */
const SIZE_TEXT_CLASSES: Record<HrsDatePickerSize, string> = {
  xs: '!text-xs',
  sm: '!text-xs',
  md: '!text-sm',
  lg: '!text-base',
};

/**
 * 日历单元格保留 HeroUI 默认尺寸，hover/选中/今日态用伪元素画固定 28px 的小圆，
 * 避免为了缩小圆圈而压缩整格点击区域；非本月日期改为文字淡化而非整格 opacity，
 * 否则 hover 背景会被一起淡掉。链式 data 变体用于保证选中态优先于今日态。
 */
const CALENDAR_CELL_CLASSES = [
  'isolate',
  'data-[outside-month=true]:!opacity-100',
  'data-[outside-month=true]:!text-foreground-glow',
  'before:absolute before:-z-10 before:left-1/2 before:top-1/2 before:-translate-x-1/2 before:-translate-y-1/2',
  "before:size-7 before:rounded-full before:content-[''] before:bg-hover before:opacity-0 before:transition-opacity",
  'data-[hovered=true]:before:opacity-100',
  'data-[today=true]:before:!bg-primary/15 data-[today=true]:before:opacity-100',
  'data-[today=true]:!text-primary',
  'data-[today=true]:data-[hovered=true]:before:!bg-primary/25',
  'hover:!bg-transparent data-[hovered=true]:!bg-transparent data-[today=true]:!bg-transparent data-[selected=true]:!bg-transparent',
  'data-[selected=true]:before:!bg-primary data-[selected=true]:before:opacity-100',
  'data-[selected=true]:!text-primary-foreground',
  'data-[selected=true]:data-[today=true]:before:!bg-primary',
  'data-[selected=true]:data-[today=true]:!text-primary-foreground',
].join(' ');

/** 基于 HeroUI DatePicker 根属性，去掉 children（由封装内部组装）。 */
export interface HrsDatePickerProps
  extends Omit<React.ComponentProps<typeof HeroDatePicker>, 'children'> {
  /** 尺寸档位，默认 'sm'。 */
  size?: HrsDatePickerSize;
  /** 外层宽度类名（Tailwind），默认 'w-50'。 */
  width?: string;
  /** 可见标签文本；传入时渲染在输入框上方。 */
  label?: React.ReactNode;
  /** 辅助描述文本；传入时渲染在输入框下方。 */
  description?: React.ReactNode;
  /** 是否显示清除按钮，默认 true（有值且非只读时显示）。 */
  clearable?: boolean;
  /** 清除按钮无障碍标签，默认 '清除日期'。 */
  clearLabel?: string;
  /** 日历弹层无障碍标签，默认 '选择日期'。 */
  calendarLabel?: string;
  /** 时间字段无障碍标签与可见标题，默认 '时间'。 */
  timeLabel?: string;
  /** 时间字段是否隐藏时区显示，默认 false。 */
  hideTimeZone?: boolean;
  /** 日期/时间段是否强制补零，默认 false。 */
  shouldForceLeadingZeros?: boolean;
}

/** 通用日期选择器：HeroUI v3 DatePicker 组合封装，参数含义见 HrsDatePickerProps。 */
export const HrsDatePicker: React.FC<HrsDatePickerProps> = ({
  className,
  size = 'sm',
  width = 'w-50',
  label,
  description,
  clearable = true,
  clearLabel = '清除日期',
  calendarLabel = '选择日期',
  timeLabel = '时间',
  granularity,
  hourCycle = 24,
  hideTimeZone = false,
  shouldForceLeadingZeros = false,
  value,
  defaultValue,
  onChange,
  isDisabled,
  isReadOnly,
  ...props
}) => {
  const { language } = useUiLanguage();
  // 项目语言 → BCP47 locale，驱动 react-aria 的年月日段与日历文本本地化。
  const dateLocaleCode = language === 'zh' ? 'zh-CN' : language === 'zh-Hant' ? 'zh-TW' : 'en-US';
  const [internalValue, setInternalValue] = useState<DateValue | null>(defaultValue ?? null);
  const isControlled = value !== undefined;
  const displayValue = isControlled ? value : internalValue;
  const needsAriaFallback = !label && !props['aria-label'] && !props['aria-labelledby'];
  const showClear = clearable && !isDisabled && !isReadOnly && displayValue != null;

  const handleChange = (nextValue: DateValue | null) => {
    if (!isControlled) setInternalValue(nextValue);
    onChange?.(nextValue);
  };

  return (
    <I18nProvider locale={dateLocaleCode}>
      <div className={cn('group', width, className)}>
        <HeroDatePicker
          {...props}
          className="w-full"
          value={displayValue}
          onChange={handleChange}
          granularity={granularity}
          hourCycle={hourCycle}
          hideTimeZone={hideTimeZone}
          shouldForceLeadingZeros={shouldForceLeadingZeros}
          isDisabled={isDisabled}
          isReadOnly={isReadOnly}
          {...(needsAriaFallback ? { 'aria-label': 'Date picker' } : {})}
        >
          {({ state }) => (
            <>
              {label ? <Label className="mb-1 block text-xs text-secondary-text">{label}</Label> : null}
              <DateField.Group className={cn('flex items-stretch overflow-hidden border', SIZE_CLASSES[size])}>
                <DateField.Input className={cn('flex-1 bg-transparent px-2 outline-none', SIZE_TEXT_CLASSES[size])}>
                  {(segment) => (
                    <DateField.Segment
                      segment={segment}
                      className="data-[focused=true]:!rounded-sm data-[focused=true]:!bg-primary/10 data-[focused=true]:!text-primary"
                    />
                  )}
                </DateField.Input>
                <DateField.Suffix className="!me-1 flex items-center gap-0.5">
                  {showClear ? (
                    <button
                      type="button"
                      aria-label={clearLabel}
                      onClick={() => handleChange(null)}
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-sm text-muted-text opacity-0 transition-all hover:bg-hover hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
                    >
                      <X aria-hidden className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                  <DatePickerTriggerSlot />
                </DateField.Suffix>
              </DateField.Group>
              {description ? <Description className="mt-1 text-xs text-muted">{description}</Description> : null}
              <HeroDatePicker.Popover className="!rounded-lg">
                <Calendar aria-label={calendarLabel} className="text-foreground-dim">
                  <Calendar.Header>
                    <Calendar.YearPickerTrigger>
                      <Calendar.YearPickerTriggerHeading className="text-foreground-dim" />
                      <Calendar.YearPickerTriggerIndicator />
                    </Calendar.YearPickerTrigger>
                    <Calendar.NavButton slot="previous" />
                    <Calendar.NavButton slot="next" />
                  </Calendar.Header>
                  <Calendar.YearPickerGrid>
                    <Calendar.YearPickerGridBody>
                      {({ year }) => (
                        <Calendar.YearPickerCell
                          year={year}
                          className="!text-xs !text-foreground-soft data-[selected=true]:!bg-primary data-[selected=true]:!text-primary-foreground rounded-md"
                        />
                      )}
                    </Calendar.YearPickerGridBody>
                  </Calendar.YearPickerGrid>
                  <Calendar.Grid>
                    <Calendar.GridHeader>{(day) => <Calendar.HeaderCell className="text-foreground-soft">{day}</Calendar.HeaderCell>}</Calendar.GridHeader>
                    <Calendar.GridBody>
                      {(date) => <Calendar.Cell date={date} className={CALENDAR_CELL_CLASSES} />}
                    </Calendar.GridBody>
                  </Calendar.Grid>
                </Calendar>
                {granularity && granularity !== 'day' ? (
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs text-secondary-text">{timeLabel}</Label>
                    <TimeField
                      aria-label={timeLabel}
                      granularity={granularity}
                      hourCycle={hourCycle}
                      hideTimeZone={hideTimeZone}
                      shouldForceLeadingZeros={shouldForceLeadingZeros}
                      value={state.timeValue}
                      onChange={(time) => {
                        if (time) state.setTimeValue(time);
                      }}
                    >
                      <TimeField.Group variant="secondary">
                        <TimeField.Input>
                          {(segment) => <TimeField.Segment segment={segment} />}
                        </TimeField.Input>
                      </TimeField.Group>
                    </TimeField>
                  </div>
                ) : null}
              </HeroDatePicker.Popover>
            </>
          )}
        </HeroDatePicker>
      </div>
    </I18nProvider>
  );
};

/** 触发按钮：单独抽出以便放在 DateField.Suffix 内。 */
const DatePickerTriggerSlot: React.FC = () => (
  <HeroDatePicker.Trigger className="flex h-6 w-6 items-center justify-center rounded-sm text-secondary-text transition-colors hover:bg-hover hover:text-foreground">
    <HeroDatePicker.TriggerIndicator />
  </HeroDatePicker.Trigger>
);
