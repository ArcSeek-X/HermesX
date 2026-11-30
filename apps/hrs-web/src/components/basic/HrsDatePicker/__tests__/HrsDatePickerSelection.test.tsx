/**
 * @file HrsDatePickerSelection.test.tsx
 * @description HrsDatePicker 日历弹层回归测试：验证选中日期回显、选中样式与年份选择器交互。
 * @author Lensgcx (GaoCangxiong)
 */
import { render, fireEvent } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { parseDate } from '@internationalized/date';
import { HrsDatePicker } from '../HrsDatePicker';

describe('HrsDatePicker selection highlight', () => {
  it('marks the controlled date as selected in the calendar popover', () => {
    render(<HrsDatePicker aria-label="日期" value={parseDate('2026-11-14')} onChange={() => undefined} />);
    fireEvent.click(document.querySelector('[data-slot="date-picker-trigger"]') as HTMLElement);

    const selectedCells = document.querySelectorAll('[data-slot="calendar-cell"][data-selected="true"]');
    expect(selectedCells).toHaveLength(1);
    const cell = selectedCells[0];
    expect(cell.className).toContain('data-[selected=true]:before:!bg-primary');
    expect(cell.className).toContain('data-[today=true]:before:!bg-primary/15');
    expect(cell.className).toContain('data-[selected=true]:data-[today=true]:before:!bg-primary');
    expect(cell.className).toContain('before:size-7');
    expect(cell.className).toContain('before:rounded-full');
  });

  it('opens the year picker from the calendar heading', () => {
    render(<HrsDatePicker aria-label="日期" value={parseDate('2026-11-14')} onChange={() => undefined} />);
    fireEvent.click(document.querySelector('[data-slot="date-picker-trigger"]') as HTMLElement);

    const yearTrigger = document.querySelector('[data-slot="calendar-year-picker-trigger"]') as HTMLElement;
    expect(yearTrigger).toBeTruthy();
    expect(yearTrigger.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(yearTrigger);

    expect(yearTrigger.getAttribute('aria-expanded')).toBe('true');
    const selectedYears = document.querySelectorAll('[data-slot="calendar-year-picker-year-cell"][data-selected="true"]');
    expect(selectedYears).toHaveLength(1);
    expect(selectedYears[0].className).toContain('data-[selected=true]:!bg-primary');
    expect(selectedYears[0].className).toContain('!text-xs');
    expect(selectedYears[0].className).toContain('!text-foreground-soft');
  });
});
