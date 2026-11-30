/**
 * @file HrsDatePicker.test.tsx
 * @description HrsDatePicker 日期选择器组件测试：覆盖尺寸档位、标签/描述、受控值、清除与禁用态。
 * @author Lensgcx (GaoCangxiong)
 */
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { getLocalTimeZone, parseDate, parseZonedDateTime } from '@internationalized/date';
import { HrsDatePicker } from '../HrsDatePicker';

describe('HrsDatePicker', () => {
  it('renders a date picker with accessible field by default', () => {
    render(<HrsDatePicker data-testid="date-picker" />);
    expect(screen.getByTestId('date-picker')).toBeInTheDocument();
  });

  it.each([
    ['xs', 'h-7', '!text-xs'],
    ['sm', 'h-8', '!text-xs'],
    ['md', 'h-9', '!text-sm'],
    ['lg', 'h-10', '!text-base'],
  ] as const)('applies the %s size classes', (size, heightClass, textClass) => {
    const { container } = render(<HrsDatePicker size={size} aria-label="日期" />);
    const group = container.querySelector('[role="group"]') ?? container.firstElementChild;
    expect(group?.className).toContain(heightClass);
    const dateInput = container.querySelector('[data-slot="date-input-group-input"]');
    expect(dateInput?.className).toContain(textClass);
  });

  it('uses w-50 as the default width and allows overriding via width prop', () => {
    const { container: defaultContainer } = render(<HrsDatePicker aria-label="日期" />);
    expect(defaultContainer.firstElementChild?.className).toContain('w-50');

    const { container: customContainer } = render(<HrsDatePicker aria-label="日期" width="w-72" />);
    expect(customContainer.firstElementChild?.className).toContain('w-72');
    expect(customContainer.firstElementChild?.className).not.toContain('w-50');
  });

  it('renders label and description text', () => {
    render(<HrsDatePicker label="开始日期" description="请选择日期" aria-label="开始日期" />);
    expect(screen.getByText('开始日期')).toBeInTheDocument();
    expect(screen.getByText('请选择日期')).toBeInTheDocument();
  });

  it('shows clear button when a controlled value is provided and calls onChange with null', () => {
    const onChangeFn = vi.fn();
    render(<HrsDatePicker aria-label="日期" value={parseDate('2026-11-30')} onChange={onChangeFn} />);
    const clearButton = screen.getByRole('button', { name: '清除日期' });
    fireEvent.click(clearButton);
    expect(onChangeFn).toHaveBeenCalledWith(null);
  });

  it('hides clear button when no value is selected', () => {
    render(<HrsDatePicker aria-label="日期" onChange={() => undefined} />);
    expect(screen.queryByRole('button', { name: '清除日期' })).not.toBeInTheDocument();
  });

  it('respects isDisabled and hides the clear button', () => {
    render(<HrsDatePicker aria-label="日期" isDisabled value={parseDate('2026-11-30')} onChange={() => undefined} />);
    expect(screen.queryByRole('button', { name: '清除日期' })).not.toBeInTheDocument();
  });

  it('allows customizing clear label', () => {
    render(<HrsDatePicker aria-label="日期" clearLabel="清空" value={parseDate('2026-11-30')} onChange={() => undefined} />);
    expect(screen.getByRole('button', { name: '清空' })).toBeInTheDocument();
  });

  it.each(['hour', 'minute', 'second'] as const)('renders a time field in the popover for %s granularity', (granularity) => {
    render(<HrsDatePicker aria-label="日期" granularity={granularity} />);
    fireEvent.click(document.querySelector('[data-slot="date-picker-trigger"]') as HTMLElement);
    expect(document.querySelector('[data-slot="time-field"]')).toBeInTheDocument();
  });

  it('hides time zone and forces leading zeros when configured', () => {
    render(
      <HrsDatePicker
        aria-label="日期"
        granularity="minute"
        hideTimeZone
        shouldForceLeadingZeros
        defaultValue={parseZonedDateTime(`2026-02-03T08:05:00[${getLocalTimeZone()}]`)}
      />,
    );
    fireEvent.click(document.querySelector('[data-slot="date-picker-trigger"]') as HTMLElement);
    const timeFieldText = document.querySelector('[data-slot="time-field"]')?.textContent ?? '';
    expect(timeFieldText).not.toContain('GMT');
    expect(timeFieldText).toContain('08');
  });

  it('does not render a time field for day granularity', () => {
    render(<HrsDatePicker aria-label="日期" granularity="day" />);
    fireEvent.click(document.querySelector('[data-slot="date-picker-trigger"]') as HTMLElement);
    expect(document.querySelector('[data-slot="time-field"]')).not.toBeInTheDocument();
  });
});
