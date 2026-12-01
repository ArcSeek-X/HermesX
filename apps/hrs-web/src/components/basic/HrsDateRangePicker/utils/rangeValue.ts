/**
 * @file rangeValue.ts
 * @description 日期范围的绑定值边界转换：把外部格式字符串 / 毫秒时间戳与 HeroUI 内部 DateValue 范围互相转换，
 * 组件内部始终用 DateValue，valueFormat 只在这层生效；单值转换与格式工具复用 HrsDatePicker/utils 下的共享实现。
 * @author Lensgcx (GaoCangxiong)
 */
import { fromDate, getLocalTimeZone, type DateValue } from '@internationalized/date';
import type { HrsDateRangePickerValue, PickerDateRangeValue } from '../types';
import { datetimeFormat, parseDatetimeFormat } from '../../HrsDatePicker/utils/datetimeFormat';
import { DEFAULT_VALUE_FORMAT, toNativeDate } from '../../HrsDatePicker/utils/dateValue';

/**
 * 按绑定格式把外部范围解析为 HeroUI 内部范围。
 * @param rangeValueData 外部 { start, end }，端点类型须与 valueFormat 匹配；null/undefined 表示清空
 * @param valueFormatMsg 绑定格式：默认 yyyy-MM-dd，timestamp 要求 number，其它要求格式字符串
 * @returns HeroUI DateValue 范围；空值返回 null
 * @throws TypeError 端点类型与格式不匹配或日期非法
 */
export function toPickerDateRange(rangeValueData: HrsDateRangePickerValue<string | number> | null | undefined, valueFormatMsg: string = DEFAULT_VALUE_FORMAT): PickerDateRangeValue | null {
  if (rangeValueData == null) return null;
  function parseEndpointFn(endpointData: string | number): DateValue {
    let endpointDateData: Date | null = null;
    if (valueFormatMsg === 'timestamp' && typeof endpointData === 'number') endpointDateData = new Date(endpointData);
    else if (valueFormatMsg && valueFormatMsg !== 'timestamp' && typeof endpointData === 'string') endpointDateData = parseDatetimeFormat(endpointData, valueFormatMsg);
    if (!endpointDateData || !Number.isFinite(endpointDateData.getTime())) throw new TypeError('HrsDateRangePicker value must match valueFormat and contain valid dates.');
    return fromDate(endpointDateData, getLocalTimeZone());
  }
  return { start: parseEndpointFn(rangeValueData.start), end: parseEndpointFn(rangeValueData.end) };
}

/**
 * 把 HeroUI 内部范围按绑定格式转为对外值。
 * @param rangeValueData 内部 DateValue 范围，null 表示清空
 * @param valueFormatMsg 绑定格式：默认输出 yyyy-MM-dd 字符串，timestamp 输出毫秒数，其它输出格式化字符串
 * @returns 按格式转换后的 { start, end }；空值原样返回 null
 */
export function formatDateRangeValue(rangeValueData: PickerDateRangeValue | null, valueFormatMsg: string = DEFAULT_VALUE_FORMAT): HrsDateRangePickerValue<string | number> | null {
  if (rangeValueData === null) return null;
  function formatEndpointFn(endpointData: DateValue) {
    return datetimeFormat(toNativeDate(endpointData), valueFormatMsg);
  }
  return { start: formatEndpointFn(rangeValueData.start), end: formatEndpointFn(rangeValueData.end) };
}
