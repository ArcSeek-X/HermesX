import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { organizationApi } from '@/api/system/organization';
import { userApi } from '@/api/system/userManagement';
import type { UserRowDef } from '@/types/systemUser';
import { UserChoise } from '../UserChoise';

function userRow(userId: number, userName: string): UserRowDef {
  return {
    userId, userName, userAccount: `test-${userId}`, organizationId: 20, organizationName: '演示组织',
    userNickname: null, userPhone: null, userEmail: null, userAvatar: null, userSex: null, userAge: null,
    userCertificateType: null, userCertificateNumber: null, enterpriseId: null, userPosition: null,
    userJob: null, userEmploymentState: 1, userStatus: 1, userOrder: 0, userRemark: null,
  };
}

const first: UserRowDef = {
  ...userRow(1, '示例甲'), userAvatar: '/fixture-avatar.png', userPosition: '需求分析', userJob: '产品经理',
  userAge: 28, userPhone: '13800001234',
};
const second: UserRowDef = { ...userRow(2, '示例乙'), userSex: 1 };

beforeEach(() => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue([]);
  vi.spyOn(userApi, 'getUser').mockImplementation(async userId => {
    const row = [first, second].find(user => user.userId === userId);
    if (!row) throw new Error(`unknown user ${userId}`);
    return { ...row, createBy: '', updateBy: '', createTime: '', updateTime: '' };
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('在单选弹窗中替换初值，取消时保留原表单值', async () => {
  const query = vi.spyOn(userApi, 'queryUsers').mockResolvedValue({ list: [first, second], total: 2, pages: 1, pageNum: 1, pageSize: 20 });
  const onChange = vi.fn();
  render(<form aria-label="人员表单"><UserChoise name="owner" label="负责人" selectionMode="single" defaultValue={[first.userId]} onChange={onChange} /></form>);
  const trigger = screen.getByRole('button', { name: '负责人' });
  expect(query).not.toHaveBeenCalled();
  await waitFor(() => expect(trigger).toHaveTextContent(first.userName));

  fireEvent.click(trigger);
  const dialog = await screen.findByRole('dialog', { name: '选择用户/员工（单选）' });
  expect(dialog).toHaveClass('modal__dialog--cover');
  expect(within(dialog).queryByRole('checkbox', { name: '全选当前' })).not.toBeInTheDocument();
  expect(within(dialog).getByText('已选：1')).toBeVisible();
  const findUser = (name: string) => within(dialog).findByRole('checkbox', { name: `${name} · 演示组织` });
  expect(await findUser(first.userName)).toBeChecked();
  const identity = within(dialog).getByRole('rowheader', { name: /test-1/ });
  expect(identity).toHaveStyle({ left: 'var(--hrs-table-fixed-left-1)' });
  const avatar = within(identity).getByRole('img', { name: first.userName });
  expect(avatar).toHaveAttribute('src', first.userAvatar);
  fireEvent.error(avatar);
  expect(within(identity).getByRole('img', { name: first.userName })).toHaveAttribute('src', expect.stringContaining('/default-male-avatar.png'));
  const secondIdentity = within(dialog).getByRole('rowheader', { name: /test-2/ });
  expect(within(secondIdentity).getByRole('img', { name: second.userName })).toHaveAttribute('src', expect.stringContaining('/default-female-avatar.png'));
  expect(within(dialog).getByRole('gridcell', { name: '需求分析' })).toBeVisible();
  expect(within(dialog).getByRole('gridcell', { name: '产品经理' })).toBeVisible();
  expect(within(dialog).getByRole('gridcell', { name: '28' })).toBeVisible();
  expect(within(dialog).getByRole('gridcell', { name: '13800001234' })).toBeVisible();
  expect(within(dialog).getAllByRole('gridcell', { name: '在职' })).toHaveLength(2);
  expect(within(dialog).getAllByRole('gridcell', { name: '启用' })).toHaveLength(2);
  fireEvent.click(await findUser(second.userName));
  expect(await findUser(first.userName)).not.toBeChecked();
  const backdrop = dialog.closest<HTMLElement>('[data-slot="modal-backdrop"]')!;
  fireEvent.pointerDown(backdrop, { button: 0 });
  fireEvent.pointerUp(backdrop, { button: 0 });
  fireEvent.click(backdrop);
  const firstConfirmation = await screen.findByRole('dialog', { name: '放弃本次选择？' });
  expect(firstConfirmation).toHaveAccessibleDescription('点击关闭后，本次选择的内容将不会保留');
  expect(screen.queryByRole('dialog', { name: '选择用户/员工（单选）' })).not.toBeInTheDocument();
  fireEvent.click(within(firstConfirmation).getByRole('button', { name: '继续选择' }));
  expect(await findUser(second.userName)).toBeChecked();

  fireEvent.click(within(dialog).getByRole('button', { name: '取消' }));
  const secondConfirmation = within(await screen.findByRole('dialog', { name: '放弃本次选择？' }));
  fireEvent.click(secondConfirmation.getByRole('button', { name: '放弃并关闭' }));
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(onChange).not.toHaveBeenCalled();
  expect(trigger).toHaveTextContent(first.userName);

  fireEvent.click(trigger);
  expect(await screen.findByRole('checkbox', { name: '示例甲 · 演示组织' })).toBeChecked();
  fireEvent.click(screen.getByRole('checkbox', { name: '示例乙 · 演示组织' }));
  fireEvent.click(screen.getByRole('button', { name: '确定' }));
  expect(onChange).toHaveBeenCalledWith(
    [second.userId],
    expect.objectContaining({ userId: second.userId, userName: second.userName }),
    [expect.objectContaining({ userId: second.userId, userName: second.userName })],
  );
  expect(trigger).toHaveTextContent(second.userName);
  expect(new FormData(screen.getByRole<HTMLFormElement>('form', { name: '人员表单' })).getAll('owner')).toEqual(['2']);
});

it('在必填标签上显示星号，且保留触发按钮的可访问名称', () => {
  render(<UserChoise label="负责人" isRequired />);
  expect(screen.getByText('负责人')).toHaveTextContent('负责人*');
  expect(screen.getByRole('button', { name: '负责人' })).toBeEnabled();
});

it('弹窗内查询与重置只更新人员列表，不触发外层表单事件', async () => {
  const query = vi.spyOn(userApi, 'queryUsers').mockResolvedValue({ list: [first], total: 1, pages: 1, pageNum: 1, pageSize: 20 });
  const onSubmit = vi.fn();
  const onReset = vi.fn();
  render(
    <form onSubmit={onSubmit} onReset={onReset}>
      <UserChoise />
    </form>,
  );

  fireEvent.click(screen.getByRole('button', { name: '选择用户/员工' }));
  const dialog = within(await screen.findByRole('dialog', { name: '选择用户/员工（多选）' }));
  const queryButton = dialog.getByRole('button', { name: '查询' });
  const resetButton = dialog.getByRole('button', { name: '重置' });
  await waitFor(() => expect(queryButton).toBeEnabled());
  fireEvent.change(dialog.getByPlaceholderText('账号、姓名或花名'), { target: { value: '示例' } });
  fireEvent.click(queryButton);
  await waitFor(() => expect(query).toHaveBeenLastCalledWith({
    pageNum: 1, pageSize: 20, filterList: [{ fieldName: 'keyword', comparison: 'LIKE', fieldValue: '示例' }],
  }));
  await waitFor(() => expect(resetButton).toBeEnabled());
  fireEvent.click(resetButton);
  await waitFor(() => expect(query).toHaveBeenLastCalledWith({ pageNum: 1, pageSize: 20, filterList: [] }));
  expect(onSubmit).not.toHaveBeenCalled();
  expect(onReset).not.toHaveBeenCalled();
});

it('多选跨页保留勾选并沿用筛选条件，确定时只回传用户摘要', async () => {
  const query = vi.spyOn(userApi, 'queryUsers').mockImplementation(async ({ pageNum, pageSize }) => ({
    list: pageNum === 1 ? [first] : [second, userRow(3, '示例丙')], total: 22, pages: 2, pageNum, pageSize,
  }));
  const onChange = vi.fn();
  render(<UserChoise value={[]} onChange={onChange} />);
  fireEvent.click(screen.getByRole('button', { name: '选择用户/员工' }));
  const queryButton = await screen.findByRole('button', { name: '查询' });
  await waitFor(() => expect(queryButton).toBeEnabled());
  fireEvent.change(screen.getByPlaceholderText('账号、姓名或花名'), { target: { value: '示例' } });
  fireEvent.click(queryButton);
  await waitFor(() => expect(queryButton).toBeEnabled());
  fireEvent.click(screen.getByRole('checkbox', { name: '示例甲 · 演示组织' }));
  fireEvent.click(screen.getByRole('button', { name: '下一页' }));
  const secondCheckbox = await screen.findByRole('checkbox', { name: '示例乙 · 演示组织' });
  const thirdCheckbox = screen.getByRole('checkbox', { name: '示例丙 · 演示组织' });
  const selectPage = () => screen.getByRole('checkbox', { name: '全选当前' });
  fireEvent.click(secondCheckbox);
  expect(selectPage()).toBePartiallyChecked();
  fireEvent.click(selectPage());
  expect(selectPage()).toBeChecked();
  expect(secondCheckbox).toBeChecked();
  expect(thirdCheckbox).toBeChecked();
  fireEvent.click(selectPage());
  expect(secondCheckbox).not.toBeChecked();
  expect(thirdCheckbox).not.toBeChecked();
  expect(screen.getByText('已选：1')).toBeVisible();
  fireEvent.click(secondCheckbox);
  expect(query).toHaveBeenLastCalledWith({
    pageNum: 2, pageSize: 20, filterList: [{ fieldName: 'keyword', comparison: 'LIKE', fieldValue: '示例' }],
  });
  const removeButtons = screen.getAllByRole('button', { name: /^移除 示例/ });
  expect(removeButtons.map(button => button.getAttribute('aria-label'))).toEqual(['移除 示例乙', '移除 示例甲']);
  const removeFirst = screen.getByRole('button', { name: '移除 示例甲' });
  await waitFor(() => expect(removeFirst).toBeVisible());
  const selectedItem = within(removeFirst.closest('li')!);
  expect(selectedItem.getByText(first.userAccount)).toBeVisible();
  expect(selectedItem.getByRole('img', { name: first.userName })).toHaveAttribute('src', first.userAvatar);
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '确定' }));
  expect(onChange).toHaveBeenCalledWith(
    [first.userId, second.userId],
    expect.objectContaining({ userId: second.userId }),
    [expect.objectContaining({ userId: first.userId }), expect.objectContaining({ userId: second.userId })],
  );
  expect(screen.getByRole('button', { name: '选择用户/员工' })).toHaveTextContent('选择用户/员工');

  fireEvent.click(screen.getByRole('button', { name: '选择用户/员工' }));
  const dialog = within(await screen.findByRole('dialog', { name: '选择用户/员工（多选）' }));
  expect(dialog.getByText('已选：0')).toBeVisible();
  const firstCheckbox = await dialog.findByRole('checkbox', { name: '示例甲 · 演示组织' });
  fireEvent.click(firstCheckbox);
  fireEvent.click(dialog.getByRole('button', { name: '移除 示例甲' }));
  expect(dialog.queryByRole('button', { name: '移除 示例甲' })).not.toBeInTheDocument();
  expect(firstCheckbox).not.toBeChecked();
  fireEvent.click(firstCheckbox);
  fireEvent.click(dialog.getByRole('button', { name: '全部清除' }));
  expect(dialog.getByText('已选：0')).toBeVisible();
  expect(dialog.getByRole('checkbox', { name: '示例甲 · 演示组织' })).not.toBeChecked();
});

it('按组织查询，失败时重试同一条件，按 Escape 关闭并还原焦点', async () => {
  vi.mocked(organizationApi.getParentCandidates).mockResolvedValue([{
    organizationId: 20, parentId: 0, name: '演示组织', shortName: null, code: null,
    email: null, phone: null, leader: null, nature: null, type: null, remark: null,
    sort: 0, status: 1, enterpriseId: null, ancestors: '', createBy: 'fixture', updateBy: 'fixture',
    createTime: '2026-01-01 00:00:00', updateTime: '2026-01-01 00:00:00', children: [],
  }]);
  const page = { list: [first], total: 1, pages: 1, pageNum: 1, pageSize: 20 };
  const query = vi.spyOn(userApi, 'queryUsers').mockResolvedValue(page);
  const onChange = vi.fn();
  render(<UserChoise onChange={onChange} />);
  const trigger = screen.getByRole('button', { name: '选择用户/员工' });
  act(() => trigger.focus());
  fireEvent.click(trigger);
  await screen.findByRole('checkbox', { name: '示例甲 · 演示组织' });
  query.mockRejectedValueOnce(new Error('test query failure'));
  fireEvent.click(await screen.findByRole('row', { name: '演示组织' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('人员列表加载失败');
  expect(screen.getByRole('checkbox', { name: '示例甲 · 演示组织' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: '重试' }));
  await waitFor(() => expect(screen.getByRole('checkbox', { name: '示例甲 · 演示组织' })).toBeEnabled());
  expect(query).toHaveBeenLastCalledWith({
    pageNum: 1, pageSize: 20, filterList: [
      { fieldName: 'organizationId', comparison: 'EQUAL', fieldValue: 20 },
      { fieldName: 'includeDescendants', comparison: 'EQUAL', fieldValue: true },
    ],
  });
  fireEvent.keyDown(screen.getByRole('dialog', { name: '选择用户/员工（多选）' }), { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await waitFor(() => expect(trigger).toHaveFocus());
  expect(onChange).not.toHaveBeenCalled();
});

it('全选当前页属于批量操作，当前行回传 null', async () => {
  vi.spyOn(userApi, 'queryUsers').mockResolvedValue({ list: [first, second], total: 2, pages: 1, pageNum: 1, pageSize: 20 });
  const onChange = vi.fn();
  render(<UserChoise value={[]} onChange={onChange} />);
  fireEvent.click(screen.getByRole('button', { name: '选择用户/员工' }));

  fireEvent.click(await screen.findByRole('checkbox', { name: '全选当前' }));
  fireEvent.click(screen.getByRole('button', { name: '确定' }));

  expect(onChange).toHaveBeenCalledWith(
    [first.userId, second.userId],
    null,
    [expect.objectContaining({ userId: first.userId }), expect.objectContaining({ userId: second.userId })],
  );
});

it('禁用触发器时保留回显且不请求用户列表', async () => {
  const query = vi.spyOn(userApi, 'queryUsers');
  render(<UserChoise value={[first.userId]} isDisabled />);
  const trigger = screen.getByRole('button', { name: '选择用户/员工' });
  expect(trigger).toBeDisabled();
  await waitFor(() => expect(trigger).toHaveTextContent(first.userName));
  expect(query).not.toHaveBeenCalled();
});
