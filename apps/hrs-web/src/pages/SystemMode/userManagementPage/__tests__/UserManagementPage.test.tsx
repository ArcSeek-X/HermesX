/**
 * 用户管理页集成测试：筛选、组织树联动与写操作失败提示。
 * 覆盖查询/写入错误只通过 Toast 或弹窗内联提示展示，不重复横幅。
 */

import { StrictMode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { Toast, dismissAllToasts } from '@components/basic/Toast';
import { userApi, UserApiError } from '@/api/system/userManagement';
import { organizationApi } from '@/api/system/organization';
import UserManagementPage from '../userManagementPage';

const connectionMessage = '无法读取 system 用户接口，请检查服务及路由转发。写入超时时请先重新查询核对结果，勿重复提交。';
const emptyUserPage = { list: [], total: 0, pages: 0, pageNum: 1, pageSize: 20 };

const userRowFixture = () => ({
  userId: 7,
  userAccount: 'learner',
  userName: '学习用户',
  userNickname: '花名',
  userPhone: '13800000000',
  userEmail: 'learner@example.com',
  userAvatar: null,
  userSex: null,
  userAge: null,
  userCertificateType: null,
  userCertificateNumber: null,
  organizationId: 42,
  organizationName: '总部',
  enterpriseId: 100,
  userPosition: '应付会计',
  userJob: '会计',
  userEmploymentState: 1 as const,
  userStatus: 1 as const,
  userOrder: 0,
  userRemark: null,
});

const userView = () => (
  <StrictMode>
    <MemoryRouter initialEntries={['/system/userManagement']}>
      <UserManagementPage />
      <Toast />
    </MemoryRouter>
  </StrictMode>
);

afterEach(() => {
  cleanup();
  dismissAllToasts();
  vi.restoreAllMocks();
});

it('queries and resets user filters through the shared form', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue([]);
  const queryUsers = vi.spyOn(userApi, 'queryUsers').mockResolvedValue(emptyUserPage);
  render(userView());

  const queryButton = screen.getByRole('button', { name: '查询' });
  await waitFor(() => expect(queryButton).toBeEnabled());
  const keywordInput = screen.getByPlaceholderText('账号、姓名或花名');
  fireEvent.change(keywordInput, { target: { value: '  learner  ' } });
  fireEvent.click(screen.getByRole('button', { name: /在职状态/ }));
  fireEvent.click(await screen.findByRole('option', { name: '离职' }));

  fireEvent.click(queryButton);
  await waitFor(() => expect(queryButton).toBeEnabled());
  expect(queryUsers).toHaveBeenLastCalledWith({
    pageNum: 1,
    pageSize: 20,
    filterList: [
      { fieldName: 'keyword', comparison: 'LIKE', fieldValue: 'learner' },
      { fieldName: 'userEmploymentState', comparison: 'EQUAL', fieldValue: 0 },
    ],
  });

  fireEvent.click(screen.getByRole('button', { name: '重置' }));
  await waitFor(() => expect(queryButton).toBeEnabled());
  expect(keywordInput).toHaveValue('');
  expect(queryUsers).toHaveBeenLastCalledWith({ pageNum: 1, pageSize: 20, filterList: [] });
});

it('submits position, job and sex filters together', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue([]);
  const queryUsers = vi.spyOn(userApi, 'queryUsers').mockResolvedValue(emptyUserPage);
  render(userView());

  const queryButton = screen.getByRole('button', { name: '查询' });
  await waitFor(() => expect(queryButton).toBeEnabled());

  fireEvent.change(screen.getByPlaceholderText('输入岗位名称'), { target: { value: ' 工程师 ' } });
  fireEvent.change(screen.getByPlaceholderText('输入职位名称'), { target: { value: '岗' } });
  fireEvent.click(screen.getByRole('button', { name: /性别/ }));
  fireEvent.click(await screen.findByRole('option', { name: '女' }));

  fireEvent.click(queryButton);
  await waitFor(() => expect(queryButton).toBeEnabled());
  expect(queryUsers).toHaveBeenLastCalledWith({
    pageNum: 1,
    pageSize: 20,
    filterList: [
      { fieldName: 'userPosition', comparison: 'LIKE', fieldValue: '工程师' },
      { fieldName: 'userJob', comparison: 'LIKE', fieldValue: '岗' },
      { fieldName: 'userSex', comparison: 'EQUAL', fieldValue: 0 },
    ],
  });
});

it('shows the account, name and statuses in the user table', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue([]);
  vi.spyOn(userApi, 'queryUsers').mockResolvedValue({
    list: [userRowFixture()], total: 1, pages: 1, pageNum: 1, pageSize: 20,
  });
  render(userView());

  expect(await screen.findByText('learner')).toBeInTheDocument();
  expect(screen.getByText('学习用户')).toBeInTheDocument();
  expect(screen.getByText('总部')).toBeInTheDocument();
  // 「在职」同时存在于筛选项与状态徽标，用角色限定表格内的徽标。
  expect(screen.getAllByText('在职').length).toBeGreaterThan(1);
  expect(screen.getByText('共 1 个用户')).toBeInTheDocument();
});

it('shows the connection message when the user list request fails', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue([]);
  vi.spyOn(userApi, 'queryUsers').mockRejectedValue(new UserApiError('SERVICE_UNAVAILABLE', 'down'));
  render(userView());

  expect(await screen.findByText(connectionMessage)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '重试' })).toBeInTheDocument();
});

it('keeps the include-descendants switch in the search bar filter popover', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue([{
    organizationId: 42,
    parentId: 0,
    name: '总部',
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
    createTime: '2026-12-08 00:00:00',
    updateTime: '2026-12-08 00:00:00',
    children: [],
  }]);
  const queryUsers = vi.spyOn(userApi, 'queryUsers').mockResolvedValue(emptyUserPage);
  render(userView());

  const queryButton = screen.getByRole('button', { name: '查询' });
  await waitFor(() => expect(queryButton).toBeEnabled());

  // 树底部不再单独占用一行，开关收在搜索框右侧的筛选弹层里。
  expect(screen.queryByRole('checkbox', { name: '包含下级' })).not.toBeInTheDocument();

  fireEvent.click(await screen.findByRole('row', { name: '总部' }));
  await waitFor(() => expect(queryUsers).toHaveBeenLastCalledWith({
    pageNum: 1,
    pageSize: 20,
    filterList: [{ fieldName: 'organizationId', comparison: 'EQUAL', fieldValue: 42 }],
  }));

  // 筛选弹层打开后，树被标记为 aria-hidden，因此先选组织再操作开关。
  fireEvent.click(screen.getByRole('button', { name: '筛选选项' }));
  fireEvent.click(await screen.findByRole('checkbox', { name: '包含下级' }));
  await waitFor(() => expect(queryUsers).toHaveBeenLastCalledWith({
    pageNum: 1,
    pageSize: 20,
    filterList: [
      { fieldName: 'organizationId', comparison: 'EQUAL', fieldValue: 42 },
      { fieldName: 'includeDescendants', comparison: 'EQUAL', fieldValue: true },
    ],
  }));
});

it('opens the detail dialog as read-only without a password field', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue([]);
  vi.spyOn(userApi, 'queryUsers').mockResolvedValue({
    list: [userRowFixture()], total: 1, pages: 1, pageNum: 1, pageSize: 20,
  });
  const getUser = vi.spyOn(userApi, 'getUser').mockResolvedValue({
    ...userRowFixture(),
    createBy: 'manager',
    updateBy: 'manager',
    createTime: '2026-12-08 00:00:00',
    updateTime: '2026-12-08 00:00:00',
  });
  render(userView());

  fireEvent.click(await screen.findByRole('button', { name: '详情' }));
  await waitFor(() => expect(getUser).toHaveBeenCalledWith(7));

  const accountInput = await screen.findByDisplayValue('learner');
  expect(accountInput).toHaveAttribute('readonly');
  // 详情视图不出现初始密码，也不提供保存入口。
  expect(screen.queryByText('初始密码')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '保存用户' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '关闭' })).toBeInTheDocument();
});

it('opens a confirm dialog instead of the editor when toggling account status', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue([]);
  vi.spyOn(userApi, 'queryUsers').mockResolvedValue({
    list: [userRowFixture()], total: 1, pages: 1, pageNum: 1, pageSize: 20,
  });
  const getUser = vi.spyOn(userApi, 'getUser');
  const changeUserStatus = vi.spyOn(userApi, 'changeUserStatus').mockResolvedValue({
    ...userRowFixture(),
    createBy: 'manager',
    updateBy: 'manager',
    createTime: '2026-12-08 00:00:00',
    updateTime: '2026-12-08 00:00:00',
  });
  render(userView());

  // 当前启用，按钮文案为「停用账号」，图标表达停用动作。
  const disableButton = await screen.findByRole('button', { name: '停用账号' });
  expect(disableButton.querySelector('.lucide-ban')).toBeInTheDocument();
  fireEvent.click(disableButton);

  // 弹窗展示确认文案，且不触发详情请求、不渲染资料表单。
  expect(await screen.findByText('确认停用账号“learner”？停用后该账号无法登录，但资料保留。')).toBeInTheDocument();
  expect(getUser).not.toHaveBeenCalled();
  expect(screen.queryByText('初始密码 *')).not.toBeInTheDocument();

  // 状态变更按「启用 → 停用」同时展示当前与目标状态。
  const disableDialog = within(screen.getByRole('dialog'));
  expect(disableDialog.getAllByText('启用')).toHaveLength(1);
  expect(disableDialog.getAllByText('停用')).toHaveLength(1);

  fireEvent.click(screen.getByRole('button', { name: '确定' }));
  await waitFor(() => expect(changeUserStatus).toHaveBeenCalledWith(7, 0));
  expect(await screen.findByText('账号状态已更新。')).toBeInTheDocument();
});

it('shows the enable confirmation for a disabled account', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue([]);
  vi.spyOn(userApi, 'queryUsers').mockResolvedValue({
    list: [{ ...userRowFixture(), userStatus: 0 as const }], total: 1, pages: 1, pageNum: 1, pageSize: 20,
  });
  render(userView());

  // 当前停用，按钮文案为「启用账号」，图标表达启用动作。
  const enableButton = await screen.findByRole('button', { name: '启用账号' });
  expect(enableButton.querySelector('.lucide-circle-check')).toBeInTheDocument();
  fireEvent.click(enableButton);
  expect(await screen.findByText('确认启用账号“learner”？启用后该账号可以正常登录。')).toBeInTheDocument();

  // 状态变更按「停用 → 启用」同时展示当前与目标状态。
  const enableDialog = within(screen.getByRole('dialog'));
  expect(enableDialog.getAllByText('停用')).toHaveLength(1);
  expect(enableDialog.getAllByText('启用')).toHaveLength(1);
});

it('keeps the create dialog open with the initial password field and validation', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue([]);
  vi.spyOn(userApi, 'queryUsers').mockResolvedValue(emptyUserPage);
  const createUser = vi.spyOn(userApi, 'createUser');
  render(userView());

  fireEvent.click(await screen.findByRole('button', { name: /新增用户/ }));
  expect(await screen.findByText('初始密码 *')).toBeInTheDocument();
  // 排序号不再作为表单字段暴露，避免与列表排序语义混淆。
  expect(screen.queryByText('排序')).not.toBeInTheDocument();

  // 直接提交表单：jsdom 会因 required 拦截按钮点击，这里验证组件自身的校验分支。
  const profileForm = document.getElementById('user-profile-form');
  expect(profileForm).not.toBeNull();
  fireEvent.submit(profileForm as HTMLFormElement);
  expect(await screen.findByText('请检查账号、姓名、密码或筛选条件。')).toBeInTheDocument();
  expect(createUser).not.toHaveBeenCalled();
});

it('submits a new user through the dialog form fields', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue([]);
  vi.spyOn(userApi, 'queryUsers').mockResolvedValue(emptyUserPage);
  const createUser = vi.spyOn(userApi, 'createUser').mockResolvedValue({
    ...userRowFixture(),
    createBy: 'manager',
    updateBy: 'manager',
    createTime: '2026-12-08 00:00:00',
    updateTime: '2026-12-08 00:00:00',
  } as Awaited<ReturnType<typeof userApi.createUser>>);
  render(userView());

  fireEvent.click(await screen.findByRole('button', { name: /新增用户/ }));

  // 表单内 label 包裹输入框，可按标签名定位；筛选区也有同名标签，限定在弹窗表单内。
  const profileForm = document.getElementById('user-profile-form') as HTMLFormElement;
  const profileFields = within(profileForm);
  fireEvent.change(await profileFields.findByLabelText('登录账号 *'), { target: { value: '  newuser  ' } });
  fireEvent.change(profileFields.getByLabelText('用户姓名 *'), { target: { value: ' 新用户 ' } });
  fireEvent.change(profileFields.getByLabelText('初始密码 *'), { target: { value: 'password123' } });
  fireEvent.change(profileFields.getByLabelText('岗位'), { target: { value: '工程师' } });

  fireEvent.submit(profileForm);

  await waitFor(() => expect(createUser).toHaveBeenCalledTimes(1));
  expect(createUser).toHaveBeenCalledWith(expect.objectContaining({
    userAccount: 'newuser',
    userName: '新用户',
    userPosition: '工程师',
    userPassword: 'password123',
  }));
});
