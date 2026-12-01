/**
 * @file Docs_datePicker.test.tsx
 * @description HrsDatePicker Demo 回归测试：验证时间粒度切换时示例值与 valueFormat 严格匹配，
 * 右侧 JsonViewer 同步展示绑定输出，避免旧值格式不匹配导致页面渲染抛错。
 * @author Lensgcx (GaoCangxiong)
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import DocsDatePickerPage from '../Docs_datePicker';

it('keeps granularity demo values valid across day/hour/minute/second switches', async () => {
  render(<MemoryRouter><DocsDatePickerPage /></MemoryRouter>);
  const pickerSectionData = screen.getByRole('heading', { name: /时间粒度/ }).closest('section') as HTMLElement;
  const pickerQueriesData = within(pickerSectionData);
  const outputData = screen.getByRole('region', { name: '日期时间输出' });
  expect(outputData.querySelector('pre')).toHaveTextContent('"2026-02-03 08:45:00"');

  for (const [optionLabelMsg, expectedValueMsg] of [
    ['Hour', '2026-02-03 08'],
    ['Minute', '2026-02-03 08:45'],
    ['Day', '2026-02-03'],
    ['Second', '2026-02-03 08:45:00'],
  ]) {
    fireEvent.click(pickerQueriesData.getByRole('button', { name: /Granularity/ }));
    const optionsData = within(await screen.findByRole('listbox'));
    fireEvent.click(optionsData.getByRole('option', { name: optionLabelMsg }));
    await waitFor(() => expect(outputData.querySelector('pre')).toHaveTextContent(`"${expectedValueMsg}"`));
  }
});
