import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { HrsSwitch } from '../HrsSwitch';

it('renders label, description and controlled value', () => {
  const onChange = vi.fn();
  const { rerender } = render(
    <HrsSwitch label="启用通知" description="开启后接收更新" isSelected={false} onChange={onChange} />,
  );

  expect(screen.getByText('启用通知')).toBeTruthy();
  expect(screen.getByText('开启后接收更新')).toBeTruthy();
  expect(screen.getByRole('switch')).not.toBeChecked();

  fireEvent.click(screen.getByRole('switch'));
  expect(onChange).toHaveBeenCalledWith(true);

  rerender(<HrsSwitch label="启用通知" isSelected onChange={onChange} />);
  expect(screen.getByRole('switch')).toBeChecked();
  expect(screen.queryByText('开启后接收更新')).toBeNull();
});

it('supports uncontrolled default value and disabled state', () => {
  const onChange = vi.fn();
  const { rerender } = render(<HrsSwitch aria-label="开关" defaultSelected onChange={onChange} />);
  expect(screen.getByRole('switch')).toBeChecked();

  fireEvent.click(screen.getByRole('switch'));
  expect(onChange).toHaveBeenCalledWith(false);
  expect(screen.getByRole('switch')).not.toBeChecked();

  rerender(<HrsSwitch aria-label="开关" isDisabled />);
  expect(screen.getByRole('switch')).toBeDisabled();
  expect(screen.getByRole('switch')).not.toBeChecked();
});

it('maps value through activeValue and inactiveValue', () => {
  const onChange = vi.fn();
  const { rerender } = render(
    <HrsSwitch aria-label="状态开关" value="off" activeValue="on" inactiveValue="off" onChange={onChange} />,
  );
  expect(screen.getByRole('switch')).not.toBeChecked();

  fireEvent.click(screen.getByRole('switch'));
  expect(onChange).toHaveBeenLastCalledWith('on');

  rerender(<HrsSwitch aria-label="状态开关" value="on" activeValue="on" inactiveValue="off" onChange={onChange} />);
  expect(screen.getByRole('switch')).toBeChecked();

  fireEvent.click(screen.getByRole('switch'));
  expect(onChange).toHaveBeenLastCalledWith('off');
});

it('renders error message in place of description', () => {
  render(<HrsSwitch aria-label="开关" description="说明" errorMessage="错误提示" isInvalid />);
  const error = screen.getByText('错误提示');
  const switchContent = screen.getByRole('switch').closest('[data-slot="switch-content"]');
  expect(switchContent?.nextElementSibling).toBe(error);
  expect(screen.queryByText('说明')).toBeNull();
});
