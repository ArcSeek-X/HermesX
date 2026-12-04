import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import DocsHrsSwitchPage from '../Docs_hrsSwitch';

it('renders switch demos and keeps controlled state in sync', () => {
  render(<MemoryRouter><DocsHrsSwitchPage /></MemoryRouter>);

  expect(screen.getByText('示例一：受控开关')).toBeTruthy();
  expect(screen.getByText('示例二：非受控开关')).toBeTruthy();
  expect(screen.getByText('示例三：尺寸（size）')).toBeTruthy();
  expect(screen.getByText('示例四：禁用与滑块图标')).toBeTruthy();

  expect(screen.getByRole('switch', { name: /启用通知/ })).toBeChecked();
  fireEvent.click(screen.getByRole('switch', { name: /启用通知/ }));
  expect(screen.getByRole('switch', { name: /启用通知/ })).not.toBeChecked();

  expect(screen.getByRole('switch', { name: /禁用开关/ })).toBeDisabled();
  expect(screen.getByRole('switch', { name: /用户协议/ })).toBeTruthy();
  expect(screen.getByRole('switch', { name: /同意隐私政策/ })).toBeTruthy();
});
