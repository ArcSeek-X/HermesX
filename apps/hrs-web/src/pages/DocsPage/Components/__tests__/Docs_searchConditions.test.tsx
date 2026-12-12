/** 股票报告案例覆盖各选择配置变体，并验证真实控件、实时JSON和提交JSON之间的关系。 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import DocsSearchConditionsPage from '../Docs_searchConditions';
import { buildSearchDemoConditions } from '../Docs_searchConditions.data';

const countryOptions = vi.hoisted(() => [
  { countryMarketId: 'CN', countryMarketName: '中国' },
  { countryMarketId: 'US', countryMarketName: '美国' },
  { countryMarketId: 'JP', countryMarketName: '日本' },
  { countryMarketId: 'KR', countryMarketName: '韩国' },
  { countryMarketId: 'DE', countryMarketName: '德国' },
].map(country => ({ ...country, currency: '', currencyName: '', flagUri: `/flags/${country.countryMarketId}.svg` })));

vi.mock('@/hooks/common/useDictCountries', () => ({
  useDictCountries: () => ({ countryOptions, countriesDegraded: false, countriesError: null, isFetchingCountries: false }),
}));

vi.mock('@/hooks/useStockIndex', () => {
  const index = [{
    canonicalCode: '600519.SH',
    displayCode: '600519',
    name: '贵州茅台',
    pinyinFull: 'guizhoumaotai',
    pinyinAbbr: 'gzmt',
    aliases: ['茅台'],
    market: 'CN',
    assetType: 'stock',
    active: true,
    popularity: 100,
  }];
  return { useStockIndex: () => ({ index, loading: false }) };
});

// 组织树控件内部自行请求组织数据，demo 里固定一棵小树，避免访问真实接口。
vi.mock('@/api/system/organization', () => ({
  organizationApi: {
    getParentCandidates: async () => [{
      organizationId: 101, parentId: 0, name: '总部', shortName: null, code: null, email: null, phone: null,
      leader: null, nature: null, type: null, remark: null, sort: 0, status: 1, enterpriseId: null,
      ancestors: '', createBy: 'm', updateBy: 'm', createTime: '', updateTime: '',
      children: [{
        organizationId: 202, parentId: 101, name: '研发中心', shortName: null, code: null, email: null, phone: null,
        leader: null, nature: null, type: null, remark: null, sort: 0, status: 1, enterpriseId: null,
        ancestors: '', createBy: 'm', updateBy: 'm', createTime: '', updateTime: '', children: [],
      }],
    }],
  },
}));

// 端到端覆盖全部控件与三种 JSON 预览，交互步骤较多，显式放宽单测超时。
it('uses business-oriented fields and keeps live filters separate from submitted requests', { timeout: 20000 }, async () => {
  const searchDemoConditionsData = buildSearchDemoConditions(countryOptions);
  expect(searchDemoConditionsData.filter(field => field.formType === 'countryMarketSelect')).toMatchObject([
    { fieldLabel: '主要国家/市场', selectionMode: 'multiple', groupBy: 'A-Z', option: countryOptions },
    { fieldLabel: '关注国家/市场', selectionMode: 'single', groupBy: 'flattening', option: countryOptions.slice(0, 4) },
  ]);
  expect(new Set(searchDemoConditionsData.map(searchFieldData => searchFieldData.formType))).toEqual(new Set([
    'text', 'textarea', 'stockSearch', 'numberField', 'datetime', 'datetimeRange', 'select', 'checkbox', 'radio', 'countryMarketSelect', 'switch', 'organizationSelectTree',
  ]));
  expect(searchDemoConditionsData[0]).toMatchObject({ fieldName: 'keyword', fieldLabel: '关键字', formType: 'text' });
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
  const keywordInput = screen.getByRole('textbox', { name: '关键字' });
  const stockCodeInput = screen.getByRole('combobox', { name: '股票代码' });
  expect(stockCodeInput.compareDocumentPosition(keywordInput) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  const reportRemarkInput = screen.getByRole('textbox', { name: '报告备注' });
  expect(reportRemarkInput).toHaveAttribute('rows', '1');
  expect(reportRemarkInput).toHaveAttribute('maxlength', '30');
  fireEvent.change(reportRemarkInput, { target: { value: '  盈利预期  ' } });
  fireEvent.change(keywordInput, { target: { value: '  年度报告  ' } });
  expect(searchDraftRegionData).toHaveTextContent(/"fieldName":\s*"keyword"/);
  expect(searchDraftRegionData).toHaveTextContent(/"fieldValue":\s*"年度报告"/);
  expect(stockCodeInput.parentElement).toHaveClass('h-8');
  fireEvent.change(stockCodeInput, { target: { value: '  AAPL  ' } });
  fireEvent.click(screen.getByRole('button', { name: /筛选器尺寸/ }));
  const largeSizeOption = screen.getByRole('option', { name: '大尺寸（lg）' });
  expect(largeSizeOption).toHaveClass('!text-xs');
  fireEvent.click(largeSizeOption);
  expect(stockCodeInput.parentElement).toHaveClass('h-10');
  fireEvent.click(screen.getByRole('button', { name: /筛选器尺寸/ }));
  fireEvent.click(screen.getByRole('option', { name: '小尺寸（xs）' }));
  expect(stockCodeInput.parentElement).toHaveClass('h-7');
  expect(stockCodeInput).toHaveValue('  AAPL  ');
  expect(fireEvent.keyDown(stockCodeInput, { key: 'Enter' })).toBe(false);
  expect(searchDraftRegionData).toHaveTextContent(/"comparison":\s*"EQUAL"/);
  expect(searchDraftRegionData).toHaveTextContent(/"fieldValue":\s*"AAPL"/);
  expect(searchSubmittedRegionData).not.toHaveTextContent('AAPL');
  const searchFilterRegionData = screen.getByRole('region', { name: '分析报告筛选器' });
  fireEvent.click(within(searchFilterRegionData).getByRole('button', { name: '查询' }));
  expect(searchSubmittedRegionData).toHaveTextContent(/"fieldValue":\s*"AAPL"/);
  expect(searchSubmittedRegionData).toHaveTextContent(/"fieldName":\s*"reportRemark",\s*"comparison":\s*"LIKE",\s*"fieldValue":\s*"盈利预期"/);

  fireEvent.change(stockCodeInput, { target: { value: '茅台' } });
  fireEvent.click(await screen.findByRole('option', { name: /贵州茅台/ }, { timeout: 5000 }));
  expect(stockCodeInput).toHaveValue('贵州茅台（600519.SH）');
  expect(searchDraftRegionData).toHaveTextContent(/"fieldValue":\s*"600519"/);
  expect(searchSubmittedRegionData).toHaveTextContent(/"fieldValue":\s*"AAPL"/);
  fireEvent.click(within(searchFilterRegionData).getByRole('button', { name: '查询' }));
  expect(searchSubmittedRegionData).toHaveTextContent(/"fieldValue":\s*"600519"/);

  // 「所属企业」已从 demo 配置中移除，不再渲染该控件。
  expect(screen.queryByText('所属企业')).toBeNull();

  fireEvent.click(within(searchFilterRegionData).getByRole('button', { name: '重置' }));
  expect(stockCodeInput).toHaveValue('');
  expect(searchSubmittedRegionData).not.toHaveTextContent('600519');
  expect(searchDraftRegionData).not.toHaveTextContent('600519');

  // 组织树：单选输出标量主键，多选输出主键数组，均以 comparison 自动推导。
  fireEvent.click(within(searchFilterRegionData).getByRole('button', { name: '负责组织' }));
  fireEvent.click(await screen.findByRole('row', { name: '研发中心' }, { timeout: 5000 }));
  expect(searchDraftRegionData).toHaveTextContent(/"fieldName":\s*"ownerOrgId",\s*"comparison":\s*"EQUAL",\s*"fieldValue":\s*202/);

  fireEvent.click(within(searchFilterRegionData).getByRole('button', { name: '归属部门' }));
  fireEvent.click((await screen.findByRole('row', { name: '总部' }, { timeout: 5000 })).querySelector('input')!);
  expect(searchDraftRegionData).toHaveTextContent(/"fieldName":\s*"departmentOrgIds",\s*"comparison":\s*"IN",\s*"fieldValue":\s*\[\s*101\s*\]/);
});
