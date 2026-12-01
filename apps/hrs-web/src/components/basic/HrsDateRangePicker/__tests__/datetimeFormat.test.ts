/**
 * @file datetimeFormat.test.ts
 * @description 格式工具回归测试：覆盖格式标记编译、粒度推导、严格解析拒绝非法日期、时区边界及绑定值双向转换。
 * @author Lensgcx (GaoCangxiong)
 */
import { describe, expect, it } from 'vitest';
import { datetimeFormat, getDatetimeGranularity, parseDatetimeFormat } from '../../HrsDatePicker/utils/datetimeFormat';
import { formatDateRangeValue, toPickerDateRange } from '../utils/rangeValue';

const FORMAT_SAMPLE = new Date(2026, 11, 7, 15, 4, 5);

describe('datetimeFormat', () => {
  it('formats every supported token and escaped literals without overlapping replacements', () => {
    expect(datetimeFormat(FORMAT_SAMPLE, 'yyyy M MM d dd H HH h hh m mm s ss A a [MM] [A]'))
      .toBe('2026 12 12 7 07 15 15 3 03 4 04 5 05 PM pm MM A');
    expect(datetimeFormat(new Date(2026, 0, 2, 3, 4, 5), 'yyyy-M-d H:m:s')).toBe('2026-1-2 3:4:5');
    expect(datetimeFormat(FORMAT_SAMPLE)).toBe('2026-12-07 15:04:05');
  });

  it('handles midnight/noon correctly and returns exact millisecond timestamps', () => {
    expect(datetimeFormat(new Date(2026, 11, 7, 0), 'hh:mm A')).toBe('12:00 AM');
    expect(datetimeFormat(new Date(2026, 11, 7, 12), 'h:mm a')).toBe('12:00 pm');
    expect(datetimeFormat(FORMAT_SAMPLE, 'timestamp')).toBe(FORMAT_SAMPLE.getTime());
  });

  it.each(['2026-02-29', '2026-02-31', '2026-13-01', '2026-01-00', '2026-1-01', '2026-12-07 trailing'])('rejects invalid yyyy-MM-dd input %s', dateTextMsg => {
    expect(parseDatetimeFormat(dateTextMsg, 'yyyy-MM-dd')).toBeNull();
  });

  it('parses reordered fields, literals and AM/PM with local calendar semantics', () => {
    const dateData = parseDatetimeFormat('07/12/2026 03:04:05 pm MM', 'dd/MM/yyyy hh:mm:ss a [MM]');
    expect(dateData?.getTime()).toBe(FORMAT_SAMPLE.getTime());
    expect(parseDatetimeFormat('2024-02-29', 'yyyy-MM-dd')?.getDate()).toBe(29);
    expect(parseDatetimeFormat('2026-12-07 24:00:00', 'yyyy-MM-dd HH:mm:ss')).toBeNull();
    expect(parseDatetimeFormat('2026-12-07 13:00 PM', 'yyyy-MM-dd hh:mm A')).toBeNull();
  });

  it('rejects week/display-only tokens in binding and infers display granularity', () => {
    expect(() => getDatetimeGranularity('yyyy-WW')).toThrow('week picker');
    expect(() => getDatetimeGranularity('timestamp')).toThrow('only by valueFormat');
    expect(() => getDatetimeGranularity('yyyy-MM-dd hh:mm A', true)).toThrow('only by the display');
    expect(() => getDatetimeGranularity('hh:mm')).toThrow('h/hh');
    expect(getDatetimeGranularity('timestamp', true)).toBe('day');
    expect(getDatetimeGranularity('yyyy-MM-dd HH:mm:ss')).toBe('second');
  });

  it('defaults to local date strings while preserving milliseconds in timestamp mode', () => {
    const startDateData = new Date('2026-12-09T16:00:00.123Z');
    const endDateData = new Date('2026-12-10T16:00:00.456Z');
    const pickerData = toPickerDateRange({ start: startDateData.getTime(), end: endDateData.getTime() }, 'timestamp');
    expect(formatDateRangeValue(pickerData)).toEqual({
      start: datetimeFormat(startDateData, 'yyyy-MM-dd'),
      end: datetimeFormat(endDateData, 'yyyy-MM-dd'),
    });
    const timestampData = formatDateRangeValue(pickerData, 'timestamp');
    expect(timestampData?.start).toBe(startDateData.getTime());
    expect(formatDateRangeValue(toPickerDateRange(timestampData, 'timestamp'), 'timestamp')).toEqual(timestampData);
  });

  it('round-trips string values by the declared format, rejecting mismatched input types', () => {
    const inputData = { start: '2026-12-07', end: '2026-12-10' };
    expect(formatDateRangeValue(toPickerDateRange(inputData, 'yyyy-MM-dd'), 'yyyy-MM-dd')).toEqual(inputData);
    expect(formatDateRangeValue(toPickerDateRange(inputData))).toEqual(inputData);
    expect(() => toPickerDateRange({ start: '2026/12/07', end: '2026/12/10' })).toThrow('must match valueFormat');
    expect(() => toPickerDateRange({ start: '2026-02-31', end: '2026-03-01' }, 'yyyy-MM-dd')).toThrow('valid dates');
    expect(formatDateRangeValue(null, 'timestamp')).toBeNull();
  });
});
