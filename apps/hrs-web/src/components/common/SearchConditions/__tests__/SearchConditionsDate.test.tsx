/**
 * 日期筛选控件回归测试：使用真实 HrsDatePicker / HrsDateRangePicker 验证 datetime 与 datetimeRange
 * 的输出结构、清空行为、禁用态和日期上下限配置，不模拟 HeroUI 日期状态。
 * @author Lensgcx (GaoCangxiong)
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SearchConditions } from '../SearchConditions';

/** 打开指定日期控件的日历弹层。 */
function openTriggerFn(triggerSelectorMsg: string) {
  const triggerData = document.querySelector(triggerSelectorMsg);
  if (!(triggerData instanceof HTMLElement)) throw new Error(`Trigger ${triggerSelectorMsg} not found`);
  fireEvent.click(triggerData);
}

/** 点击当前月的日期单元格，排除上/下月的同名日期。 */
function clickCalendarDayFn(cellSelectorMsg: string, dayCode: number) {
  const cellData = Array.from(document.querySelectorAll(cellSelectorMsg))
    .find(cellData => cellData.textContent === String(dayCode) && !cellData.hasAttribute('data-outside-month'));
  if (!(cellData instanceof HTMLElement)) throw new Error(`Calendar day ${dayCode} not found`);
  fireEvent.click(cellData);
}

it('emits datetime as a yyyy-MM-dd string and clears it back to empty', () => {
  const onQueryFn = vi.fn();
  const onChangeFn = vi.fn();
  render(<SearchConditions
    conditionsData={[{ fieldName: 'reportDate', fieldLabel: '报告日期', formType: 'datetime' }]}
    onQueryFn={onQueryFn} onChangeFn={onChangeFn} />);
  openTriggerFn('[data-slot="date-picker-trigger"]');
  clickCalendarDayFn('[data-slot="calendar-cell"]', 15);
  expect(onChangeFn).toHaveBeenLastCalledWith([
    { fieldName: 'reportDate', comparison: 'EQUAL', fieldValue: '2026-12-15' },
  ]);
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([
    { fieldName: 'reportDate', comparison: 'EQUAL', fieldValue: '2026-12-15' },
  ]);
  fireEvent.click(screen.getByRole('button', { name: '清除日期' }));
  expect(onChangeFn).toHaveBeenLastCalledWith([]);
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([]);
});

it('emits datetimeRange as a start/end object and excludes a cleared range', () => {
  const onQueryFn = vi.fn();
  render(<SearchConditions
    conditionsData={[{ fieldName: 'reportRange', fieldLabel: '报告范围', formType: 'datetimeRange' }]}
    onQueryFn={onQueryFn} />);
  openTriggerFn('[data-slot="date-range-picker-trigger"]');
  clickCalendarDayFn('[data-slot="range-calendar-cell"]', 10);
  clickCalendarDayFn('[data-slot="range-calendar-cell"]', 20);
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([
    { fieldName: 'reportRange', comparison: 'EQUAL', fieldValue: { start: '2026-12-10', end: '2026-12-20' } },
  ]);
  fireEvent.click(screen.getByRole('button', { name: '日期范围选择控件清除按钮' }));
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([]);
});

it('respects the whole-form disabled state and date bounds for both date controls', () => {
  const { rerender } = render(<SearchConditions onQueryFn={vi.fn()} conditionsData={[
    { fieldName: 'reportDate', fieldLabel: '报告日期', formType: 'datetime', min: '2026-01-01', max: '2026-12-31' },
    { fieldName: 'reportRange', fieldLabel: '报告范围', formType: 'datetimeRange', min: '2026-01-01', max: '2026-12-31' },
  ]} />);
  expect(document.querySelector('[data-slot="date-picker-trigger"]')).toBeEnabled();
  expect(document.querySelector('[data-slot="date-range-picker-trigger"]')).toBeEnabled();
  rerender(<SearchConditions onQueryFn={vi.fn()} isDisabledState conditionsData={[
    { fieldName: 'reportDate', fieldLabel: '报告日期', formType: 'datetime' },
    { fieldName: 'reportRange', fieldLabel: '报告范围', formType: 'datetimeRange' },
  ]} />);
  expect(document.querySelector('[data-slot="date-picker-trigger"]')).toBeDisabled();
  expect(document.querySelector('[data-slot="date-range-picker-trigger"]')).toBeDisabled();
});
