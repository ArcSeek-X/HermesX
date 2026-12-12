import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { dictionaryApi } from '@/api/system/dictionary';
import type { DictBatchOptionsDef } from '@/types/systemDictionary';
import DocsDictSelectPage from '../Docs_dictSelect';

vi.mock('@/api/system/dictionary', () => ({
  dictionaryApi: { queryOptionsBatchFn: vi.fn() },
}));

const queryOptionsBatch = vi.mocked(dictionaryApi.queryOptionsBatchFn);

/** 正常字典、停用字典与缺失字典的返回，覆盖页面里三种非就绪态分支。 */
const DICT_RESPONSES: Record<string, DictBatchOptionsDef> = {
  dt_organizational_nature: {
    dictTypeCode: 'dt_organizational_nature',
    dictTypeName: '组织性质',
    state: 'ready',
    options: [{ dictValue: '01', dictLabel: '国有独资企业', dictTag: 'warning', isDefault: false, sort: 1 }],
  },
  dt_legacy_risk_strategy: {
    dictTypeCode: 'dt_legacy_risk_strategy',
    dictTypeName: '历史风控策略',
    state: 'disabled',
    options: [],
  },
  dt_docs_not_exists: {
    dictTypeCode: 'dt_docs_not_exists',
    dictTypeName: null,
    state: 'missing',
    options: [],
  },
};

beforeEach(() => {
  queryOptionsBatch.mockReset();
  queryOptionsBatch.mockImplementation(async codes => codes.map(code => DICT_RESPONSES[code]));
});

it('renders all dict select demos', async () => {
  render(<MemoryRouter><DocsDictSelectPage /></MemoryRouter>);

  expect(screen.getByText('示例一：基础用法（dictCode 驱动候选）')).toBeTruthy();
  expect(screen.getByText('示例二：历史编码回显（已保存值不在候选中）')).toBeTruthy();
  expect(screen.getByText('示例三：停用 / 缺失 / 加载失败')).toBeTruthy();
  expect(screen.getByText('示例四：多选（selectionMode=multiple）')).toBeTruthy();
  expect(screen.getByText('示例五：尺寸与禁用')).toBeTruthy();
  expect(screen.getByText('示例六：作为表单字段')).toBeTruthy();

  // 非就绪态触发器仍可展开，状态文案在弹层内
  const disabledTrigger = screen.getByRole('button', { name: /历史风控策略/ });
  expect(disabledTrigger).toBeEnabled();
  fireEvent.pointerDown(disabledTrigger, { pointerType: 'mouse', button: 0 });
  fireEvent.pointerUp(disabledTrigger, { pointerType: 'mouse', button: 0 });
  fireEvent.click(disabledTrigger);
  expect(await screen.findByText('该字典已停用')).toBeTruthy();
});

it('selects an option and reports dictValue', async () => {
  render(<MemoryRouter><DocsDictSelectPage /></MemoryRouter>);

  // 示例六的 label 唯一，避免与页面上其他「组织性质」下拉冲突
  const trigger = await screen.findByRole('button', { name: /组织性质（必填）/ });
  await waitFor(() => expect(trigger).toBeEnabled());
  fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 });
  fireEvent.pointerUp(trigger, { pointerType: 'mouse', button: 0 });
  fireEvent.click(trigger);
  fireEvent.click(await screen.findByRole('option', { name: '国有独资企业' }));
  expect(await screen.findByText('提交值（dictValue）：01')).toBeTruthy();
});
