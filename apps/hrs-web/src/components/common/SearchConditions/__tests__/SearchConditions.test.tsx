/** 使用真实Hrs控件验证配置渲染和filterList输出，不模拟表单控件。 */
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SearchConditions } from '../SearchConditions';
import type { SearchConditionDef } from '../types';

const searchConditionsData: SearchConditionDef[] = [
  { fieldName: 'name', fieldLabel: '名称', formType: 'text', maxLength: 100 },
  { fieldName: 'status', fieldLabel: '状态', formType: 'select', option: [
    { value: '', label: '全部状态' }, { value: 1, label: '启用' }, { value: 0, label: '停用' },
  ] },
];

it('renders configured controls and emits numeric zero without labels or empty fields', async () => {
  const onQueryFn = vi.fn();
  const onChangeFn = vi.fn();
  render(<SearchConditions conditionsData={searchConditionsData} onQueryFn={onQueryFn} onChangeFn={onChangeFn} />);
  fireEvent.change(screen.getByRole('textbox', { name: '名称' }), { target: { value: '  组织  ' } });
  expect(onChangeFn).toHaveBeenLastCalledWith([{ fieldName: 'name', comparison: 'LIKE', fieldValue: '组织' }]);
  expect(onQueryFn).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /状态/ }));
  fireEvent.click(await screen.findByRole('option', { name: '停用' }));
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([
    { fieldName: 'name', comparison: 'LIKE', fieldValue: '组织' },
    { fieldName: 'status', comparison: 'EQUAL', fieldValue: 0 },
  ]);
  fireEvent.click(screen.getByRole('button', { name: '重置' }));
  expect(screen.getByRole('textbox', { name: '名称' })).toHaveValue('');
  expect(onChangeFn).toHaveBeenLastCalledWith([]);
  expect(onQueryFn).toHaveBeenLastCalledWith([]);
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([]);
});

it('skips rendering an unchanged field during edits and submits the latest values', () => {
  const readStatusWidthFn = vi.fn(() => 200);
  const conditionsData: SearchConditionDef[] = [
    { fieldName: 'name', fieldLabel: '名称', formType: 'text' },
    { fieldName: 'status', fieldLabel: '状态', formType: 'switch', get width() { return readStatusWidthFn(); } },
  ];
  const onQueryFn = vi.fn();
  const onChangeFn = vi.fn();
  render(<SearchConditions conditionsData={conditionsData} onQueryFn={onQueryFn} onChangeFn={onChangeFn} />);
  expect(readStatusWidthFn).toHaveBeenCalled();
  readStatusWidthFn.mockClear();

  fireEvent.change(screen.getByRole('textbox', { name: '名称' }), { target: { value: '组织' } });
  expect(readStatusWidthFn).not.toHaveBeenCalled();
  expect(onChangeFn).toHaveBeenLastCalledWith([{ fieldName: 'name', comparison: 'LIKE', fieldValue: '组织' }]);

  fireEvent.click(screen.getByRole('switch', { name: '状态' }));
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([
    { fieldName: 'name', comparison: 'LIKE', fieldValue: '组织' },
    { fieldName: 'status', comparison: 'EQUAL', fieldValue: true },
  ]);
});

it('keeps unchanged controls from re-rendering when the parent passes new inline callbacks', () => {
  const readStatusWidthFn = vi.fn(() => 200);
  const conditionsData: SearchConditionDef[] = [
    { fieldName: 'name', fieldLabel: '名称', formType: 'text' },
    { fieldName: 'status', fieldLabel: '状态', formType: 'switch', get width() { return readStatusWidthFn(); } },
  ];
  function TestParent() {
    const [, setTickFn] = useState(0);
    return (
      <>
        <button type="button" onClick={() => setTickFn(tick => tick + 1)}>refresh</button>
        <SearchConditions conditionsData={conditionsData} onQueryFn={vi.fn()} onChangeFn={vi.fn()} />
      </>
    );
  }
  render(<TestParent />);
  expect(readStatusWidthFn).toHaveBeenCalled();
  readStatusWidthFn.mockClear();

  fireEvent.click(screen.getByRole('button', { name: 'refresh' }));
  expect(readStatusWidthFn).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole('textbox', { name: '名称' }), { target: { value: '组织' } });
  expect(readStatusWidthFn).not.toHaveBeenCalled();
});

it('respects whole-form and per-field disabling, and excludes removed configurations', () => {
  const onQueryFn = vi.fn();
  const { rerender } = render(<SearchConditions conditionsData={searchConditionsData} onQueryFn={onQueryFn} />);
  fireEvent.change(screen.getByRole('textbox', { name: '名称' }), { target: { value: '组织' } });
  rerender(<SearchConditions conditionsData={searchConditionsData} onQueryFn={onQueryFn} isDisabledState />);
  expect(screen.getByRole('textbox', { name: '名称' })).toBeDisabled();
  expect(screen.getByRole('button', { name: '查询' })).toBeDisabled();
  fireEvent.submit(screen.getByRole('textbox', { name: '名称' }).closest('form')!);
  expect(onQueryFn).not.toHaveBeenCalled();
  rerender(<SearchConditions conditionsData={[{ ...searchConditionsData[0], disabled: true }]} onQueryFn={onQueryFn} />);
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([]);
  rerender(<SearchConditions conditionsData={[]} onQueryFn={onQueryFn} />);
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([]);
});

it('supports boolean checkboxes and radios, preserving false, numeric zero and reset', async () => {
  const onQueryFn = vi.fn();
  const onChangeFn = vi.fn();
  render(<SearchConditions onQueryFn={onQueryFn} onChangeFn={onChangeFn} conditionsData={[
    { fieldName: 'archived', fieldLabel: '已归档', formType: 'checkbox', },
    { fieldName: 'status', fieldLabel: '状态单选', formType: 'radio', option: [
      { value: 1, label: '正常' }, { value: 0, label: '禁用' }, { value: 2, label: '不可选', isDisabled: true },
    ] },
  ]} />);
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([]);
  fireEvent.click(screen.getByRole('checkbox', { name: '已归档' }));
  expect(onChangeFn).toHaveBeenLastCalledWith([{ fieldName: 'archived', comparison: 'EQUAL', fieldValue: true }]);
  fireEvent.click(screen.getByRole('checkbox', { name: '已归档' }));
  fireEvent.click(screen.getByRole('radio', { name: '禁用' }));
  expect(screen.getByRole('radio', { name: '不可选' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([
    { fieldName: 'archived', comparison: 'EQUAL', fieldValue: false },
    { fieldName: 'status', comparison: 'EQUAL', fieldValue: 0 },
  ]);
  fireEvent.click(screen.getByRole('button', { name: '重置' }));
  expect(screen.getByRole('checkbox', { name: '已归档' })).not.toBeChecked();
  expect(screen.getByRole('radio', { name: '禁用' })).not.toBeChecked();
  expect(onQueryFn).toHaveBeenLastCalledWith([]);
});

it('emits boolean values from switch conditions', () => {
  const onQueryFn = vi.fn();
  const onChangeFn = vi.fn();
  render(<SearchConditions onQueryFn={onQueryFn} onChangeFn={onChangeFn} conditionsData={[
    { fieldName: 'onlyFavorites', fieldLabel: '仅自选', formType: 'switch' },
  ]} />);
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([]);

  fireEvent.click(screen.getByRole('switch', { name: '仅自选' }));
  expect(onChangeFn).toHaveBeenLastCalledWith([{ fieldName: 'onlyFavorites', comparison: 'EQUAL', fieldValue: true }]);
  expect(screen.getByRole('switch', { name: '仅自选' })).toBeChecked();

  fireEvent.click(screen.getByRole('switch', { name: '仅自选' }));
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([{ fieldName: 'onlyFavorites', comparison: 'EQUAL', fieldValue: false }]);
});

it('supports switch labels and custom on/off values with an initial selected state', () => {
  const onQueryFn = vi.fn();
  const onChangeFn = vi.fn();
  render(<SearchConditions onQueryFn={onQueryFn} onChangeFn={onChangeFn} conditionsData={[
    {
      fieldName: 'agreement', fieldLabel: '协议确认', formType: 'switch',
      label: '我已阅读并同意《用户协议》', activeValue: 1, inactiveValue: 0, value: 1,
    },
  ]} />);
  expect(screen.getByText('协议确认')).toBeInTheDocument();
  expect(screen.getByText('我已阅读并同意《用户协议》')).toBeInTheDocument();
  const searchSwitchData = screen.getByRole('switch', { name: '协议确认' });
  expect(searchSwitchData).toBeChecked();
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([]);

  fireEvent.click(searchSwitchData);
  expect(onChangeFn).toHaveBeenLastCalledWith([{ fieldName: 'agreement', comparison: 'EQUAL', fieldValue: 0 }]);
  expect(searchSwitchData).not.toBeChecked();
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([{ fieldName: 'agreement', comparison: 'EQUAL', fieldValue: 0 }]);

  fireEvent.click(searchSwitchData);
  expect(onChangeFn).toHaveBeenLastCalledWith([{ fieldName: 'agreement', comparison: 'EQUAL', fieldValue: 1 }]);
  fireEvent.click(screen.getByRole('button', { name: '重置' }));
  expect(searchSwitchData).toBeChecked();
  expect(onQueryFn).toHaveBeenLastCalledWith([]);
});

it('emits typed IN arrays from checkbox groups and removes empty selections', () => {
  const onQueryFn = vi.fn();
  render(<SearchConditions onQueryFn={onQueryFn} conditionsData={[
    { fieldName: 'types', fieldLabel: '类型', formType: 'checkbox', option: [
      { value: 0, label: '类型零' }, { value: '001', label: '类型编码' }, { value: 2, label: '类型禁用', isDisabled: true },
    ] },
  ]} />);
  fireEvent.click(screen.getByRole('checkbox', { name: '类型编码' }));
  fireEvent.click(screen.getByRole('checkbox', { name: '类型零' }));
  expect(screen.getByRole('checkbox', { name: '类型禁用' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([{ fieldName: 'types', comparison: 'IN', fieldValue: [0, '001'] }]);
  fireEvent.click(screen.getByRole('checkbox', { name: '类型零' }));
  fireEvent.click(screen.getByRole('checkbox', { name: '类型编码' }));
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([]);
});

it('supports multiple select values and disables all added controls together', async () => {
  const onQueryFn = vi.fn();
  const searchFieldsData: SearchConditionDef[] = [
    { fieldName: 'types', fieldLabel: '多选类型', formType: 'select', selectionMode: 'multiple', option: [{ value: 0, label: '零值' }, { value: '001', label: '编码值' }] },
    { fieldName: 'enabled', fieldLabel: '允许', formType: 'checkbox', },
    { fieldName: 'group', fieldLabel: '分组选择', formType: 'checkbox', option: [{ value: 1, label: '一组' }] },
    { fieldName: 'status', fieldLabel: '状态选择', formType: 'radio', option: [{ value: 0, label: '关闭' }] },
  ];
  const { rerender } = render(<SearchConditions conditionsData={searchFieldsData} onQueryFn={onQueryFn} />);
  fireEvent.click(screen.getByRole('button', { name: /多选类型/ }));
  fireEvent.click(await screen.findByRole('option', { name: '零值' }));
  fireEvent.click(screen.getByRole('option', { name: '编码值' }));
  fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape', code: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([{ fieldName: 'types', comparison: 'IN', fieldValue: [0, '001'] }]);
  rerender(<SearchConditions conditionsData={searchFieldsData} onQueryFn={onQueryFn} isDisabledState />);
  expect(screen.getByRole('checkbox', { name: '允许' })).toBeDisabled();
  expect(screen.getByRole('checkbox', { name: '一组' })).toBeDisabled();
  expect(screen.getByRole('radio', { name: '关闭' })).toBeDisabled();
});


it('renders no phantom checkbox when a checkbox group has no options', () => {
  render(<SearchConditions onQueryFn={vi.fn()} conditionsData={[
    { fieldName: 'types', fieldLabel: '类型', formType: 'checkbox', option: [] },
  ]} />);
  expect(screen.getByRole('group', { name: '类型' })).toBeInTheDocument();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
});

it('passes numeric bounds and step to NumberField and clears an empty value', () => {
  const onQueryFn = vi.fn();
  render(<SearchConditions onQueryFn={onQueryFn} conditionsData={[
    { fieldName: 'quantity', fieldLabel: '计数', formType: 'numberField', min: 0, max: 2, step: 2 },
  ]} />);
  const searchInputData = screen.getByRole('textbox', { name: '计数' });
  fireEvent.change(searchInputData, { target: { value: '0' } });
  fireEvent.blur(searchInputData);
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([{ fieldName: 'quantity', comparison: 'EQUAL', fieldValue: 0 }]);
  fireEvent.click(screen.getByRole('button', { name: /Increase/ }));
  expect(searchInputData).toHaveValue('2');
  expect(screen.getByRole('button', { name: /Increase/ })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: /Decrease/ }));
  expect(searchInputData).toHaveValue('0');
  expect(screen.getByRole('button', { name: /Decrease/ })).toBeDisabled();
  fireEvent.change(searchInputData, { target: { value: '' } });
  fireEvent.blur(searchInputData);
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([]);
});

it('uses CountryMarketSelect for scalar and array market queries and respects disabling', async () => {
  const onQueryFn = vi.fn();
  const searchMarketsData = [
    { countryMarketId: 'cn', countryMarketName: '中国', currency: 'CNY', currencyName: '人民币', flagUri: '' },
    { countryMarketId: 'us', countryMarketName: '美国', currency: 'USD', currencyName: '美元', flagUri: '' },
  ];
  const searchFieldsData: SearchConditionDef[] = [
    { fieldName: 'market', fieldLabel: '市场单选', formType: 'countryMarketSelect', option: searchMarketsData, groupBy: 'flattening' },
    { fieldName: 'markets', fieldLabel: '市场多选', formType: 'countryMarketSelect', option: searchMarketsData, selectionMode: 'multiple' },
  ];
  const { rerender } = render(<SearchConditions conditionsData={searchFieldsData} onQueryFn={onQueryFn} />);
  fireEvent.click(screen.getByRole('button', { name: /市场单选/ }));
  fireEvent.click(await screen.findByRole('option', { name: '中国' }));
  fireEvent.click(screen.getByRole('button', { name: /市场多选/ }));
  fireEvent.click(await screen.findByRole('option', { name: '中国' }));
  fireEvent.click(screen.getByRole('option', { name: '美国' }));
  fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape', code: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([
    { fieldName: 'market', comparison: 'EQUAL', fieldValue: 'cn' },
    { fieldName: 'markets', comparison: 'IN', fieldValue: ['cn', 'us'] },
  ]);
  fireEvent.click(screen.getByRole('button', { name: '重置' }));
  expect(onQueryFn).toHaveBeenLastCalledWith([]);
  rerender(<SearchConditions conditionsData={searchFieldsData} onQueryFn={onQueryFn} isDisabledState />);
  expect(screen.getByRole('button', { name: /市场单选/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: /市场多选/ })).toBeDisabled();
});

it('passes checkbox selection bounds from the field configuration', () => {
  render(<SearchConditions onQueryFn={vi.fn()} conditionsData={[
    { fieldName: 'types', fieldLabel: '类型', formType: 'checkbox', min: 1, max: 2, option: [
      { value: 1, label: '一类' }, { value: 2, label: '二类' }, { value: 3, label: '三类' },
    ] },
  ]} />);
  fireEvent.click(screen.getByRole('checkbox', { name: '一类' }));
  expect(screen.getByRole('checkbox', { name: '一类' })).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox', { name: '二类' }));
  expect(screen.getByRole('checkbox', { name: '三类' })).toBeDisabled();
});

it('animates later rows without losing their values or submitting on expand', () => {
  const searchOffsetTopData = vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) {
    return this.dataset.searchField === 'later' ? 44 : 0;
  });
  const searchOffsetHeightData = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(32);
  const searchScrollHeightData = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(76);
  try {
    const onQueryFn = vi.fn();
    render(<SearchConditions onQueryFn={onQueryFn} conditionsData={[
      { fieldName: 'first', fieldLabel: '首行条件', formType: 'text' },
      { fieldName: 'later', fieldLabel: '后续条件', formType: 'text', width: 240 },
    ]} />);
    const searchLaterInputData = screen.getByLabelText('后续条件');
    const searchLaterWrapperData = searchLaterInputData.closest('[data-search-field]')!;
    expect(searchLaterWrapperData).toHaveAttribute('aria-hidden', 'true');
    expect(searchLaterWrapperData).toHaveAttribute('inert');
    expect(searchLaterWrapperData).toHaveStyle({ width: '240px' });
    expect(screen.getByLabelText('首行条件').closest('[data-search-field]')).toHaveStyle({ width: '200px' });
    fireEvent.click(screen.getByRole('button', { name: '更多' }));
    expect(searchLaterWrapperData).not.toHaveAttribute('aria-hidden');
    expect(searchLaterWrapperData).not.toHaveAttribute('inert');
    expect(onQueryFn).not.toHaveBeenCalled();
    fireEvent.change(searchLaterInputData, { target: { value: '隐藏后仍参与查询' } });
    fireEvent.click(screen.getByRole('button', { name: '收起' }));
    expect(screen.getByLabelText('后续条件')).toBe(searchLaterInputData);
    fireEvent.click(screen.getByRole('button', { name: '查询' }));
    expect(onQueryFn).toHaveBeenLastCalledWith([{ fieldName: 'later', comparison: 'LIKE', fieldValue: '隐藏后仍参与查询' }]);
    fireEvent.click(screen.getByRole('button', { name: '重置' }));
    expect(searchLaterInputData).toHaveValue('');
    expect(onQueryFn).toHaveBeenLastCalledWith([]);
  } finally {
    searchOffsetTopData.mockRestore();
    searchOffsetHeightData.mockRestore();
    searchScrollHeightData.mockRestore();
  }
});

it('keeps placeholders empty when omitted instead of using fieldLabel or control defaults', async () => {
  const searchMarketsData = [{ countryMarketId: 'cn', countryMarketName: '中国', currency: 'CNY', currencyName: '人民币', flagUri: '' }];
  render(<SearchConditions onQueryFn={vi.fn()} conditionsData={[
    { fieldName: 'stockCode', fieldLabel: '股票代码', formType: 'text' },
    { fieldName: 'status', fieldLabel: '报告状态', formType: 'select', option: [{ value: '', label: '全部状态' }, { value: 0, label: '待生成' }] },
    { fieldName: 'tags', fieldLabel: '分析维度', formType: 'select', selectionMode: 'multiple', option: [{ value: 'technical', label: '技术面' }] },
    { fieldName: 'market', fieldLabel: '主要市场', formType: 'countryMarketSelect', option: searchMarketsData },
    { fieldName: 'markets', fieldLabel: '关注市场', formType: 'countryMarketSelect', selectionMode: 'multiple', option: searchMarketsData },
  ]} />);
  expect(screen.getByRole('textbox', { name: '股票代码' })).toHaveAttribute('placeholder', '');
  for (const searchFieldLabelMsg of ['报告状态', '分析维度', '主要市场', '关注市场']) {
    expect(screen.getByRole('button', { name: new RegExp(searchFieldLabelMsg) })).toHaveTextContent(/^$/);
  }
  fireEvent.click(screen.getByRole('button', { name: /报告状态/ }));
  fireEvent.click(await screen.findByRole('option', { name: '待生成' }));
  expect(screen.getByRole('button', { name: /报告状态/ })).toHaveTextContent('待生成');
  fireEvent.click(screen.getByRole('button', { name: /主要市场/ }));
  fireEvent.click(await screen.findByRole('option', { name: '中国' }));
  expect(screen.getByRole('button', { name: /主要市场/ })).toHaveTextContent('中国');
  fireEvent.click(screen.getByRole('button', { name: '重置' }));
  expect(screen.getByRole('button', { name: /报告状态/ })).toHaveTextContent(/^$/);
  expect(screen.getByRole('button', { name: /报告状态/ })).not.toHaveTextContent('全部状态');
  expect(screen.getByRole('button', { name: /主要市场/ })).toHaveTextContent(/^$/);
});

it('honors an explicit placeholder for text, select and country controls consistently', () => {
  render(<SearchConditions onQueryFn={vi.fn()} conditionsData={[
    { fieldName: 'name', fieldLabel: '名称', placeholder: '输入股票名称', formType: 'text' },
    { fieldName: 'status', fieldLabel: '状态', placeholder: '选择报告状态', formType: 'select', option: [] },
    { fieldName: 'market', fieldLabel: '市场', placeholder: '选择国家市场', formType: 'countryMarketSelect', option: [] },
  ]} />);
  expect(screen.getByRole('textbox', { name: '名称' })).toHaveAttribute('placeholder', '输入股票名称');
  expect(screen.getByRole('button', { name: /状态/ })).toHaveTextContent('选择报告状态');
  expect(screen.getByRole('button', { name: /市场/ })).toHaveTextContent('选择国家市场');
});

it('renders optional field labels above controls without turning them into placeholders', () => {
  render(<SearchConditions onQueryFn={vi.fn()} conditionsData={[
    { fieldName: 'stockCode', fieldLabel: '股票代码', placeholder: '请输入代码', formType: 'text' },
    { fieldName: 'status', formType: 'select', placeholder: '请选择状态', option: [] },
    { fieldName: 'market', fieldLabel: '', formType: 'countryMarketSelect', option: [] },
    { fieldName: 'archived', fieldLabel: '包含已归档报告', formType: 'checkbox' },
    { fieldName: 'types', fieldLabel: '证券类型', formType: 'checkbox', option: [{ value: 'stock', label: '股票' }] },
    { fieldName: 'source', fieldLabel: '报告来源', formType: 'radio', option: [{ value: 'manual', label: '手动' }] },
  ]} />);
  const searchInputData = screen.getByRole('textbox', { name: '股票代码' });
  const searchTitleData = screen.getByText('股票代码');
  expect(searchTitleData).toHaveAttribute('data-search-field-label');
  expect(searchInputData).toHaveAttribute('aria-labelledby', searchTitleData.id);
  expect(searchInputData).toHaveAttribute('placeholder', '请输入代码');
  expect(screen.getByRole('button', { name: /status/ }).closest('[data-search-field]')?.querySelector('[data-search-field-label]')).toBeNull();
  expect(screen.getByRole('button', { name: /market/ }).closest('[data-search-field]')?.querySelector('[data-search-field-label]')).toBeNull();
  expect(screen.getByRole('button', { name: /market/ })).toHaveTextContent(/^$/);
  for (const searchLabelMsg of ['包含已归档报告', '证券类型', '报告来源']) {
    expect(screen.getAllByText(searchLabelMsg)).toHaveLength(1);
    expect(screen.getByText(searchLabelMsg)).toHaveAttribute('data-search-field-label');
  }
  expect(screen.getByRole('checkbox', { name: '包含已归档报告' })).toBeInTheDocument();
  expect(screen.getByRole('group', { name: '证券类型' })).toBeInTheDocument();
  expect(screen.getByRole('radiogroup', { name: '报告来源' })).toBeInTheDocument();
});

it('renders OrgTreeSelect and emits organization ids for single and multiple modes', async () => {
  const organizationApiModule = await import('@/api/system/organization');
  const organizationNodeFixtureFn = (organizationId: number, name: string) => ({
    organizationId, parentId: 0, name, shortName: null, code: null, email: null, phone: null,
    leader: null, nature: null, type: null, remark: null, sort: 0, status: 1, enterpriseId: null,
    ancestors: '', createBy: 'm', updateBy: 'm', createTime: '', updateTime: '', children: [],
  });
  vi.spyOn(organizationApiModule.organizationApi, 'getParentCandidates')
    .mockResolvedValue([organizationNodeFixtureFn(101, '总部'), organizationNodeFixtureFn(202, '研发中心')] as never);

  const onQueryFn = vi.fn();
  const onChangeFn = vi.fn();
  render(<SearchConditions onQueryFn={onQueryFn} onChangeFn={onChangeFn} conditionsData={[
    { fieldName: 'ownerOrgId', fieldLabel: '负责组织', formType: 'organizationSelectTree' },
    { fieldName: 'ownerOrgIds', fieldLabel: '归属组织', formType: 'organizationSelectTree', selectionMode: 'multiple' },
  ]} />);

  // 单选：选中后弹层自动收起，输出标量主键，comparison 为 EQUAL。
  fireEvent.click(screen.getByRole('button', { name: '负责组织' }));
  fireEvent.click(await screen.findByRole('row', { name: '研发中心' }));
  expect(onChangeFn).toHaveBeenLastCalledWith([{ fieldName: 'ownerOrgId', comparison: 'EQUAL', fieldValue: 202 }]);

  // 多选：勾选后主键数组以 IN 输出，且与单选项互不影响。
  // 模态弹层打开时页面其余部分会被设为 aria-hidden，因此按变化回调断言而不是点查询按钮。
  fireEvent.click(screen.getByRole('button', { name: '归属组织' }));
  fireEvent.click((await screen.findByRole('row', { name: '总部' })).querySelector('input')!);
  expect(onChangeFn).toHaveBeenLastCalledWith([
    { fieldName: 'ownerOrgId', comparison: 'EQUAL', fieldValue: 202 },
    { fieldName: 'ownerOrgIds', comparison: 'IN', fieldValue: [101] },
  ]);
});

it('renders dictionary selects from configured codes and emits dictionary keys for single and multiple modes', async () => {
  const dictionaryApiModule = await import('@/api/system/dictionary');
  vi.spyOn(dictionaryApiModule.dictionaryApi, 'queryOptionsBatchFn').mockImplementation(async dictCodesData => dictCodesData.map(dictTypeCode => ({
    dictTypeCode,
    dictTypeName: '组织性质',
    state: 'ready' as const,
    options: [
      { dictValue: 'state_owned', dictLabel: '国有独资企业', sort: 1, dictTag: 'default' as const, isDefault: false },
      { dictValue: 'private', dictLabel: '民营企业', sort: 2, dictTag: 'default' as const, isDefault: false },
    ],
  })));

  const onQueryFn = vi.fn();
  const onChangeFn = vi.fn();
  render(<SearchConditions onQueryFn={onQueryFn} onChangeFn={onChangeFn} conditionsData={[
    { fieldName: 'nature', fieldLabel: '组织性质', formType: 'dictSelect', dictCode: 'dt_organizational_nature' },
    { fieldName: 'typeCodes', fieldLabel: '组织类型', formType: 'dictSelect', dictCode: 'dt_organization_type', selectionMode: 'multiple' },
  ]} />);

  // 选项来自字典接口，单选输出键值并判等。
  fireEvent.click(await screen.findByRole('button', { name: '组织性质' }));
  fireEvent.click(await screen.findByRole('option', { name: '民营企业' }));
  expect(onChangeFn).toHaveBeenLastCalledWith([{ fieldName: 'nature', comparison: 'EQUAL', fieldValue: 'private' }]);

  // 多选输出键值数组，比较方式为 IN。
  fireEvent.click(screen.getByRole('button', { name: '组织类型' }));
  fireEvent.click(await screen.findByRole('option', { name: '国有独资企业' }));
  expect(onChangeFn).toHaveBeenLastCalledWith([
    { fieldName: 'nature', comparison: 'EQUAL', fieldValue: 'private' },
    { fieldName: 'typeCodes', comparison: 'IN', fieldValue: ['state_owned'] },
  ]);
});
