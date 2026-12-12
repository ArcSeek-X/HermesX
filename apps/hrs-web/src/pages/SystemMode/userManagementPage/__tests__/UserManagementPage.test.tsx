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
import type { OrganizationTreeItemDef } from '@/types/systemOrganization';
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

it('defaults to including descendants before a real organization is selected', async () => {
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
    status: 1 as const,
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

  // 初始停在虚拟根「全部组织」，「包含下级」默认为已勾选且可操作。
  fireEvent.click(await screen.findByRole('button', { name: '筛选选项' }));
  const includeDescendantsCheckbox = await screen.findByRole('checkbox', { name: '包含下级' });
  expect(includeDescendantsCheckbox).toBeEnabled();
  expect(includeDescendantsCheckbox).toBeChecked();

  // 未选真实组织时不提交组织条件，仍是没有 organizationId 的全量查询。
  await waitFor(() => expect(queryUsers).toHaveBeenLastCalledWith({
    pageNum: 1,
    pageSize: 20,
    filterList: [],
  }));

  // 选中真实组织后把默认的包含下级一并提交。
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
  fireEvent.click(await screen.findByRole('row', { name: '总部' }));
  await waitFor(() => expect(queryUsers).toHaveBeenLastCalledWith({
    pageNum: 1,
    pageSize: 20,
    filterList: [
      { fieldName: 'organizationId', comparison: 'EQUAL', fieldValue: 42 },
      { fieldName: 'includeDescendants', comparison: 'EQUAL', fieldValue: true },
    ],
  }));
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
    status: 1 as const,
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
  // 默认包含下级，选中组织即携带 includeDescendants 条件。
  await waitFor(() => expect(queryUsers).toHaveBeenLastCalledWith({
    pageNum: 1,
    pageSize: 20,
    filterList: [
      { fieldName: 'organizationId', comparison: 'EQUAL', fieldValue: 42 },
      { fieldName: 'includeDescendants', comparison: 'EQUAL', fieldValue: true },
    ],
  }));

  // 筛选弹层打开后，树被标记为 aria-hidden，因此先选组织再操作开关。
  fireEvent.click(screen.getByRole('button', { name: '筛选选项' }));
  fireEvent.click(await screen.findByRole('checkbox', { name: '包含下级' }));
  await waitFor(() => expect(queryUsers).toHaveBeenLastCalledWith({
    pageNum: 1,
    pageSize: 20,
    filterList: [{ fieldName: 'organizationId', comparison: 'EQUAL', fieldValue: 42 }],
  }));
});

it('filters the organization tree without touching the user list conditions', async () => {
  const orgTreeFixture = {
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
    status: 1 as const,
    enterpriseId: null,
    ancestors: '',
    createBy: 'manager',
    updateBy: 'manager',
    createTime: '2026-12-08 00:00:00',
    updateTime: '2026-12-08 00:00:00',
    children: [],
  };
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue([orgTreeFixture]);
  vi.spyOn(organizationApi, 'queryOrganizationTree').mockResolvedValue([orgTreeFixture]);
  const queryUsers = vi.spyOn(userApi, 'queryUsers').mockResolvedValue(emptyUserPage);
  render(userView());

  // 首屏是无条件请求，走 GET 候选树接口。
  await waitFor(() => expect(queryUsers).toHaveBeenLastCalledWith({
    pageNum: 1, pageSize: 20, filterList: [],
  }));

  fireEvent.click(await screen.findByRole('button', { name: '筛选选项' }));
  // 条件先落到面板草稿，点「查询」后才下推给树接口。
  fireEvent.click(await screen.findByRole('radio', { name: '停用' }));
  expect(organizationApi.queryOrganizationTree).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: '查询' }));

  // 树筛选只重新请求树，不改变右侧列表条件。
  await waitFor(() => expect(organizationApi.queryOrganizationTree).toHaveBeenCalledWith({
    enterpriseId: null,
    filterList: [{ fieldName: 'status', comparison: 'EQUAL', fieldValue: 0 }],
  }));
  expect(queryUsers).toHaveBeenLastCalledWith({ pageNum: 1, pageSize: 20, filterList: [] });

  // 有筛选条件时树上方给出内联提示，避免把裁剪后的树当成组织全集。
  expect(await screen.findByText('组织树已筛选')).toBeInTheDocument();
  expect(screen.getByText('仅显示匹配筛选条件的组织')).toBeInTheDocument();
});

it('hides the filtered hint once the tree filters are reset', async () => {
  const orgTreeFixture = orgNodeFixture(42, '总部', 0);
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue([orgTreeFixture]);
  vi.spyOn(organizationApi, 'queryOrganizationTree').mockResolvedValue([orgTreeFixture]);
  vi.spyOn(userApi, 'queryUsers').mockResolvedValue(emptyUserPage);
  render(userView());

  const filteredHintTitleText = '组织树已筛选';
  expect(screen.queryByText(filteredHintTitleText)).not.toBeInTheDocument();

  fireEvent.click(await screen.findByRole('button', { name: '筛选选项' }));
  fireEvent.click(await screen.findByRole('radio', { name: '停用' }));
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  expect(await screen.findByText(filteredHintTitleText)).toBeInTheDocument();

  // 「重置」清空条件并立即重查，提示随之消失。
  fireEvent.click(screen.getByRole('button', { name: '筛选选项' }));
  fireEvent.click(await screen.findByRole('button', { name: '重置' }));
  await waitFor(() => expect(screen.queryByText(filteredHintTitleText)).not.toBeInTheDocument());
});

/**
 * 组织树节点夹具：按真实层级 集团 > 研发中心 > 数据分析部 > 行情分析组 构造，
 * 用于验证筛选后选中项的保留与回落。
 */
const orgNodeFixture = (
  organizationId: number,
  name: string,
  parentId: number,
  children: OrganizationTreeItemDef[] = [],
): OrganizationTreeItemDef => ({
  organizationId,
  parentId,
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
  status: 1 as const,
  enterpriseId: null,
  ancestors: '',
  createBy: 'manager',
  updateBy: 'manager',
  createTime: '2026-12-08 00:00:00',
  updateTime: '2026-12-08 00:00:00',
  children,
});

/** 二层组织树：集团链下挂到行情分析组，另有一个华东分部作为对照分支。 */
const deepOrgTreeFixture = () => [
  orgNodeFixture(1, '集团', 0, [
    orgNodeFixture(14, '研发中心', 1, [
      orgNodeFixture(28, '数据分析部', 14, [orgNodeFixture(35, '行情分析组', 28)]),
    ]),
  ]),
  orgNodeFixture(2, '华东分部', 0),
];

/** 按节点文案取树行；也是展开祖先时定位 chevron 的入口。 */
function findOrgRowFn(rowLabel: string): HTMLElement {
  const orgRowData = [...document.querySelectorAll('[role="row"]')]
    .find(orgRowDetail => orgRowDetail.getAttribute('aria-label') === rowLabel);
  if (!orgRowData) throw new Error(`找不到组织节点：${rowLabel}`);
  return orgRowData as HTMLElement;
}

/** 展开节点；已展开时不重复点击，避免把层级折叠回去。 */
function expandOrgRowFn(rowLabel: string) {
  const orgRowData = findOrgRowFn(rowLabel);
  if (orgRowData.getAttribute('aria-expanded') === 'true') return;
  const orgChevronData = orgRowData.querySelector('button[slot="chevron"]');
  if (!orgChevronData) throw new Error(`组织节点不可展开：${rowLabel}`);
  fireEvent.click(orgChevronData);
}

/** 当前树中标记为选中的节点文案。 */
function selectedOrgRowLabelsFn(): (string | null)[] {
  return [...document.querySelectorAll('[role="row"][data-selected="true"]')]
    .map(orgRowData => orgRowData.getAttribute('aria-label'));
}

it('keeps the selected organization when the filtered tree still contains it', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(deepOrgTreeFixture());
  const queryOrganizationTree = vi.spyOn(organizationApi, 'queryOrganizationTree')
    .mockResolvedValue(deepOrgTreeFixture());
  const queryUsers = vi.spyOn(userApi, 'queryUsers').mockResolvedValue(emptyUserPage);
  render(userView());

  await waitFor(() => expect(queryUsers).toHaveBeenCalled());
  for (const orgName of ['研发中心', '数据分析部']) expandOrgRowFn(orgName);
  fireEvent.click(await screen.findByRole('row', { name: '行情分析组' }));
  await waitFor(() => expect(queryUsers).toHaveBeenLastCalledWith({
    pageNum: 1,
    pageSize: 20,
    filterList: [
      { fieldName: 'organizationId', comparison: 'EQUAL', fieldValue: 35 },
      { fieldName: 'includeDescendants', comparison: 'EQUAL', fieldValue: true },
    ],
  }));

  // 筛选后服务端仍保留该组织的祖先链，选中项与右侧列表条件都不能被改写。
  fireEvent.click(screen.getByRole('button', { name: '筛选选项' }));
  fireEvent.click(await screen.findByRole('radio', { name: '停用' }));
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  await waitFor(() => expect(queryOrganizationTree).toHaveBeenCalled());

  await waitFor(() => expect(selectedOrgRowLabelsFn()).toEqual(['行情分析组']));
  expect(queryUsers).toHaveBeenLastCalledWith({
    pageNum: 1,
    pageSize: 20,
    filterList: [
      { fieldName: 'organizationId', comparison: 'EQUAL', fieldValue: 35 },
      { fieldName: 'includeDescendants', comparison: 'EQUAL', fieldValue: true },
    ],
  });
});

it('falls back to all organizations when the filtered tree drops the selected one', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(deepOrgTreeFixture());
  const queryOrganizationTree = vi.spyOn(organizationApi, 'queryOrganizationTree')
    .mockResolvedValue(deepOrgTreeFixture());
  const queryUsers = vi.spyOn(userApi, 'queryUsers').mockResolvedValue(emptyUserPage);
  render(userView());

  await waitFor(() => expect(queryUsers).toHaveBeenCalled());
  for (const orgName of ['研发中心', '数据分析部']) expandOrgRowFn(orgName);
  fireEvent.click(await screen.findByRole('row', { name: '行情分析组' }));
  await waitFor(() => expect(queryUsers).toHaveBeenLastCalledWith({
    pageNum: 1,
    pageSize: 20,
    filterList: [
      { fieldName: 'organizationId', comparison: 'EQUAL', fieldValue: 35 },
      { fieldName: 'includeDescendants', comparison: 'EQUAL', fieldValue: true },
    ],
  }));

  // 筛选后选中组织整条链都被排除：只能回落到「全部组织」，右侧列表同步去掉组织条件。
  queryOrganizationTree.mockResolvedValue([orgNodeFixture(2, '华东分部', 0)]);
  fireEvent.click(screen.getByRole('button', { name: '筛选选项' }));
  fireEvent.click(await screen.findByRole('radio', { name: '停用' }));
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  await waitFor(() => expect(queryOrganizationTree).toHaveBeenCalled());

  await waitFor(() => expect(selectedOrgRowLabelsFn()).toEqual(['全部组织']));
  expect(queryUsers).toHaveBeenLastCalledWith({ pageNum: 1, pageSize: 20, filterList: [] });
});

it('keeps the all-organizations root selectable when filtering leaves a single root', async () => {
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue(deepOrgTreeFixture());
  const queryOrganizationTree = vi.spyOn(organizationApi, 'queryOrganizationTree')
    .mockResolvedValue(deepOrgTreeFixture());
  const queryUsers = vi.spyOn(userApi, 'queryUsers').mockResolvedValue(emptyUserPage);
  render(userView());

  await waitFor(() => expect(queryUsers).toHaveBeenCalled());

  // 只剩一个真实根节点时虚拟根仍需保留，否则「全部组织」无法再被选中。
  queryOrganizationTree.mockResolvedValue([orgNodeFixture(1, '集团', 0)]);
  fireEvent.click(screen.getByRole('button', { name: '筛选选项' }));
  fireEvent.click(await screen.findByRole('radio', { name: '停用' }));
  fireEvent.click(screen.getByRole('button', { name: '查询' }));
  await waitFor(() => expect(queryOrganizationTree).toHaveBeenCalled());

  await waitFor(() => expect(selectedOrgRowLabelsFn()).toEqual(['全部组织']));
  expect(screen.getByRole('row', { name: '全部组织' })).toBeInTheDocument();
  expect(queryUsers).toHaveBeenLastCalledWith({ pageNum: 1, pageSize: 20, filterList: [] });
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
