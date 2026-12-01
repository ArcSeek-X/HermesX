/**
 * @file dateValue.ts
 * @description 单日日期的绑定值边界转换：把外部格式字符串 / 毫秒时间戳与 HeroUI 内部 DateValue 互相转换；
 * 组件内部始终使用 DateValue，valueFormat 只在这层生效；本地时区由 getLocalTimeZone 统一提供。
 * @author Lensgcx (GaoCangxiong)
 */
import { fromDate, getLocalTimeZone, type DateValue } from '@internationalized/date';
import { datetimeFormat, parseDatetimeFormat } from './datetimeFormat';

/** 组件与边界转换统一使用的默认绑定格式。 */
export const DEFAULT_VALUE_FORMAT = 'yyyy-MM-dd';

/**
 * 把 HeroUI DateValue 转成原生 Date。
 * @param dateValueData CalendarDate / CalendarDateTime 按本地时区解释，ZonedDateTime 保留真实时刻
 * @returns 对应本地 Date
 */
export function toNativeDate(dateValueData: DateValue): Date {
  return 'timeZone' in dateValueData ? dateValueData.toDate() : dateValueData.toDate(getLocalTimeZone());
}

/**
 * 按绑定格式把外部值解析为 HeroUI 内部 DateValue。
 * @param dateValueData 外部字符串或毫秒时间戳；null / undefined 表示清空
 * @param valueFormatMsg 绑定格式：默认 yyyy-MM-dd，timestamp 要求 number，其它要求格式字符串
 * @returns HeroUI DateValue；空值返回 null
 * @throws TypeError 值类型与格式不匹配或日期非法
 */
export function toPickerDate(dateValueData: string | number | null | undefined, valueFormatMsg: string = DEFAULT_VALUE_FORMAT): DateValue | null {
  if (dateValueData == null) return null;
  let nativeDateData: Date | null = null;
  if (valueFormatMsg === 'timestamp' && typeof dateValueData === 'number') nativeDateData = new Date(dateValueData);
  else if (valueFormatMsg && valueFormatMsg !== 'timestamp' && typeof dateValueData === 'string') nativeDateData = parseDatetimeFormat(dateValueData, valueFormatMsg);
  if (!nativeDateData || !Number.isFinite(nativeDateData.getTime())) throw new TypeError('HrsDatePicker value must match valueFormat and contain a valid date.');
  return fromDate(nativeDateData, getLocalTimeZone());
}

/**
 * 把 HeroUI 内部 DateValue 按绑定格式转为对外值。
 * @param dateValueData 内部 DateValue，null 表示清空
 * @param valueFormatMsg 绑定格式：默认输出 yyyy-MM-dd 字符串，timestamp 输出毫秒数，其它输出格式化字符串
 * @returns 按格式转换后的字符串 / 数字；空值原样返回 null
 */
export function formatDateValue(dateValueData: DateValue | null, valueFormatMsg: string = DEFAULT_VALUE_FORMAT): string | number | null {
  return dateValueData === null ? null : datetimeFormat(toNativeDate(dateValueData), valueFormatMsg);
}
