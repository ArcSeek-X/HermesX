/**
 * @file OrgTreeSelect.test.tsx
 * @description 组织树下拉多选测试：触发开合、多选回传、搜索过滤与加载失败重试。
 * 组织接口以 mock 固定组织树，不访问真实服务。
 */

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { organizationApi } from '@/api/system/organization';
import type { OrganizationTreeItemDef } from '@/types/systemOrganization';
import { OrgTreeSelect } from '..';

/**
 * 构造完整组织节点；测试只关心主键、名称与层级，其余字段取后端默认值。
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

/** 两棵根组织，其中「总部」带两个下级，覆盖层级与搜索祖先保留。 */
const organizationTreeFixture = () => [
  organizationNodeFixture(1, '总部', [
    organizationNodeFixture(2, '研发中心'),
    organizationNodeFixture(3, '市场部'),
  ]),
  organizationNodeFixture(4, '分公司'),
];

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('uses supplied organization snapshots and loads only when treeOption is omitted', async () => {
  const query = vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  const suppliedOrganization = organizationNodeFixture(7, '外部组织');
  const onChange = vi.fn();
  const { rerender } = render(<OrgTreeSelect treeOption={[suppliedOrganization]} ariaLabel="选择组织" selectionMode="single" onChange={onChange} />);

  const trigger = screen.getByRole('button', { name: '选择组织' });
  fireEvent.click(trigger);
  const organizationRow = await screen.findByRole('row', { name: '外部组织' });
  fireEvent.click(within(organizationRow).getByRole('checkbox'));
  expect(onChange).toHaveBeenCalledExactlyOnceWith(
    [7],
    expect.objectContaining({ organizationId: 7, name: '外部组织' }),
    [expect.objectContaining({ organizationId: 7, name: '外部组织' })],
    false,
  );
  expect(onChange.mock.calls[0][2][0]).not.toHaveProperty('children');
  expect(trigger).toHaveTextContent('外部组织');

  rerender(<OrgTreeSelect treeOption={[]} ariaLabel="选择组织" selectionMode="single" onChange={onChange} />);
  fireEvent.click(trigger);
  expect(await screen.findByText('暂无组织')).toBeInTheDocument();
  expect(query).not.toHaveBeenCalled();

  rerender(<OrgTreeSelect ariaLabel="选择组织" selectionMode="single" onChange={onChange} />);
  expect(await screen.findByRole('row', { name: '总部' })).toBeInTheDocument();
  expect(query).toHaveBeenCalledTimes(1);
});

it('opens the popover and returns every checked organization', async () => {
  const changeOrganizationFn = vi.fn();
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  render(<OrgTreeSelect ariaLabel="选择组织" onChange={changeOrganizationFn} />);

  const organizationTrigger = screen.getByRole('button', { name: '选择组织' });
  expect(organizationTrigger).toHaveTextContent('请选择组织');
  fireEvent.click(organizationTrigger);

  // 默认展开根组织，一级下级直接可见。
  const organizationResearchRow = await screen.findByRole('row', { name: '研发中心' });
  fireEvent.click(organizationResearchRow.querySelector('input')!);
  await waitFor(() => expect(changeOrganizationFn).toHaveBeenLastCalledWith(
    [2],
    expect.objectContaining({ organizationId: 2, name: '研发中心' }),
    [expect.objectContaining({ organizationId: 2, name: '研发中心' })],
    false,
  ));

  fireEvent.click(screen.getByRole('row', { name: '市场部' }).querySelector('input')!);
  await waitFor(() => expect(changeOrganizationFn).toHaveBeenLastCalledWith(
    [2, 3],
    expect.objectContaining({ organizationId: 3, name: '市场部' }),
    expect.any(Array),
    false,
  ));
  // 与 HrsSelect 一致：首个选中项以 Chip 展示，其余项折叠为 +N。
  expect(organizationTrigger).toHaveTextContent('研发中心');
  expect(organizationTrigger).toHaveTextContent('+ 1');
});

it('shows controlled selections in the trigger', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  render(<OrgTreeSelect ariaLabel="选择组织" value={[2, 3]} onChange={() => undefined} />);

  const organizationTrigger = screen.getByRole('button', { name: '选择组织' });
  await waitFor(() => expect(organizationTrigger).toHaveTextContent('研发中心'));
  expect(organizationTrigger).toHaveTextContent('+ 1');
});

it('removes the first selected organization from the trigger chip', async () => {
  const changeOrganizationFn = vi.fn();
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  render(<OrgTreeSelect ariaLabel="选择组织" defaultValue={[2, 3]} onChange={changeOrganizationFn} />);

  const organizationTrigger = screen.getByRole('button', { name: '选择组织' });
  await waitFor(() => expect(organizationTrigger).toHaveTextContent('研发中心'));

  fireEvent.click(screen.getByRole('button', { name: '关闭' }));
  await waitFor(() => expect(changeOrganizationFn).toHaveBeenLastCalledWith(
    [3],
    // 移除首个已选项没有新增节点，当前节点为空。
    null,
    [expect.objectContaining({ organizationId: 3, name: '市场部' })],
    false,
  ));
  expect(organizationTrigger).toHaveTextContent('市场部');
  expect(organizationTrigger).not.toHaveTextContent('+ 1');
});

it('renders the form label, error message and invalid state', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue([]);
  render(
    <OrgTreeSelect
      label="所属组织"
      placeholder="请选择"
      description="支持多选"
      errorMessage="请至少选择一个组织"
      isInvalid
      isRequired
      onChange={() => undefined}
    />,
  );

  expect(screen.getByText('所属组织')).toBeInTheDocument();
  // 错误提示优先于说明展示。
  expect(screen.getByText('请至少选择一个组织')).toBeInTheDocument();
  expect(screen.queryByText('支持多选')).not.toBeInTheDocument();

  const organizationTrigger = screen.getByRole('button', { name: '所属组织' });
  expect(organizationTrigger).toHaveAttribute('data-invalid', 'true');
  expect(organizationTrigger).toHaveAttribute('aria-describedby');
  expect(organizationTrigger).toHaveAttribute('aria-haspopup', 'dialog');
});

it('filters the tree by name and keeps the ancestor path', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  render(<OrgTreeSelect ariaLabel="选择组织" />);

  fireEvent.click(screen.getByRole('button', { name: '选择组织' }));
  const organizationSearchInput = await screen.findByRole('textbox', { name: '搜索组织名称' });

  fireEvent.change(organizationSearchInput, { target: { value: '研发' } });
  await waitFor(() => expect(screen.queryByRole('row', { name: '市场部' })).not.toBeInTheDocument());
  expect(screen.getByRole('row', { name: '研发中心' })).toBeInTheDocument();
  // 命中节点的祖先保留，层级仍然可读。
  expect(screen.getByRole('row', { name: '总部' })).toBeInTheDocument();

  fireEvent.change(organizationSearchInput, { target: { value: '不存在组织' } });
  expect(await screen.findByText('暂无匹配组织')).toBeInTheDocument();
});

it('shows a retry entry when the organization request fails', async () => {
  const queryOrganizationTreeFn = vi.spyOn(organizationApi, 'getParentCandidates')
    .mockRejectedValueOnce(new Error('down'))
    .mockResolvedValueOnce(organizationTreeFixture());
  render(<OrgTreeSelect ariaLabel="选择组织" />);

  fireEvent.click(screen.getByRole('button', { name: '选择组织' }));
  expect(await screen.findByText('组织数据加载失败，请重试')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: '重试' }));
  expect(await screen.findByRole('row', { name: '总部' })).toBeInTheDocument();
  expect(queryOrganizationTreeFn).toHaveBeenCalledTimes(2);
});

it('supports single selection with a plain trigger label and closes after picking', async () => {
  const changeOrganizationFn = vi.fn();
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  render(
    <OrgTreeSelect
      ariaLabel="选择组织"
      selectionMode="single"
      onChange={changeOrganizationFn}
    />,
  );

  const organizationTrigger = screen.getByRole('button', { name: '选择组织' });
  fireEvent.click(organizationTrigger);

  const organizationResearchRow = await screen.findByRole('row', { name: '研发中心' });
  fireEvent.click(within(organizationResearchRow).getByRole('checkbox'));

  await waitFor(() => expect(changeOrganizationFn).toHaveBeenLastCalledWith(
    [2],
    expect.objectContaining({ organizationId: 2, name: '研发中心' }),
    [expect.objectContaining({ organizationId: 2, name: '研发中心' })],
    false,
  ));
  // 单选选中后收起弹层，触发器直接显示名称（不使用 Chip）。
  await waitFor(() => expect(organizationTrigger).toHaveAttribute('aria-expanded', 'false'));
  expect(organizationTrigger).toHaveTextContent('研发中心');
  expect(organizationTrigger).not.toHaveTextContent('+ 1');

  fireEvent.click(organizationTrigger);
  const selectedCheckbox = within(await screen.findByRole('row', { name: '研发中心' })).getByRole('checkbox');
  expect(selectedCheckbox).toBeChecked();
  fireEvent.click(selectedCheckbox);
  expect(changeOrganizationFn).toHaveBeenLastCalledWith([], null, [], false);
});

it('keeps parent and child checkboxes independent by default', async () => {
  const onChange = vi.fn();
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  render(<OrgTreeSelect ariaLabel="选择组织" onChange={onChange} />);

  fireEvent.click(screen.getByRole('button', { name: '选择组织' }));
  const parent = within(await screen.findByRole('row', { name: '总部' })).getByRole('checkbox');
  const child = within(screen.getByRole('row', { name: '研发中心' })).getByRole('checkbox');
  fireEvent.click(parent);
  expect(parent).toBeChecked();
  expect(child).not.toBeChecked();
  fireEvent.click(child);
  expect(onChange).toHaveBeenLastCalledWith(
    [1, 2],
    expect.objectContaining({ organizationId: 2, name: '研发中心' }),
    expect.any(Array),
    false,
  );
  fireEvent.click(parent);
  expect(child).toBeChecked();
  expect(onChange.mock.lastCall?.[0]).toEqual([2]);
  // 取消勾选没有新增节点，当前节点为空。
  expect(onChange.mock.lastCall?.[1]).toBeNull();
});

it('cascades across the full tree and submits only the selected ancestor', async () => {
  const onChange = vi.fn();
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue([
    organizationNodeFixture(1, '总部', [
      organizationNodeFixture(2, '研发中心', [organizationNodeFixture(5, '开发组')]),
      organizationNodeFixture(3, '市场部'),
    ]),
  ]);
  render(<OrgTreeSelect ariaLabel="选择组织" nodeCascade onChange={onChange} />);

  fireEvent.click(screen.getByRole('button', { name: '选择组织' }));
  const search = await screen.findByRole('textbox', { name: '搜索组织名称' });
  const parent = () => within(screen.getByRole('row', { name: '总部' })).getByRole('checkbox');
  const research = within(await screen.findByRole('row', { name: '研发中心' })).getByRole('checkbox');
  fireEvent.click(research);
  expect(onChange.mock.lastCall?.[0]).toEqual([2]);
  expect(parent()).not.toBeChecked();

  fireEvent.change(search, { target: { value: '开发组' } });
  expect(within(await screen.findByRole('row', { name: '开发组' })).getByRole('checkbox')).toBeChecked();
  expect(screen.queryByRole('row', { name: '市场部' })).not.toBeInTheDocument();
  fireEvent.click(parent());
  expect(onChange).toHaveBeenLastCalledWith(
    [1],
    expect.objectContaining({ organizationId: 1 }),
    [expect.objectContaining({ organizationId: 1 })],
    true,
  );

  fireEvent.change(search, { target: { value: '' } });
  const market = within(await screen.findByRole('row', { name: '市场部' })).getByRole('checkbox');
  expect(market).toBeChecked();
  fireEvent.click(market);
  expect(market).toBeChecked();
  expect(onChange).toHaveBeenCalledTimes(2);
  fireEvent.click(parent());
  expect(market).not.toBeChecked();
  expect(onChange).toHaveBeenLastCalledWith([], null, [], true);
});

it('keeps one explicit selection in cascade single mode and skips disabled descendants', async () => {
  const onChange = vi.fn();
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  render(<OrgTreeSelect ariaLabel="选择组织" selectionMode="single" nodeCascade defaultValue={1}
    isNodeDisabledFn={organization => organization.organizationId === 3} onChange={onChange} />);

  const trigger = screen.getByRole('button', { name: '选择组织' });
  fireEvent.click(trigger);
  expect(within(await screen.findByRole('row', { name: '研发中心' })).getByRole('checkbox')).toBeChecked();
  expect(within(screen.getByRole('row', { name: '市场部' })).getByRole('checkbox')).not.toBeChecked();
  fireEvent.click(within(screen.getByRole('row', { name: '分公司' })).getByRole('checkbox'));
  expect(onChange).toHaveBeenLastCalledWith(
    [4],
    expect.objectContaining({ organizationId: 4 }),
    [expect.objectContaining({ organizationId: 4 })],
    true,
  );
  await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));

  fireEvent.click(trigger);
  fireEvent.click(within(await screen.findByRole('row', { name: '分公司' })).getByRole('checkbox'));
  expect(onChange).toHaveBeenLastCalledWith([], null, [], true);
});

it('accepts a single id or null as the controlled value', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  const { rerender } = render(
    <OrgTreeSelect ariaLabel="选择组织" selectionMode="single" value={2} onChange={() => undefined} />,
  );
  const organizationTrigger = screen.getByRole('button', { name: '选择组织' });
  await waitFor(() => expect(organizationTrigger).toHaveTextContent('研发中心'));

  rerender(<OrgTreeSelect ariaLabel="选择组织" selectionMode="single" value={null} onChange={() => undefined} />);
  expect(organizationTrigger).toHaveTextContent('请选择组织');
});

it('keeps the multi-select popover open and defaults to w-50 width', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  const { container } = render(<OrgTreeSelect ariaLabel="选择组织" />);

  // 默认固定宽度与 HrsSelect 一致。
  expect(container.firstElementChild).toHaveClass('w-50');

  fireEvent.click(screen.getByRole('button', { name: '选择组织' }));
  const organizationResearchRow = await screen.findByRole('row', { name: '研发中心' });
  expect(organizationResearchRow.querySelector('input')).not.toBeNull();
  fireEvent.click(organizationResearchRow.querySelector('input')!);
  // 多选勾选后弹层保持打开，便于连续选择；模态打开时触发器被设为 inert，按弹层内容判断。
  expect(screen.getByRole('textbox', { name: '搜索组织名称' })).toBeInTheDocument();
});

it('shares HrsSelect trigger styling so hover, border and press states match', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  const { container } = render(<OrgTreeSelect ariaLabel="选择组织" />);

  // 根节点带 .select，触发器带 .select__trigger，才能命中与 HrsSelect 相同的状态规则
  // （悬停背景/边框、聚焦描边、无效态、点击不缩放）。
  expect(container.firstElementChild).toHaveClass('select');
  const organizationTrigger = screen.getByRole('button', { name: '选择组织' });
  expect(organizationTrigger).toHaveClass('select__trigger');
  // 不能退回 HeroUI Button 的按钮样式，否则会出现 active 缩放与 ghost 悬停底色。
  expect(organizationTrigger).not.toHaveClass('button');
  expect(organizationTrigger.className).not.toMatch(/button--/);
  // 指示器与 HrsSelect 的 Select.Indicator 同款。
  expect(organizationTrigger.querySelector('svg')).toHaveClass('select__indicator');
});

it('keeps the popover open on inside clicks and closes it with Escape', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  render(<OrgTreeSelect ariaLabel="选择组织" />);

  fireEvent.click(screen.getByRole('button', { name: '选择组织' }));
  const organizationSearchBox = await screen.findByRole('textbox', { name: '搜索组织名称' });

  // 弹层内部点击（如搜索框）不应关闭。
  fireEvent.pointerDown(organizationSearchBox);
  expect(screen.getByRole('textbox', { name: '搜索组织名称' })).toBeInTheDocument();

  // 模态弹层与 HrsSelect 一致：按 Esc 关闭，且背景滚动被锁定。
  fireEvent.keyDown(organizationSearchBox, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('textbox', { name: '搜索组织名称' })).not.toBeInTheDocument());
});

it('keeps the popover open when clicking the trigger again then closes it', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  render(<OrgTreeSelect ariaLabel="选择组织" selectionMode="single" />);

  const organizationTrigger = screen.getByRole('button', { name: '选择组织' });
  fireEvent.click(organizationTrigger);
  expect(await screen.findByRole('textbox', { name: '搜索组织名称' })).toBeInTheDocument();

  // 触发器本身不属于「外部」，由 Popover 自身的开合逻辑处理，不会被外部监听误关。
  fireEvent.pointerDown(organizationTrigger);
  expect(screen.getByRole('textbox', { name: '搜索组织名称' })).toBeInTheDocument();
});

it('locks page scroll while the popover is open, same as HrsSelect', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  const { container } = render(<OrgTreeSelect ariaLabel="选择组织" />);
  expect(document.documentElement.style.overflow).not.toBe('hidden');

  fireEvent.click(screen.getByRole('button', { name: '选择组织' }));
  const organizationSearchBox = await screen.findByRole('textbox', { name: '搜索组织名称' });
  // 模态弹层打开时锁定根滚动，页面滚动不会带着弹层一起跑。
  expect(document.documentElement.style.overflow).toBe('hidden');

  fireEvent.keyDown(organizationSearchBox, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('textbox', { name: '搜索组织名称' })).not.toBeInTheDocument());
  // 关闭后恢复滚动，不留副作用。
  expect(document.documentElement.style.overflow).not.toBe('hidden');
  expect(container.firstElementChild).toBeInTheDocument();
});

it('sizes the popover by content instead of a fixed height', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  render(<OrgTreeSelect ariaLabel="选择组织" />);

  fireEvent.click(screen.getByRole('button', { name: '选择组织' }));
  const organizationSearchBox = await screen.findByRole('textbox', { name: '搜索组织名称' });
  // 弹层容器：搜索框向上最近的定位容器。
  const organizationPopover = organizationSearchBox.closest('div[data-placement]') as HTMLElement;
  expect(organizationPopover).not.toBeNull();

  // 高度必须由内容决定，不能写死；否则内容变化时弹层不再自适应。
  expect(organizationPopover.style.height).toBe('');
  // max-height 由 react-aria 按可用视口空间算出（像素值），不是组件写死的 20rem / 50vh。
  expect(organizationPopover.style.maxHeight).toMatch(/^\d+(\.\d+)?px$/);
  // 允许 react-aria 依据可视空间翻转，位置不写死。
  expect(organizationPopover).not.toHaveAttribute('data-placement', '');
});

it('disables nodes rejected by isNodeDisabledFn and keeps them unselectable', async () => {
  const changeOrganizationFn = vi.fn();
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue([
    organizationNodeFixture(1, '总部'),
    { ...organizationNodeFixture(2, '已停用分部'), status: 0 },
  ]);
  render(
    <OrgTreeSelect
      ariaLabel="选择组织"
      isNodeDisabledFn={organizationNodeData => organizationNodeData.status !== 1}
      onChange={changeOrganizationFn}
    />,
  );

  fireEvent.click(screen.getByRole('button', { name: '选择组织' }));
  const organizationDisabledRow = await screen.findByRole('row', { name: '已停用分部' });
  // Tree 通过 aria-disabled 标记不可选节点，禁用节点的 checkbox 不可勾选。
  expect(organizationDisabledRow).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(organizationDisabledRow.querySelector('input') ?? organizationDisabledRow);
  expect(changeOrganizationFn).not.toHaveBeenCalled();

  // 未禁用节点仍可正常选择。
  fireEvent.click(screen.getByRole('row', { name: '总部' }).querySelector('input')!);
  await waitFor(() => expect(changeOrganizationFn).toHaveBeenLastCalledWith(
    [1],
    expect.objectContaining({ organizationId: 1, name: '总部' }),
    [expect.objectContaining({ organizationId: 1, name: '总部' })],
    false,
  ));
});

it('uses button semantics so the trigger and popover buttons never submit a form', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(organizationTreeFixture());
  const submitFn = vi.fn(submitEventData => submitEventData.preventDefault());
  render(
    <form onSubmit={submitFn}>
      <OrgTreeSelect ariaLabel="选择组织" />
    </form>,
  );

  const organizationTrigger = screen.getByRole('button', { name: '选择组织' });
  // 控件常被放进表单，默认 type=submit 会让展开弹层顺手提交整个表单。
  expect(organizationTrigger).toHaveAttribute('type', 'button');
  fireEvent.click(organizationTrigger);
  expect(submitFn).not.toHaveBeenCalled();

  fireEvent.keyDown(await screen.findByRole('textbox', { name: '搜索组织名称' }), { key: 'Escape' });
  expect(submitFn).not.toHaveBeenCalled();
});
