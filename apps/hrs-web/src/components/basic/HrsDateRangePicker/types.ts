/**
 * @file types.ts
 * @description 日期范围选择器的公开类型契约：Props、端点绑定类型、范围容器与内部 HeroUI 范围类型；
 * 绑定类型由 valueFormat 泛型推导，底层日期约束仍使用 HeroUI DateValue。
 * @author Lensgcx (GaoCangxiong)
 */
import type { ComponentProps, ReactNode } from 'react';
import type { DateRangePicker } from '@heroui/react';
import type { HrsDatePickerSize } from '../HrsDatePicker/datePickerStyles';

/** 默认 yyyy-MM-dd 字符串；timestamp 为 number，其余绑定格式为 string。 */
export type HrsDateRangeBindingValue<Format extends string | undefined = undefined> = Format extends 'timestamp' ? number : Format extends string ? string extends Format ? string | number : string : string;
/** 始终保留 start/end 结构，只有端点的值类型随绑定格式变化。 */
export interface HrsDateRangePickerValue<Value = string> { start: Value; end: Value }
export type HrsDateRangePickerSize = HrsDatePickerSize;
/** HeroUI 内部范围，与对外的字符串 / 数字绑定分离。 */
export type PickerDateRangeValue = NonNullable<ComponentProps<typeof DateRangePicker>['value']>;

/** value/onChange 使用相同格式；不允许把 HeroUI DateValue 作为公共绑定值。 */
export interface HrsDateRangePickerProps<Format extends string | undefined = undefined>
  extends Omit<ComponentProps<typeof DateRangePicker>, 'children' | 'value' | 'defaultValue' | 'onChange'> {
  /** 输入框格式；未指定时保留 HeroUI 按语言排版的分段输入。 */
  format?: string;
  /** 绑定格式；默认 yyyy-MM-dd，timestamp 返回毫秒数；非受控模式切换时重新回传当前范围。 */
  valueFormat?: Format;
  /** 受控范围，必须与绑定格式匹配；null 表示清空。 */
  value?: HrsDateRangePickerValue<HrsDateRangeBindingValue<NoInfer<Format>>> | null;
  /** 非受控初始范围，后续改变此属性不重置内部状态。 */
  defaultValue?: HrsDateRangePickerValue<HrsDateRangeBindingValue<NoInfer<Format>>> | null;
  /** 完整范围变化或非受控绑定格式切换时回传，清除返回 null。 */
  onChange?: (rangeValueData: HrsDateRangePickerValue<HrsDateRangeBindingValue<NoInfer<Format>>> | null) => void;
  /** 四档尺寸，默认 sm。 */
  size?: HrsDateRangePickerSize;
  /** Tailwind 宽度类，默认 w-80。 */
  width?: string;
  /** 可选上方标题。 */
  label?: ReactNode;
  /** 可选下方说明。 */
  description?: ReactNode;
  /** 默认 true；禁用或只读时不提供清除入口。 */
  clearable?: boolean;
  /** 清除按钮无障碍名称，默认跟随项目语言。 */
  clearLabel?: string;
  /** 范围日历无障碍名称。 */
  calendarLabel?: string;
  /** 弹层开始时间字段标题。 */
  startTimeLabel?: string;
  /** 弹层结束时间字段标题。 */
  endTimeLabel?: string;
}
