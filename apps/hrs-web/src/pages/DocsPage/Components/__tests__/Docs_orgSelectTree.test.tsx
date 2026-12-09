/**
 * @file Docs_orgSelectTree.test.tsx
 * @description 文档页冒烟测试：单选/多选/父子关联示例、JsonViewer 输出、组织接口调用与弹层展开。组织接口以 mock 提供固定树。
 */

import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { organizationApi } from '@/api/system/organization';
import type { OrganizationTreeItemDef } from '@/types/systemOrganization';
import DocsOrgSelectTreePage from '../Docs_orgSelectTree';

/**
 * 构造完整组织节点，只固定主键、名称与层级，其余字段取后端默认值。
 * @param organizationId - 组织主键
 * @param name - 组织名称
 * @param children - 子组织
 * @returns 可直接作为接口返回值的组织节点
 */
function organizationNodeFixture(
  organizationId: number,
  name: string,
  children: OrganizationTreeItemDef[] = [],
): OrganizationTreeItemDef {
  return {
    organizationId,
    parentId: 0,
    name,
    shortName: null,
    code: null,
    email: null,
    phone: null,
    leader: null,
    nature: null,
    type: null,
    remark: null,
    sort: 0,
    status: 1,
    enterpriseId: null,
    ancestors: '',
    createBy: 'manager',
    updateBy: 'manager',
    createTime: '2026-12-09 00:00:00',
    updateTime: '2026-12-09 00:00:00',
    children,
  };
}

const organizationTreeFixture = () => [
  organizationNodeFixture(1, '总部', [
    organizationNodeFixture(2, '研发中心'),
    organizationNodeFixture(3, '市场部'),
  ]),
  organizationNodeFixture(4, '分公司'),
];

/** JsonViewer 把 JSON 拆成高亮片段，断言时读取整块文本。 */
function querySectionJsonTextFn(sectionTitle: string): string {
  const sectionData = screen.getByText(sectionTitle).closest('section');
  return sectionData?.textContent ?? '';
}

afterEach(() => {
  vi.restoreAllMocks();
});

it('renders single and multiple demos with JSON output', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  render(<MemoryRouter><DocsOrgSelectTreePage /></MemoryRouter>);

  expect(screen.getByText("示例一：单选（selectionMode='single'）")).toBeTruthy();
  expect(screen.getByText('示例二：多选（默认与初始值）')).toBeTruthy();
  expect(screen.getByRole('button', { name: '负责组织（多选）' })).toBeTruthy();
  expect(screen.getByRole('button', { name: '负责组织（初始已选三个）' })).toBeTruthy();
  const parentChildTitleData = screen.getByText('示例三：父子关联');
  const sizeTitleData = screen.getByText('示例四：尺寸对比');
  expect(parentChildTitleData.compareDocumentPosition(sizeTitleData) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByText('示例五：禁用态')).toBeTruthy();
  expect(screen.getByText('示例六：表单字段（label / description / errorMessage）')).toBeTruthy();
  expect(screen.queryByText('示例七：宽度（fullWidth）')).toBeNull();
  expect(screen.getByText('请至少选择一个组织')).toBeTruthy();
  expect(screen.getByRole('button', { name: '选择组织（禁用）' })).toBeDisabled();

  // 单选与多选各有一份 JsonViewer 输出，初始选中值为空数组。
  expect(querySectionJsonTextFn("示例一：单选（selectionMode='single'）")).toContain('"selectionMode": "single"');
  expect(querySectionJsonTextFn('示例二：多选（默认与初始值）')).toContain('"selectionMode": "multiple"');
});

it('preselects three organizations in the initial-value demo', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  render(<MemoryRouter><DocsOrgSelectTreePage /></MemoryRouter>);

  const presetTriggerData = screen.getByRole('button', { name: '负责组织（初始已选三个）' });
  // 组织树加载后自动回填三个主键：触发器显示首个 Chip 与「+ 2」。
  await waitFor(() => expect(presetTriggerData).toHaveTextContent('总部'));
  expect(presetTriggerData).toHaveTextContent('+ 2');

  const presetSectionTextData = querySectionJsonTextFn('示例二：多选（默认与初始值）');
  expect(presetSectionTextData).toContain('"value": [');
  expect(presetSectionTextData).toContain('"organizationId": 1');
  expect(presetSectionTextData).toContain('"name": "研发中心"');
  expect(presetSectionTextData).toContain('"name": "市场部"');
});

it('opens the single-select popover and reflects the pick in JSON output', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  render(<MemoryRouter><DocsOrgSelectTreePage /></MemoryRouter>);

  // 单选示例用可见 label 作为触发器名称。
  const organizationTrigger = screen.getByRole('button', { name: '所属组织（单选）' });
  fireEvent.click(organizationTrigger);
  fireEvent.click(await screen.findByRole('row', { name: '研发中心' }));

  // 单选回传后触发器直接显示名称，JsonViewer 输出同步更新。
  await waitFor(() => expect(organizationTrigger).toHaveTextContent('研发中心'));
  await waitFor(() => expect(querySectionJsonTextFn("示例一：单选（selectionMode='single'）"))
    .toContain('"name": "研发中心"'));
});

it('switches the parent-child demo to linked selection and shows the submitted parent in JSON', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  render(<MemoryRouter><DocsOrgSelectTreePage /></MemoryRouter>);

  const linkSwitch = screen.getByRole('switch', { name: '父子节点选择关联' });
  expect(linkSwitch).not.toBeChecked();
  expect(querySectionJsonTextFn('示例三：父子关联')).toContain('"nodeCascade": false');
  fireEvent.click(linkSwitch);
  expect(linkSwitch).toBeChecked();
  expect(querySectionJsonTextFn('示例三：父子关联')).toContain('"nodeCascade": true');

  fireEvent.click(screen.getByRole('button', { name: '选择组织（父子节点关联示例）' }));
  const parent = await screen.findByRole('row', { name: '总部' });
  fireEvent.click(within(parent).getByRole('checkbox'));
  const child = within(screen.getByRole('row', { name: '研发中心' })).getByRole('checkbox');
  expect(child).toBeChecked();
  const output = querySectionJsonTextFn('示例三：父子关联');
  expect(output).toContain('"organizationId": 1');
  expect(output).not.toContain('"organizationId": 2');
});
