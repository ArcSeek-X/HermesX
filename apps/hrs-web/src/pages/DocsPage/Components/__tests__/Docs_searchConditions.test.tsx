/** 股票报告案例覆盖各选择配置变体，并验证真实控件、实时JSON和提交JSON之间的关系。 */
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import DocsSearchConditionsPage from '../Docs_searchConditions';
import { searchDemoConditionsData } from '../Docs_searchConditions.data';

it('uses business-oriented fields and keeps live filters separate from submitted requests', () => {
  expect(new Set(searchDemoConditionsData.map(searchFieldData => searchFieldData.formType))).toEqual(new Set([
    'text', 'numberField', 'datetime', 'datetimeRange', 'select', 'checkbox', 'radio', 'countryMarketSelect',
  ]));
  expect(searchDemoConditionsData.some(searchFieldData => searchFieldData.fieldName === 'count')).toBe(false);
  for (const searchFieldData of searchDemoConditionsData) {
    if (['text', 'number', 'numberField', 'datetime', 'datetimeRange', 'select', 'countryMarketSelect'].includes(searchFieldData.formType)) expect(searchFieldData.placeholder).toBeTruthy();
  }
  render(<MemoryRouter><DocsSearchConditionsPage /></MemoryRouter>);
  const searchConfigRegionData = screen.getByRole('region', { name: '输入配置JSON' });
  expect(searchConfigRegionData).toHaveTextContent('formType');
  expect(searchConfigRegionData).toHaveTextContent('fieldLabel');
  expect(searchConfigRegionData).not.toHaveTextContent('controlType');
  const searchDraftRegionData = screen.getByRole('region', { name: '实时筛选JSON' });
  const searchSubmittedRegionData = screen.getByRole('region', { name: '提交请求JSON' });
  fireEvent.change(screen.getByRole('textbox', { name: '股票代码' }), { target: { value: '  AAPL  ' } });
  expect(searchDraftRegionData).toHaveTextContent(/"fieldValue":\s*"AAPL"/);
  expect(searchSubmittedRegionData).not.toHaveTextContent('AAPL');
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(searchSubmittedRegionData).toHaveTextContent(/"fieldValue":\s*"AAPL"/);
  expect(screen.getByRole('textbox', { name: '所属企业' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: '重置' }));
  expect(searchSubmittedRegionData).not.toHaveTextContent('AAPL');
  expect(searchDraftRegionData).not.toHaveTextContent('AAPL');
});
