/**
 * @file HrsDateRangePicker.tsx
 * @description 日期范围选择器主组件：用 HeroUI DateRangePicker / RangeCalendar / TimeField 组合出完整交互，
 * 内部统一用 HeroUI DateValue 管理起止端点，在组件边界按 valueFormat 转换为 字符串 / 毫秒时间戳对外输出；
 * 负责受控与非受控状态、自定义格式文本输入、表单隐藏字段、清除、年份选择、时间字段及项目主题样式。
 * @author Lensgcx (GaoCangxiong)
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { DateField, DateRangePicker as HeroDateRangePicker, Description, I18nProvider, Label, RangeCalendar, TimeField } from '@heroui/react';
import { X } from 'lucide-react';
import { FormattedInput } from '../HrsDatePicker/FormattedInput';
import { getDatetimeGranularity } from '../HrsDatePicker/utils/datetimeFormat';
import { toPickerDateRange, formatDateRangeValue } from './utils/rangeValue';
import { DEFAULT_VALUE_FORMAT } from '../HrsDatePicker/utils/dateValue';
import type { HrsDateRangePickerProps, HrsDateRangePickerValue, HrsDateRangeBindingValue, PickerDateRangeValue } from './types';
export type { HrsDateRangePickerProps, HrsDateRangePickerValue, HrsDateRangePickerSize } from './types';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { cn } from '@/utils/cn';
import { FORM_HEIGHT_SIZE, FORM_RADIUS_SIZE, FORM_TEXT_SIZE } from '../../config/formSize';
import { DATE_FIELD_SURFACE_CLASSES, DATE_SEGMENT_CLASSES, YEAR_CELL_CLASSES, DATE_TRIGGER_CLASSES } from '../HrsDatePicker/datePickerStyles';

/** 默认文案与分段日期的 locale 同步，调用方仍可覆盖各标题。clear/calendar 的无障碍名称由 prop 默认值提供。 */
const RANGE_LOCALES = {
  zh: { locale: 'zh-CN', field: '日期范围', startTime: '开始时间', endTime: '结束时间', start: '开始', end: '结束' },
  'zh-Hant': { locale: 'zh-TW', field: '日期範圍', startTime: '開始時間', endTime: '結束時間', start: '開始', end: '結束' },
  en: { locale: 'en-US', field: 'Date range', startTime: 'Start time', endTime: 'End time', start: 'start', end: 'end' },
};

/** 保留 HeroUI 连续区间轨道；内部圆形由子内容绘制，避免默认大胶囊覆盖项目样式。 */
const RANGE_CELL_CLASSES = [
  'data-[outside-month=true]:!opacity-100',
  'data-[selected=true]:!bg-primary/10',
  '[&_[data-slot=range-calendar-cell-button]]:!bg-transparent',
  '[&_[data-slot=range-calendar-cell-button]]:!text-inherit',
].join(' ');

/**
 * 日期范围选择器：onChange 输出完整 start/end 或 null，受控状态由调用方回写。
 * 弹层粒度优先使用 granularity，否则由 format 推导，未指定格式时默认为 day。
 */
export function HrsDateRangePicker<Format extends string | undefined = undefined>({
  /** 组件尺寸档位（xs/sm/md/lg），决定高度、内边距与字号，默认 sm。 */
  size = 'sm',
  /** 外层容器宽度的 Tailwind 类，默认 w-80；className 中同名类优先级更高。 */
  width = 'w-80',
  /** 追加到外层容器的类名，在 width 之后合并，可覆盖内置宽度等样式。 */
  className,
  /** 输入框上方的标题节点；字符串会同时作为无障碍名称的优先来源。 */
  label,
  /** 输入框下方的说明文字节点。 */
  description,
  /** 输入显示格式（如 yyyy-MM-dd HH:mm）；未指定时保留 HeroUI 按语言排版的年月日分段输入。 */
  format,
  /** 对外绑定值格式：默认输出 yyyy-MM-dd 字符串，timestamp 输出毫秒数，其余格式输出格式化字符串。 */
  valueFormat,
  /** 是否显示清除按钮，默认 true；禁用或只读时不显示。 */
  clearable = true,
  /** 清除按钮的无障碍名称，默认 '日期范围选择控件清除按钮'。 */
  clearLabel = '日期范围选择控件清除按钮',
  /** 范围日历的无障碍名称，默认 '日期范围选择控件日历'。 */
  calendarLabel = '日期范围选择控件日历',
  /** 弹层内「开始时间」字段的标题；未提供时按当前语言取 RANGE_LOCALES 的 startTime 文案。 */
  startTimeLabel,
  /** 弹层内「结束时间」字段的标题；未提供时按当前语言取 RANGE_LOCALES 的 endTime 文案。 */
  endTimeLabel,
  /** 受控范围值，结构为 { start, end }，端点类型须与 valueFormat 匹配；null 表示清空。 */
  value,
  /** 非受控模式的初始范围值，仅在挂载时读取，后续变化不重置内部状态。 */
  defaultValue,
  /** 范围变化回调：完整范围变化时回传 { start, end }，清除时回传 null。 */
  onChange,
  /** 是否禁用整个选择器，同时隐藏清除入口，并给提交用的两个隐藏 input 加 disabled。 */
  isDisabled,
  /** 是否只读：展示当前范围但禁止编辑，且不提供清除入口。 */
  isReadOnly,
  /** 日历与时间字段的粒度（day/hour/minute/second）；未指定时由 format 的 token 推导，format 也未提供则为 day。 */
  granularity,
  /** 小时制（12 或 24），默认 24；同时作用于日期范围与弹层内两个 TimeField。 */
  hourCycle = 24,
  /** 是否隐藏时区文本，默认 false；为 true 时输入与时间字段不显示时区。 */
  hideTimeZone = false,
  /** 是否强制年月日时分秒补零，默认 false。 */
  shouldForceLeadingZeros = false,
  /** 其余 HeroUI DateRangePicker 原生属性（minValue/maxValue/startName/endName/aria-* 等）透传。 */
  ...props
}: HrsDateRangePickerProps<Format>) {
  const { language } = useUiLanguage();
  /** 当前语言的兜底文案与 I18nProvider locale。 */
  const rangeLocaleData = RANGE_LOCALES[language];
  /** 自定义格式输入框的无障碍名称：优先 label 文本，其次 aria-label，最后本地化默认名。 */
  const rangeInputAriaLabel = typeof label === 'string' ? label : props['aria-label'] ?? rangeLocaleData.field;
  /** 绑定值转换的格式依据，未传时使用默认格式。 */
  const rangeValueFormatMsg = valueFormat ?? DEFAULT_VALUE_FORMAT;
  /** 显示格式决定输入粒度（秒→second、分→minute、时→hour、无时间 token→day）。 */
  const rangeDisplayGranularityCode = getDatetimeGranularity(format);
  /** 提前校验绑定格式合法性（timestamp 仅绑定、A/a 仅显示等），非法配置立即抛错而非等到用户操作。 */
  getDatetimeGranularity(rangeValueFormatMsg, true);
  /** 最终粒度：调用方显式指定优先，否则跟随显示格式。 */
  const rangeGranularityCode = granularity ?? rangeDisplayGranularityCode;
  /** 非受控内部值：始终保存 HeroUI 原生 DateValue 范围，不受绑定格式变化影响。 */
  const [rangeInternalValueData, setRangeInternalValueFn] = useState<PickerDateRangeValue | null>(() => toPickerDateRange(defaultValue, rangeValueFormatMsg));
  /** 受控值：按当前绑定格式把外部字符串/时间戳解析为 HeroUI 范围。 */
  const rangeControlledValueData = useMemo(() => toPickerDateRange(value, rangeValueFormatMsg), [value, rangeValueFormatMsg]);
  const isRangeControlledState = value !== undefined;
  /** 传给 HeroUI 的实际范围值：受控优先。 */
  const rangeDisplayValueData = isRangeControlledState ? rangeControlledValueData : rangeInternalValueData;
  /** 按绑定格式反解出的对外值，用于原生表单隐藏字段提交。 */
  const rangeFormValueData = formatDateRangeValue(rangeDisplayValueData, rangeValueFormatMsg);
  /** 原生表单提交绑定格式文本；时间戳序列化为毫秒数文本。 */
  const serializeFormValueFn = (formValueData: string | number | undefined) => String(formValueData ?? '');
  /** 清除入口仅在可清除、有选中范围且非禁用/只读时出现。 */
  const isRangeClearVisibleState = clearable && !isDisabled && !isReadOnly && rangeDisplayValueData != null;
  const hasRangeLabelState = Boolean(label || props['aria-label'] || props['aria-labelledby']);

  /**
   * 范围变化统一入口：非受控时更新内部 DateValue，受控时只通知调用方。
   * @param rangeNextValueData HeroUI 给出的完整起止范围，清除为 null
   */
  function changeDateRangeFn(rangeNextValueData: PickerDateRangeValue | null) {
    if (!isRangeControlledState) setRangeInternalValueFn(rangeNextValueData);
    onChange?.(formatDateRangeValue(rangeNextValueData, rangeValueFormatMsg) as HrsDateRangePickerValue<HrsDateRangeBindingValue<Format>> | null);
  }

  /** 记录上一次绑定格式：非受控下切换 valueFormat 时，用同一份完整日期按新格式重新通知。 */
  const rangePreviousFormatRefData = useRef(rangeValueFormatMsg);
  useEffect(() => {
    if (rangePreviousFormatRefData.current === rangeValueFormatMsg) return;
    rangePreviousFormatRefData.current = rangeValueFormatMsg;
    if (!isRangeControlledState) {
      onChange?.(formatDateRangeValue(rangeInternalValueData, rangeValueFormatMsg) as HrsDateRangePickerValue<HrsDateRangeBindingValue<Format>> | null);
    }
  }, [rangeValueFormatMsg, isRangeControlledState, rangeInternalValueData, onChange]);

  return (
    <I18nProvider locale={rangeLocaleData.locale}>
      <div className={cn('group max-w-full', width, className)}>
        <HeroDateRangePicker
          {...props}
          className="w-full"
          /* 接管表单提交：HeroUI 默认用 DateValue 提交，这里改由下方自渲染隐藏字段按 valueFormat 序列化。 */
          startName={undefined}
          endName={undefined}
          aria-label={hasRangeLabelState ? props['aria-label'] : rangeLocaleData.field}
          value={rangeDisplayValueData}
          onChange={changeDateRangeFn}
          isDisabled={isDisabled}
          isReadOnly={isReadOnly}
          granularity={rangeGranularityCode}
          hourCycle={hourCycle}
          hideTimeZone={hideTimeZone}
          shouldForceLeadingZeros={shouldForceLeadingZeros}
        >
          {({ state: rangePickerStateData }) => (
            <>
              {props.startName && <input type="hidden" name={props.startName} disabled={isDisabled} value={serializeFormValueFn(rangeFormValueData?.start)} />}
              {props.endName && <input type="hidden" name={props.endName} disabled={isDisabled} value={serializeFormValueFn(rangeFormValueData?.end)} />}
              {label && <Label className="mb-1 block text-xs text-secondary-text">{label}</Label>}
              <DateField.Group className={cn(DATE_FIELD_SURFACE_CLASSES, FORM_HEIGHT_SIZE[size], FORM_RADIUS_SIZE[size])}>
                <DateField.InputContainer className="min-w-0">
                  {/* format 存在时用自定义文本输入；否则用 HeroUI 按语言排版的年月日分段输入。 */}
                  {format ? (
                    <>
                      {/* 保留 HeroUI 日期字段的校验与上下文；格式化文本负责编辑和显示。 */}
                      <div hidden>
                        <DateField.Input slot="start">{rangeSegmentData => <DateField.Segment segment={rangeSegmentData} />}</DateField.Input>
                        <DateField.Input slot="end">{rangeSegmentData => <DateField.Segment segment={rangeSegmentData} />}</DateField.Input>
                      </div>
                      <FormattedInput
                        valueData={rangePickerStateData.value.start}
                        format={format}
                        size={size}
                        aria-label={`${rangeInputAriaLabel} (${rangeLocaleData.start})`}
                        isDisabled={isDisabled} isReadOnly={isReadOnly}
                        onCommitFn={rangeDateData => rangePickerStateData.setDateTime('start', rangeDateData)} />
                      <HeroDateRangePicker.RangeSeparator />
                      <FormattedInput
                        valueData={rangePickerStateData.value.end}
                        format={format}
                        size={size}
                        aria-label={`${rangeInputAriaLabel} (${rangeLocaleData.end})`}
                        isDisabled={isDisabled} isReadOnly={isReadOnly}
                        onCommitFn={rangeDateData => rangePickerStateData.setDateTime('end', rangeDateData)} />
                    </>
                  ) : (
                    <>
                      <DateField.Input slot="start" className={cn('bg-transparent px-2 outline-none', FORM_TEXT_SIZE[size])}>
                        {rangeSegmentData => <DateField.Segment segment={rangeSegmentData} className={DATE_SEGMENT_CLASSES} />}
                      </DateField.Input>
                      <HeroDateRangePicker.RangeSeparator />
                      <DateField.Input slot="end" className={cn('bg-transparent px-2 outline-none', FORM_TEXT_SIZE[size])}>
                        {rangeSegmentData => <DateField.Segment segment={rangeSegmentData} className={DATE_SEGMENT_CLASSES} />}
                      </DateField.Input>
                    </>
                  )}
                </DateField.InputContainer>
                <DateField.Suffix className="!me-1 flex shrink-0 items-center gap-0.5">
                  {isRangeClearVisibleState && (
                    <button type="button" aria-label={clearLabel}
                      onClick={() => changeDateRangeFn(null)}
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-sm text-muted-text opacity-0 transition-all hover:bg-hover hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                      <X aria-hidden="true" className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <HeroDateRangePicker.Trigger className={DATE_TRIGGER_CLASSES}>
                    <HeroDateRangePicker.TriggerIndicator />
                  </HeroDateRangePicker.Trigger>
                </DateField.Suffix>
              </DateField.Group>
              {description && <Description className="mt-1 text-xs text-muted">{description}</Description>}
              <HeroDateRangePicker.Popover className="!rounded-lg">
                {/* HeroUI 的日历自带上下限默认值，须显式传入以保持与输入校验一致。 */}
                <RangeCalendar aria-label={calendarLabel} className="text-foreground-dim"
                  minValue={props.minValue} maxValue={props.maxValue}>
                  <RangeCalendar.Header>
                    <RangeCalendar.YearPickerTrigger>
                      <RangeCalendar.YearPickerTriggerHeading className="text-foreground-dim" />
                      <RangeCalendar.YearPickerTriggerIndicator />
                    </RangeCalendar.YearPickerTrigger>
                    <RangeCalendar.NavButton slot="previous" />
                    <RangeCalendar.NavButton slot="next" />
                  </RangeCalendar.Header>
                  <RangeCalendar.YearPickerGrid>
                    <RangeCalendar.YearPickerGridBody>
                      {({ year: rangeYearCode }) => <RangeCalendar.YearPickerCell year={rangeYearCode} className={YEAR_CELL_CLASSES} />}
                    </RangeCalendar.YearPickerGridBody>
                  </RangeCalendar.YearPickerGrid>
                  <RangeCalendar.Grid>
                    <RangeCalendar.GridHeader>
                      {rangeWeekdayMsg => <RangeCalendar.HeaderCell className="text-foreground-soft">{rangeWeekdayMsg}</RangeCalendar.HeaderCell>}
                    </RangeCalendar.GridHeader>
                    <RangeCalendar.GridBody>
                      {/* Cell 只保留区间轨道，日期数字与小圆由 span 绘制：选中 > 今日 > hover > 普通/非本月。 */}
                      {rangeDateData => (
                        <RangeCalendar.Cell date={rangeDateData} className={RANGE_CELL_CLASSES}>
                          {({ formattedDate, isSelectionStart, isSelectionEnd, isToday, isHovered, isOutsideMonth }) => (
                            <span className={cn('flex size-7 items-center justify-center rounded-full',
                              isOutsideMonth ? 'text-foreground-glow' : 'text-foreground-dim',
                              isHovered && 'bg-hover',
                              isToday && 'bg-primary/15 text-primary',
                              isToday && isHovered && 'bg-primary/25',
                              (isSelectionStart || isSelectionEnd) && 'bg-primary text-primary-foreground')}>
                              {formattedDate}
                            </span>
                          )}
                        </RangeCalendar.Cell>
                      )}
                    </RangeCalendar.GridBody>
                  </RangeCalendar.Grid>
                </RangeCalendar>
                {/* 粒度含时间时，弹层底部展示起止两个 TimeField，与 RangeCalendar 共享同一 state。 */}
                {rangePickerStateData.hasTime && (
                  <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
                    {(['start', 'end'] as const).map(rangePartCode => (
                      <TimeField key={rangePartCode}
                        className="flex items-center justify-between gap-2"
                        value={rangePickerStateData.timeRange?.[rangePartCode] ?? null}
                        granularity={rangePickerStateData.granularity === 'day' ? undefined : rangePickerStateData.granularity}
                        hourCycle={hourCycle}
                        hideTimeZone={hideTimeZone}
                        shouldForceLeadingZeros={shouldForceLeadingZeros}
                        isDisabled={isDisabled}
                        isReadOnly={isReadOnly}
                        onChange={rangeTimeData => rangePickerStateData.setTime(rangePartCode, rangeTimeData)}>
                        <Label className="text-xs text-secondary-text">
                          {rangePartCode === 'start' ? startTimeLabel ?? rangeLocaleData.startTime : endTimeLabel ?? rangeLocaleData.endTime}
                        </Label>
                        <TimeField.Group variant="secondary">
                          <TimeField.Input className={FORM_TEXT_SIZE[size]}>
                            {rangeTimeSegmentData => <TimeField.Segment segment={rangeTimeSegmentData} className={DATE_SEGMENT_CLASSES} />}
                          </TimeField.Input>
                        </TimeField.Group>
                      </TimeField>
                    ))}
                  </div>
                )}
              </HeroDateRangePicker.Popover>
            </>
          )}
        </HeroDateRangePicker>
      </div>
    </I18nProvider>
  );
}
