/**
 * @file HrsDatePicker.tsx
 * @description 单日日期选择器主组件：用 HeroUI DatePicker / DateField / Calendar / TimeField 组合出完整交互，
 * 内部统一用 HeroUI DateValue 管理选中值，在组件边界按 valueFormat 转换为字符串 / 毫秒时间戳对外输出；
 * 负责受控与非受控状态、自定义格式文本输入、表单隐藏字段、清除、年份选择、时间字段及项目主题样式。
 * @author Lensgcx (GaoCangxiong)
 */
import { useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react';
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
import { FormattedInput } from './FormattedInput';
import { getDatetimeGranularity } from './utils/datetimeFormat';
import { toPickerDate, formatDateValue, DEFAULT_VALUE_FORMAT } from './utils/dateValue';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { cn } from '../../../utils/cn';
import { FORM_HEIGHT_SIZE, FORM_RADIUS_SIZE, FORM_TEXT_SIZE } from '../../config/formSize';
import { DATE_FIELD_SURFACE_CLASSES, DATE_SEGMENT_CLASSES, YEAR_CELL_CLASSES, DATE_TRIGGER_CLASSES, type HrsDatePickerSize } from './datePickerStyles';
export type { HrsDatePickerSize } from './datePickerStyles';

/** 默认文案与分段日期的 locale 同步，调用方仍可覆盖各标题。 */
const DATE_LOCALES = {
  zh: { locale: 'zh-CN', field: '日期' },
  'zh-Hant': { locale: 'zh-TW', field: '日期' },
  en: { locale: 'en-US', field: 'Date' },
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

/** 默认 yyyy-MM-dd 字符串；timestamp 为 number，其余绑定格式为 string。 */
export type HrsDateBindingValue<Format extends string | undefined = undefined> = Format extends 'timestamp' ? number : Format extends string ? string extends Format ? string | number : string : string;

/** value/onChange 使用相同格式；不允许把 HeroUI DateValue 作为公共绑定值。 */
export interface HrsDatePickerProps<Format extends string | undefined = undefined>
  extends Omit<ComponentProps<typeof HeroDatePicker>, 'children' | 'value' | 'defaultValue' | 'onChange' | 'name'> {
  /** 输入框显示格式（如 yyyy-MM-dd HH:mm）；未指定时保留 HeroUI 按语言排版的年月日分段输入。 */
  format?: string;
  /** 对外绑定值格式：默认输出 yyyy-MM-dd 字符串，timestamp 输出毫秒数，其余格式输出格式化字符串。 */
  valueFormat?: Format;
  /** 受控值，类型须与 valueFormat 匹配；null 表示清空。 */
  value?: HrsDateBindingValue<NoInfer<Format>> | null;
  /** 非受控初始值，仅在挂载时读取，后续变化不重置内部状态。 */
  defaultValue?: HrsDateBindingValue<NoInfer<Format>> | null;
  /** 值变化回调：清除回传 null；非受控下切换 valueFormat 时重新回传当前日期。 */
  onChange?: (dateValueData: HrsDateBindingValue<NoInfer<Format>> | null) => void;
  /** 原生表单字段名；由组件自渲染隐藏 input 按 valueFormat 提交。 */
  name?: string;
  /** 尺寸档位，默认 'sm'。 */
  size?: HrsDatePickerSize;
  /** 外层宽度类名（Tailwind），默认 'w-50'。 */
  width?: string;
  /** 可见标签文本；传入时渲染在输入框上方。 */
  label?: ReactNode;
  /** 辅助描述文本；传入时渲染在输入框下方。 */
  description?: ReactNode;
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

/**
 * 通用日期选择器：HeroUI v3 DatePicker 组合封装，参数含义见 HrsDatePickerProps。
 * 弹层粒度优先使用 granularity，否则由 format 推导，未指定格式时默认为 day。
 * @param props - 见 HrsDatePickerProps
 */
export function HrsDatePicker<Format extends string | undefined = undefined>({
  className,
  size = 'sm',
  width = 'w-50',
  label,
  description,
  format,
  valueFormat,
  name,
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
}: HrsDatePickerProps<Format>) {
  const { language } = useUiLanguage();
  /** 当前语言的兜底文案与 I18nProvider locale。 */
  const dateLocaleData = DATE_LOCALES[language];
  /** 绑定值转换的格式依据，未传时使用默认格式。 */
  const dateValueFormatMsg = valueFormat ?? DEFAULT_VALUE_FORMAT;
  /** 显示格式决定输入粒度（秒→second、分→minute、时→hour、无时间 token→day）。 */
  const displayGranularityCode = getDatetimeGranularity(format);
  /** 提前校验绑定格式合法性（timestamp 仅绑定、A/a 仅显示等），非法配置立即抛错而非等到用户操作。 */
  getDatetimeGranularity(dateValueFormatMsg, true);
  /** 最终粒度：调用方显式指定优先，否则跟随显示格式。 */
  const dateGranularityCode = granularity ?? displayGranularityCode;
  /** 非受控内部值：始终保存 HeroUI 原生 DateValue，不受绑定格式变化影响。 */
  const [internalValueData, setInternalValueFn] = useState<DateValue | null>(() => toPickerDate(defaultValue, dateValueFormatMsg));
  /** 受控值：按当前绑定格式把外部字符串/时间戳解析为 HeroUI DateValue。 */
  const controlledValueData = useMemo(() => toPickerDate(value, dateValueFormatMsg), [value, dateValueFormatMsg]);
  const isControlledState = value !== undefined;
  /** 传给 HeroUI 的实际值：受控优先。 */
  const displayValueData = isControlledState ? controlledValueData : internalValueData;
  /** 按绑定格式反解出的对外值，用于原生表单隐藏字段提交。 */
  const formValueData = formatDateValue(displayValueData, dateValueFormatMsg);
  /** 原生表单提交绑定格式文本；时间戳序列化为毫秒数文本。 */
  const serializeFormValueFn = (formValueMsg: string | number | null) => String(formValueMsg ?? '');
  /** 清除入口仅在可清除、有选中值且非禁用/只读时出现。 */
  const showClearState = clearable && !isDisabled && !isReadOnly && displayValueData != null;
  const hasDateLabelState = Boolean(label || props['aria-label'] || props['aria-labelledby']);
  /** 自定义格式输入框的无障碍名称：优先 label 文本，其次 aria-label，最后本地化默认名。 */
  const dateInputAriaLabel = typeof label === 'string' ? label : props['aria-label'] ?? dateLocaleData.field;

  /**
   * 值变化统一入口：非受控时更新内部 DateValue，受控时只通知调用方。
   * @param nextValueData HeroUI 给出的日期值，清除为 null
   */
  function changeDateFn(nextValueData: DateValue | null) {
    if (!isControlledState) setInternalValueFn(nextValueData);
    onChange?.(formatDateValue(nextValueData, dateValueFormatMsg) as HrsDateBindingValue<Format> | null);
  }

  /** 记录上一次绑定格式：非受控下切换 valueFormat 时，用同一份完整日期按新格式重新通知。 */
  const previousFormatRefData = useRef(dateValueFormatMsg);
  useEffect(() => {
    if (previousFormatRefData.current === dateValueFormatMsg) return;
    previousFormatRefData.current = dateValueFormatMsg;
    if (!isControlledState) onChange?.(formatDateValue(internalValueData, dateValueFormatMsg) as HrsDateBindingValue<Format> | null);
  }, [dateValueFormatMsg, isControlledState, internalValueData, onChange]);

  return (
    <I18nProvider locale={dateLocaleData.locale}>
      <div className={cn('group', width, className)}>
        <HeroDatePicker
          {...props}
          className="w-full"
          /* 接管表单提交：HeroUI 默认用 DateValue 提交，这里改由下方自渲染隐藏字段按 valueFormat 序列化。 */
          name={undefined}
          aria-label={hasDateLabelState ? props['aria-label'] : dateLocaleData.field}
          value={displayValueData}
          onChange={changeDateFn}
          granularity={dateGranularityCode}
          hourCycle={hourCycle}
          hideTimeZone={hideTimeZone}
          shouldForceLeadingZeros={shouldForceLeadingZeros}
          isDisabled={isDisabled}
          isReadOnly={isReadOnly}
        >
          {({ state }) => (
            <>
              {name && <input type="hidden" name={name} disabled={isDisabled} value={serializeFormValueFn(formValueData)} />}
              {label ? <Label className="mb-1 block text-xs text-secondary-text">{label}</Label> : null}
              <DateField.Group className={cn(DATE_FIELD_SURFACE_CLASSES, FORM_HEIGHT_SIZE[size], FORM_RADIUS_SIZE[size])}>
                {format ? (
                  <>
                    {/* 保留 HeroUI 日期字段的校验与上下文；格式化文本负责编辑和显示。 */}
                    <div hidden>
                      <DateField.Input>{(segment) => <DateField.Segment segment={segment} />}</DateField.Input>
                    </div>
                    <FormattedInput
                      valueData={state.value}
                      format={format}
                      size={size}
                      aria-label={dateInputAriaLabel}
                      isDisabled={isDisabled} isReadOnly={isReadOnly}
                      onCommitFn={dateValueData => state.setValue(dateValueData)} />
                  </>
                ) : (
                  <DateField.Input className={cn('flex-1 bg-transparent px-2 outline-none', FORM_TEXT_SIZE[size])}>
                    {(segment) => <DateField.Segment segment={segment} className={DATE_SEGMENT_CLASSES} />}
                  </DateField.Input>
                )}
                <DateField.Suffix className="!me-1 flex items-center gap-0.5">
                  {showClearState ? (
                    <button
                      type="button"
                      aria-label={clearLabel}
                      onClick={() => changeDateFn(null)}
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
                          className={YEAR_CELL_CLASSES}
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
                {/* 粒度含时间时，弹层底部展示 TimeField，与 Calendar 共享同一 state。 */}
                {dateGranularityCode !== 'day' ? (
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs text-secondary-text">{timeLabel}</Label>
                    <TimeField
                      aria-label={timeLabel}
                      granularity={dateGranularityCode}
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
}

/** 触发按钮：单独抽出以便放在 DateField.Suffix 内。 */
const DatePickerTriggerSlot = () => (
  <HeroDatePicker.Trigger className={DATE_TRIGGER_CLASSES}>
    <HeroDatePicker.TriggerIndicator />
  </HeroDatePicker.Trigger>
);
