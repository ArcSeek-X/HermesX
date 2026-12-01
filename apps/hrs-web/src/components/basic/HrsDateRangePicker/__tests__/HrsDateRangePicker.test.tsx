/**
 * @file HrsDateRangePicker.test.tsx
 * @description 日期范围选择器集成测试：用真实 HeroUI 控件验证范围提交、清除、上下限、年份视图、时间字段及表单提交行为。
 * @author Lensgcx (GaoCangxiong)
 */
import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { parseDate } from '@internationalized/date';
import { describe, expect, it, vi } from 'vitest';
import { HrsDateRangePicker, type HrsDateRangePickerValue } from '../HrsDateRangePicker';

const INITIAL_RANGE = { start: '2026-11-02', end: '2026-11-06' };

/** 打开真实日历弹层，不模拟 HeroUI 组件或范围状态。 */
function openRangeCalendarFn() {
  fireEvent.click(document.querySelector('[data-slot="date-range-picker-trigger"]') as HTMLElement);
}

/** 定位当前月日期，避免误点上/下月的同名日期。 */
function findRangeDayFn(rangeDayCode: number): HTMLElement {
  const rangeCellData = Array.from(document.querySelectorAll('[data-slot="range-calendar-cell"]'))
    .find(rangeCellData => rangeCellData.textContent === String(rangeDayCode) && !rangeCellData.hasAttribute('data-outside-month'));
  if (!(rangeCellData instanceof HTMLElement)) throw new Error(`Calendar day ${rangeDayCode} not found`);
  return rangeCellData;
}

describe('HrsDateRangePicker', () => {
  it('commits a complete range only after selecting both dates and clears a controlled range', async () => {
    const onRangeChangeFn = vi.fn();
    /** 模拟页面回写受控值，验证用户真实选择后的回显。 */
    function ControlledRangeExample() {
      const [rangeValueData, setRangeValueFn] = useState<HrsDateRangePickerValue | null>(null);
      return <HrsDateRangePicker label="报告日期" placeholderValue={parseDate('2026-11-01')}
        value={rangeValueData} onChange={rangeNextData => { setRangeValueFn(rangeNextData); onRangeChangeFn(rangeNextData); }} />;
    }
    render(<ControlledRangeExample />);
    openRangeCalendarFn();
    fireEvent.click(findRangeDayFn(10));
    expect(onRangeChangeFn).not.toHaveBeenCalled();
    fireEvent.click(findRangeDayFn(14));
    await waitFor(() => expect(onRangeChangeFn).toHaveBeenCalledTimes(1));
    const rangeValueData = onRangeChangeFn.mock.calls[0][0] as HrsDateRangePickerValue;
    expect(rangeValueData.start).toBe('2026-11-10');
    expect(rangeValueData.end).toBe('2026-11-14');
    expect(screen.getByRole('button', { name: '日期范围选择控件清除按钮' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '日期范围选择控件清除按钮' }));
    expect(onRangeChangeFn).toHaveBeenLastCalledWith(null);
    expect(screen.queryByRole('button', { name: '日期范围选择控件清除按钮' })).not.toBeInTheDocument();
  });

  it('clears uncontrolled default values and named form inputs', () => {
    const onRangeChangeFn = vi.fn();
    const { container } = render(<HrsDateRangePicker label="研究周期" description="用于研究报告筛选"
      defaultValue={INITIAL_RANGE} onChange={onRangeChangeFn} startName="rangeStart" endName="rangeEnd" />);
    expect(screen.getByText('用于研究报告筛选')).toBeInTheDocument();
    expect(container.querySelector('input[name="rangeStart"]')).toHaveValue(INITIAL_RANGE.start);
    expect(container.querySelector('input[name="rangeEnd"]')).toHaveValue(INITIAL_RANGE.end);
    fireEvent.click(screen.getByRole('button', { name: '日期范围选择控件清除按钮' }));
    expect(onRangeChangeFn).toHaveBeenCalledWith(null);
    expect(container.querySelector('input[name="rangeStart"]')).toHaveValue('');
    expect(container.querySelector('input[name="rangeEnd"]')).toHaveValue('');
  });

  it.each([{ isDisabled: true }, { isReadOnly: true }, { clearable: false }])('hides clearing when configured with %o', rangeModeData => {
    render(<HrsDateRangePicker aria-label="研究周期" defaultValue={INITIAL_RANGE} {...rangeModeData} />);
    expect(screen.queryByRole('button', { name: '日期范围选择控件清除按钮' })).not.toBeInTheDocument();
    if ('isDisabled' in rangeModeData) expect(document.querySelector('[data-slot="date-range-picker-trigger"]')).toBeDisabled();
  });

  it('applies date bounds and unavailable days to the real calendar', () => {
    const onRangeChangeFn = vi.fn();
    render(<HrsDateRangePicker aria-label="限期研究" placeholderValue={parseDate('2026-11-10')}
      minValue={parseDate('2026-11-10')} maxValue={parseDate('2026-11-20')}
      onChange={onRangeChangeFn} isDateUnavailable={rangeDateData => rangeDateData.day === 15} />);
    openRangeCalendarFn();
    expect(findRangeDayFn(9)).toHaveAttribute('data-disabled', 'true');
    expect(findRangeDayFn(21)).toHaveAttribute('data-disabled', 'true');
    expect(findRangeDayFn(15)).toHaveAttribute('data-unavailable', 'true');
    fireEvent.click(findRangeDayFn(9));
    fireEvent.click(findRangeDayFn(21));
    expect(onRangeChangeFn).not.toHaveBeenCalled();
    fireEvent.click(findRangeDayFn(10));
    fireEvent.click(findRangeDayFn(14));
    const rangeValueData = onRangeChangeFn.mock.calls[0][0] as HrsDateRangePickerValue;
    expect(rangeValueData.start).toBe('2026-11-10');
    expect(rangeValueData.end).toBe('2026-11-14');
  });

  it('preserves both range endpoints across months and opens the year picker', () => {
    render(<HrsDateRangePicker aria-label="跨月范围" defaultValue={{ start: '2026-10-30', end: '2026-11-03' }} />);
    openRangeCalendarFn();
    expect(findRangeDayFn(30)).toHaveAttribute('data-selection-start', 'true');
    fireEvent.click(document.querySelector('[data-slot="range-calendar-nav-button"][slot="next"]') as HTMLElement);
    expect(findRangeDayFn(3)).toHaveAttribute('data-selection-end', 'true');
    const rangeYearTriggerData = document.querySelector('[data-slot="calendar-year-picker-trigger"]') as HTMLElement;
    fireEvent.click(rangeYearTriggerData);
    expect(rangeYearTriggerData).toHaveAttribute('aria-expanded', 'true');
    expect(document.querySelector('[data-slot="calendar-year-picker-year-cell"][data-selected="true"]')).toBeInTheDocument();
  });

  it('edits start time independently while retaining the end date and time', async () => {
    const onRangeChangeFn = vi.fn();
    render(<HrsDateRangePicker label="任务时间" granularity="minute" valueFormat="yyyy-MM-dd HH:mm:ss" onChange={onRangeChangeFn}
      defaultValue={{ start: '2026-11-02 09:30:00', end: '2026-11-06 15:00:00' }} />);
    openRangeCalendarFn();
    const rangeTimeFieldsData = document.querySelectorAll('[data-slot="time-field"]');
    expect(rangeTimeFieldsData).toHaveLength(2);
    const rangeHourSegmentData = rangeTimeFieldsData[0].querySelector('[data-type="hour"]') as HTMLElement;
    fireEvent.focus(rangeHourSegmentData);
    fireEvent.keyDown(rangeHourSegmentData, { key: 'ArrowUp', code: 'ArrowUp' });
    await waitFor(() => expect(onRangeChangeFn).toHaveBeenCalled());
    const rangeValueData = onRangeChangeFn.mock.calls.at(-1)?.[0] as HrsDateRangePickerValue;
    expect(rangeValueData.start).toBe('2026-11-02 10:30:00');
    expect(rangeValueData.end).toBe('2026-11-06 15:00:00');
  });

  it('uses explicit minute granularity for time controls and defaults to day', () => {
    const { unmount } = render(<HrsDateRangePicker label="推断时间" granularity="minute" valueFormat="yyyy-MM-dd HH:mm:ss" defaultValue={{
      start: '2026-11-02 09:30:00', end: '2026-11-06 15:00:00',
    }} />);
    openRangeCalendarFn();
    expect(document.querySelectorAll('[data-slot="time-field"]')).toHaveLength(2);
    unmount();
    render(<HrsDateRangePicker label="仅日期" defaultValue={INITIAL_RANGE} />);
    openRangeCalendarFn();
    expect(document.querySelectorAll('[data-slot="time-field"]')).toHaveLength(0);
  });
});

it('binds strings by valueFormat and keeps the display pattern independent', () => {
  const onRangeChangeFn = vi.fn();
  render(<HrsDateRangePicker label="自定义显示" format="dd/MM/yyyy HH:mm:ss" valueFormat="yyyy-MM-dd HH:mm:ss"
    defaultValue={{ start: '2026-12-07 03:04:05', end: '2026-12-10 12:00:00' }} onChange={onRangeChangeFn} />);
  const startInputData = screen.getByRole('textbox', { name: /开始/ });
  expect(startInputData).toHaveValue('07/12/2026 03:04:05');
  fireEvent.change(startInputData, { target: { value: '08/12/2026 06:07:08' } });
  fireEvent.blur(startInputData);
  expect(onRangeChangeFn).toHaveBeenLastCalledWith({ start: '2026-12-08 06:07:08', end: '2026-12-10 12:00:00' });
});

it('supports numeric timestamps and clears to null', () => {
  const onRangeChangeFn = vi.fn();
  render(<HrsDateRangePicker format="yyyy-MM-dd" valueFormat="timestamp"
    defaultValue={{ start: new Date(2026, 11, 7).getTime(), end: new Date(2026, 11, 10).getTime() }} onChange={onRangeChangeFn} />);
  const startInputData = screen.getByRole('textbox', { name: /开始/ });
  fireEvent.change(startInputData, { target: { value: '2026-12-08' } });
  fireEvent.keyDown(startInputData, { key: 'Enter', code: 'Enter' });
  expect(onRangeChangeFn).toHaveBeenLastCalledWith({ start: new Date(2026, 11, 8).getTime(), end: new Date(2026, 11, 10).getTime() });
  fireEvent.click(screen.getByRole('button', { name: '日期范围选择控件清除按钮' }));
  expect(onRangeChangeFn).toHaveBeenLastCalledWith(null);
  expect(startInputData).toHaveValue('');
});

it('reflects external values and format changes without emitting and rejects invalid text', () => {
  const onRangeChangeFn = vi.fn();
  const rangeValueData = { start: '2026-12-07', end: '2026-12-10' };
  const { rerender } = render(<HrsDateRangePicker format="yyyy-MM-dd" valueFormat="yyyy-MM-dd" value={rangeValueData} onChange={onRangeChangeFn} />);
  const startInputData = screen.getByRole('textbox', { name: /开始/ });
  fireEvent.change(startInputData, { target: { value: '2026-02-31' } });
  fireEvent.blur(startInputData);
  expect(onRangeChangeFn).not.toHaveBeenCalled();
  expect(startInputData).toHaveAttribute('aria-invalid', 'true');
  rerender(<HrsDateRangePicker format="dd/MM/yyyy" valueFormat="yyyy-MM-dd"
    value={{ start: '2026-12-08', end: '2026-12-11' }} onChange={onRangeChangeFn} />);
  expect(startInputData).toHaveValue('08/12/2026');
  expect(startInputData).not.toHaveAttribute('aria-invalid', 'true');
  expect(startInputData).toBeValid();
  expect(onRangeChangeFn).not.toHaveBeenCalled();
});

it('defaults to yyyy-MM-dd string endpoints independently of the display format', () => {
  const onRangeChangeFn = vi.fn();
  render(<HrsDateRangePicker format="dd/MM/yyyy" defaultValue={INITIAL_RANGE} onChange={onRangeChangeFn} />);
  const startInputData = screen.getByRole('textbox', { name: /开始/ });
  expect(startInputData).toHaveValue('02/11/2026');
  fireEvent.change(startInputData, { target: { value: '03/11/2026' } });
  fireEvent.blur(startInputData);
  const rangeValueData = onRangeChangeFn.mock.calls.at(-1)?.[0];
  expect(rangeValueData).toEqual({ start: '2026-11-03', end: '2026-11-06' });
});

it('accepts an initially empty controlled range from both formatted text fields', () => {
  const onRangeChangeFn = vi.fn();
  /** 与业务页面相同，接到字符串范围后立即回写。 */
  function EmptyStringRangeExample() {
    const [rangeValueData, setRangeValueFn] = useState<HrsDateRangePickerValue<string> | null>(null);
    return <HrsDateRangePicker format="yyyy-MM-dd" valueFormat="yyyy-MM-dd" value={rangeValueData}
      onChange={rangeNextData => { setRangeValueFn(rangeNextData); onRangeChangeFn(rangeNextData); }} />;
  }
  render(<EmptyStringRangeExample />);
  const startInputData = screen.getByRole('textbox', { name: /开始/ });
  const endInputData = screen.getByRole('textbox', { name: /结束/ });
  fireEvent.change(startInputData, { target: { value: '2026-12-07' } });
  fireEvent.blur(startInputData);
  expect(onRangeChangeFn).not.toHaveBeenCalled();
  fireEvent.change(endInputData, { target: { value: '2026-12-10' } });
  fireEvent.blur(endInputData);
  expect(onRangeChangeFn).toHaveBeenLastCalledWith({ start: '2026-12-07', end: '2026-12-10' });
  expect(startInputData).toHaveValue('2026-12-07');
  expect(endInputData).toHaveValue('2026-12-10');
});

it('keeps formatted inputs and string bindings in sync after calendar selection', () => {
  const onRangeChangeFn = vi.fn();
  render(<HrsDateRangePicker format="dd/MM/yyyy" valueFormat="yyyy-MM-dd"
    defaultValue={{ start: '2026-12-07', end: '2026-12-10' }} onChange={onRangeChangeFn} />);
  openRangeCalendarFn();
  fireEvent.click(findRangeDayFn(8));
  fireEvent.click(findRangeDayFn(9));
  expect(onRangeChangeFn).toHaveBeenLastCalledWith({ start: '2026-12-08', end: '2026-12-09' });
  expect(screen.getByRole('textbox', { name: /开始/ })).toHaveValue('08/12/2026');
  expect(screen.getByRole('textbox', { name: /结束/ })).toHaveValue('09/12/2026');
});

it('submits named form values using valueFormat without duplicate HeroUI fields', () => {
  const { container } = render(<form><HrsDateRangePicker format="dd/MM/yyyy" valueFormat="yyyy-MM-dd"
    startName="reportStart" endName="reportEnd" defaultValue={{ start: '2026-12-07', end: '2026-12-10' }} /></form>);
  const formData = new FormData(container.querySelector('form') as HTMLFormElement);
  expect(formData.getAll('reportStart')).toEqual(['2026-12-07']);
  expect(formData.getAll('reportEnd')).toEqual(['2026-12-10']);
});

it('does not resurrect invalid drafts when the same controlled date is selected again', () => {
  const { rerender } = render(<HrsDateRangePicker format="yyyy-MM-dd" valueFormat="yyyy-MM-dd" value={{ start: '2026-12-07', end: '2026-12-10' }} />);
  const startInputData = screen.getByRole('textbox', { name: /开始/ });
  fireEvent.change(startInputData, { target: { value: '2026-02-31' } });
  fireEvent.blur(startInputData);
  rerender(<HrsDateRangePicker format="yyyy-MM-dd" valueFormat="yyyy-MM-dd" value={{ start: '2026-12-08', end: '2026-12-10' }} />);
  rerender(<HrsDateRangePicker format="yyyy-MM-dd" valueFormat="yyyy-MM-dd" value={{ start: '2026-12-07', end: '2026-12-10' }} />);
  expect(startInputData).toHaveValue('2026-12-07');
  expect(startInputData).toBeValid();
});

it('preserves required form validation with a custom display format', () => {
  const { container } = render(<form><HrsDateRangePicker format="yyyy-MM-dd" isRequired /></form>);
  expect((container.querySelector('form') as HTMLFormElement).checkValidity()).toBe(false);
});

it('re-emits an uncontrolled range when its binding format changes without losing hidden time parts', () => {
  const onRangeChangeFn = vi.fn();
  const initialData = { start: '2026-02-03 08:45:12', end: '2026-02-10 18:30:23' };
  const { rerender } = render(<HrsDateRangePicker valueFormat="yyyy-MM-dd HH:mm:ss" granularity="second" defaultValue={initialData} onChange={onRangeChangeFn} />);
  expect(onRangeChangeFn).not.toHaveBeenCalled();
  rerender(<HrsDateRangePicker granularity="day" onChange={onRangeChangeFn} />);
  expect(onRangeChangeFn).toHaveBeenLastCalledWith({ start: '2026-02-03', end: '2026-02-10' });
  rerender(<HrsDateRangePicker valueFormat="yyyy-MM-dd HH" granularity="hour" onChange={onRangeChangeFn} />);
  expect(onRangeChangeFn).toHaveBeenLastCalledWith({ start: '2026-02-03 08', end: '2026-02-10 18' });
  rerender(<HrsDateRangePicker valueFormat="yyyy-MM-dd HH:mm" granularity="minute" onChange={onRangeChangeFn} />);
  expect(onRangeChangeFn).toHaveBeenLastCalledWith({ start: '2026-02-03 08:45', end: '2026-02-10 18:30' });
  rerender(<HrsDateRangePicker valueFormat="yyyy-MM-dd HH:mm:ss" granularity="second" onChange={onRangeChangeFn} />);
  expect(onRangeChangeFn).toHaveBeenLastCalledWith(initialData);
  expect(onRangeChangeFn).toHaveBeenCalledTimes(4);
  fireEvent.click(screen.getByRole('button', { name: '日期范围选择控件清除按钮' }));
  rerender(<HrsDateRangePicker granularity="day" onChange={onRangeChangeFn} />);
  expect(onRangeChangeFn).toHaveBeenLastCalledWith(null);
});

it('does not echo controlled values when the parent updates the binding format and value together', () => {
  const onRangeChangeFn = vi.fn();
  const { rerender } = render(<HrsDateRangePicker valueFormat="yyyy-MM-dd"
    value={{ start: '2026-02-03', end: '2026-02-10' }} onChange={onRangeChangeFn} />);
  rerender(<HrsDateRangePicker valueFormat="yyyy-MM-dd HH:mm:ss"
    value={{ start: '2026-02-03 08:45:12', end: '2026-02-10 18:30:23' }} onChange={onRangeChangeFn} />);
  expect(onRangeChangeFn).not.toHaveBeenCalled();
});
