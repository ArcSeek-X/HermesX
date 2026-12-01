/**
 * @file HrsDatePickerFormat.test.tsx
 * @description HrsDatePicker 显示格式与绑定格式回归测试：覆盖 format 文本编辑、valueFormat 字符串/时间戳绑定、
 * 时间戳绑定、日历选择回填、表单提交、格式切换及无效文本处理。
 * @author Lensgcx (GaoCangxiong)
 */
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { parseDate } from '@internationalized/date';
import { describe, expect, it, vi } from 'vitest';
import { HrsDatePicker } from '../HrsDatePicker';

/** 打开真实日历弹层，不模拟 HeroUI 组件或日期状态。 */
function openCalendarFn() {
  fireEvent.click(document.querySelector('[data-slot="date-picker-trigger"]') as HTMLElement);
}

/** 定位当前月日期，避免误点上/下月的同名日期。 */
function findDayFn(dayCode: number): HTMLElement {
  const cellData = Array.from(document.querySelectorAll('[data-slot="calendar-cell"]'))
    .find(cellData => cellData.textContent === String(dayCode) && !cellData.hasAttribute('data-outside-month'));
  if (!(cellData instanceof HTMLElement)) throw new Error(`Calendar day ${dayCode} not found`);
  return cellData;
}

describe('HrsDatePicker format and valueFormat', () => {
  it('binds strings by valueFormat and keeps the display pattern independent', () => {
    const onChangeFn = vi.fn();
    render(<HrsDatePicker label="自定义显示" format="dd/MM/yyyy HH:mm:ss" valueFormat="yyyy-MM-dd HH:mm:ss"
      defaultValue="2026-12-07 03:04:05" onChange={onChangeFn} />);
    const inputData = screen.getByRole('textbox', { name: '自定义显示' });
    expect(inputData).toHaveValue('07/12/2026 03:04:05');
    fireEvent.change(inputData, { target: { value: '08/12/2026 06:07:08' } });
    fireEvent.blur(inputData);
    expect(onChangeFn).toHaveBeenLastCalledWith('2026-12-08 06:07:08');
  });

  it('supports numeric timestamps and clears to null', () => {
    const onChangeFn = vi.fn();
    render(<HrsDatePicker label="时间戳" format="yyyy-MM-dd" valueFormat="timestamp"
      defaultValue={new Date(2026, 11, 7).getTime()} onChange={onChangeFn} />);
    const inputData = screen.getByRole('textbox', { name: '时间戳' });
    fireEvent.change(inputData, { target: { value: '2026-12-08' } });
    fireEvent.keyDown(inputData, { key: 'Enter', code: 'Enter' });
    expect(onChangeFn).toHaveBeenLastCalledWith(new Date(2026, 11, 8).getTime());
    fireEvent.click(screen.getByRole('button', { name: '清除日期' }));
    expect(onChangeFn).toHaveBeenLastCalledWith(null);
    expect(inputData).toHaveValue('');
  });

  it('defaults to yyyy-MM-dd string bindings independently of the display format', () => {
    const onChangeFn = vi.fn();
    render(<HrsDatePicker label="默认绑定" format="dd/MM/yyyy" defaultValue="2026-11-02" onChange={onChangeFn} />);
    const inputData = screen.getByRole('textbox', { name: '默认绑定' });
    expect(inputData).toHaveValue('02/11/2026');
    fireEvent.change(inputData, { target: { value: '03/11/2026' } });
    fireEvent.blur(inputData);
    expect(onChangeFn).toHaveBeenLastCalledWith('2026-11-03');
  });

  it('reflects external values and format changes without emitting and rejects invalid text', () => {
    const onChangeFn = vi.fn();
    const { rerender } = render(<HrsDatePicker label="日期" format="yyyy-MM-dd" valueFormat="yyyy-MM-dd"
      value="2026-12-07" onChange={onChangeFn} />);
    const inputData = screen.getByRole('textbox', { name: '日期' });
    fireEvent.change(inputData, { target: { value: '2026-02-31' } });
    fireEvent.blur(inputData);
    expect(onChangeFn).not.toHaveBeenCalled();
    expect(inputData).toHaveAttribute('aria-invalid', 'true');
    rerender(<HrsDatePicker label="日期" format="dd/MM/yyyy" valueFormat="yyyy-MM-dd"
      value="2026-12-08" onChange={onChangeFn} />);
    expect(inputData).toHaveValue('08/12/2026');
    expect(inputData).not.toHaveAttribute('aria-invalid', 'true');
    expect(onChangeFn).not.toHaveBeenCalled();
  });

  it('accepts an initially empty controlled value from the formatted text field', () => {
    const onChangeFn = vi.fn();
    /** 与业务页面相同，接到字符串后立即回写。 */
    function ControlledDateExample() {
      const [dateValueData, setDateFn] = useState<string | null>(null);
      return <HrsDatePicker label="日期" format="yyyy-MM-dd" value={dateValueData}
        onChange={dateNextData => { setDateFn(dateNextData); onChangeFn(dateNextData); }} />;
    }
    render(<ControlledDateExample />);
    const inputData = screen.getByRole('textbox', { name: '日期' });
    fireEvent.change(inputData, { target: { value: '2026-12-07' } });
    fireEvent.blur(inputData);
    expect(onChangeFn).toHaveBeenLastCalledWith('2026-12-07');
    expect(inputData).toHaveValue('2026-12-07');
  });

  it('keeps the formatted input in sync after calendar selection', () => {
    const onChangeFn = vi.fn();
    render(<HrsDatePicker label="日期" format="dd/MM/yyyy" valueFormat="yyyy-MM-dd"
      defaultValue="2026-12-07" onChange={onChangeFn} />);
    openCalendarFn();
    fireEvent.click(findDayFn(8));
    expect(onChangeFn).toHaveBeenLastCalledWith('2026-12-08');
    expect(screen.getByRole('textbox', { name: '日期' })).toHaveValue('08/12/2026');
  });

  it('submits named form values using valueFormat without duplicate HeroUI fields', () => {
    const { container } = render(<form><HrsDatePicker label="日期" format="dd/MM/yyyy" valueFormat="yyyy-MM-dd"
      name="reportDate" defaultValue="2026-12-07" /></form>);
    const formData = new FormData(container.querySelector('form') as HTMLFormElement);
    expect(formData.getAll('reportDate')).toEqual(['2026-12-07']);
  });

  it('re-emits an uncontrolled value when its binding format changes without losing hidden time parts', () => {
    const onChangeFn = vi.fn();
    const { rerender } = render(<HrsDatePicker label="日期" format="yyyy-MM-dd HH:mm:ss" valueFormat="yyyy-MM-dd HH:mm:ss"
      defaultValue="2026-12-07 03:04:05" onChange={onChangeFn} />);
    rerender(<HrsDatePicker label="日期" format="yyyy-MM-dd HH:mm:ss" valueFormat="timestamp"
      defaultValue={new Date(2026, 11, 7, 3, 4, 5).getTime()} onChange={onChangeFn} />);
    expect(onChangeFn).toHaveBeenLastCalledWith(new Date(2026, 11, 7, 3, 4, 5).getTime());
  });

  it('infers time granularity from format and keeps day-only formats free of time controls', () => {
    const { unmount } = render(<HrsDatePicker label="日期时间" format="yyyy-MM-dd HH:mm" valueFormat="yyyy-MM-dd HH:mm" defaultValue="2026-11-02 08:05" />);
    openCalendarFn();
    expect(document.querySelector('[data-slot="time-field"]')).toBeInTheDocument();
    unmount();
    render(<HrsDatePicker label="日期" format="yyyy-MM-dd" defaultValue="2026-11-02" />);
    openCalendarFn();
    expect(document.querySelector('[data-slot="time-field"]')).not.toBeInTheDocument();
  });

  it('parses controlled string values back into the real calendar', () => {
    render(<HrsDatePicker label="日期" value="2026-11-14" placeholderValue={parseDate('2026-11-01')} />);
    openCalendarFn();
    const selectedCells = document.querySelectorAll('[data-slot="calendar-cell"][data-selected="true"]');
    expect(selectedCells).toHaveLength(1);
    expect(selectedCells[0]).toHaveTextContent('14');
  });

  it('preserves required form validation with a custom display format', () => {
    const { container } = render(<form><HrsDatePicker label="日期" format="yyyy-MM-dd" isRequired /></form>);
    expect((container.querySelector('form') as HTMLFormElement).checkValidity()).toBe(false);
  });
});
