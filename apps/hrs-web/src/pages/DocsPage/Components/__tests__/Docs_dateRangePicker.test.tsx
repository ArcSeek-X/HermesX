/** Demo 使用真实下拉和日期组件，验证粒度枚举与绑定格式的联动。
 * @author Lensgcx (GaoCangxiong)
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import DocsDateRangePickerPage from '../Docs_dateRangePicker';

it('updates the visible JSON immediately for day/hour/minute/second and retains null after clearing', async () => {
  render(<MemoryRouter><DocsDateRangePickerPage /></MemoryRouter>);
  const rangeSectionData = screen.getByRole('heading', { name: '日期与时间范围' }).closest('section') as HTMLElement;
  const rangeQueriesData = within(rangeSectionData);
  const outputData = screen.getByRole('region', { name: '日期时间范围输出' });
  expect(outputData.querySelector('pre')).toHaveTextContent('2026-02-03');
  for (const [labelMsg, valueMsg] of [
    ['小时', '2026-02-03 00'], ['分钟', '2026-02-03 00:00'],
    ['秒', '2026-02-03 00:00:00'], ['天', '2026-02-03'],
  ]) {
    fireEvent.click(rangeQueriesData.getByRole('button', { name: /粒度/ }));
    const optionsData = within(await screen.findByRole('listbox'));
    fireEvent.click(optionsData.getByRole('option', { name: labelMsg }));
    await waitFor(() => expect(outputData.querySelector('pre')).toHaveTextContent(`"${valueMsg}"`));
  }
  fireEvent.click(rangeQueriesData.getByRole('button', { name: '日期范围选择控件清除按钮' }));
  fireEvent.click(rangeQueriesData.getByRole('button', { name: /粒度/ }));
  fireEvent.click(within(await screen.findByRole('listbox')).getByRole('option', { name: '秒' }));
  await waitFor(() => expect(outputData.querySelector('pre')).toHaveTextContent(/^null$/));
});
