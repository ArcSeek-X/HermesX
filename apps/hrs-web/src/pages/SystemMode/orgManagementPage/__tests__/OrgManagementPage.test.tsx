/**
 * 组织管理页集成测试：查询/操作失败只通过 Toast 提示，不在页面内重复展示横幅。
 * 覆盖 Toast 重试、StrictMode 下不重复、组织树加载失败时弹窗仍可打开。
 */

import { StrictMode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { dictionaryApi } from '@/api/system/dictionary';
import { ORG_NATURE_DICT_CODE, ORG_TYPE_DICT_CODE } from '@components/common/OrgTree/config/orgTreeFilterConfig';
import { Toast, dismissAllToasts } from '@components/basic/Toast';
import { organizationApi, OrganizationApiError } from '@/api/system/organization';
import type { OrganizationFormDef } from '@/types/systemOrganization';
import OrgManagementPage from '../orgManagementPage';

/** 组织写入字段的完整默认值，与 OrganizationFormDef 保持一致。 */
const emptyOrgFields: OrganizationFormDef = {
  parentId: 0, name: '', shortName: null, code: null, email: null, phone: null, leader: null,
  nature: null, type: null, remark: null, sort: 0, status: 1, enterpriseId: null,
};

const connectionMessage = '无法读取 system 组织接口，请检查服务及路由转发。写入超时时请先重新查询核对结果，勿重复提交。';
const emptyPage = { list: [], total: 0, pages: 0, pageNum: 1, pageSize: 10 };
const organizationView = () => (
  <StrictMode>
    <MemoryRouter initialEntries={['/system/orgManagement']}>
      <OrgManagementPage />
      <Toast />
    </MemoryRouter>
  </StrictMode>
);

beforeEach(() => {
  vi.spyOn(dictionaryApi, 'queryOptionsBatchFn').mockImplementation(async codes => codes.map(dictTypeCode => {
    const isNature = dictTypeCode === ORG_NATURE_DICT_CODE;
    return {
      dictTypeCode,
      dictTypeName: isNature ? '组织性质' : '组织类型',
      state: 'ready',
      options: [{ dictLabel: isNature ? '国有独资企业' : '集团总部', dictValue: '01', sort: 1, dictTag: 'default', isDefault: false }],
    };
  }));
});

afterEach(() => {
  cleanup();
  dismissAllToasts();
  vi.restoreAllMocks();
});

it('queries and resets organization filters through the shared form', async () => {
  const queryOrganizations = vi.spyOn(organizationApi, 'queryOrganizations').mockResolvedValue(emptyPage);
  render(organizationView());

  const queryButton = screen.getByRole('button', { name: '查询' });
  await waitFor(() => expect(queryButton).toBeEnabled());
  const orgNameInput = screen.getByPlaceholderText('输入组织名称');
  fireEvent.change(orgNameInput, { target: { value: '  研发  ' } });
  fireEvent.click(screen.getByRole('button', { name: /状态/ }));
  fireEvent.click(await screen.findByRole('option', { name: '停用' }));
  expect(queryOrganizations).toHaveBeenCalledTimes(1);

  fireEvent.click(queryButton);
  await waitFor(() => expect(queryButton).toBeEnabled());
  expect(queryOrganizations).toHaveBeenLastCalledWith({
    pageNum: 1,
    pageSize: 10,
    filterList: [
      { fieldName: 'name', comparison: 'LIKE', fieldValue: '研发' },
      { fieldName: 'status', comparison: 'EQUAL', fieldValue: 0 },
    ],
  });

  fireEvent.click(screen.getByRole('button', { name: '重置' }));
  await waitFor(() => expect(queryButton).toBeEnabled());
  expect(orgNameInput).toHaveValue('');
  expect(queryOrganizations).toHaveBeenCalledTimes(3);
  expect(queryOrganizations).toHaveBeenLastCalledWith({ pageNum: 1, pageSize: 10, filterList: [] });
});

it('clears the shared filter draft and refreshes the first page after creating an organization', async () => {
  const queryOrganizations = vi.spyOn(organizationApi, 'queryOrganizations').mockResolvedValue(emptyPage);
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue([]);
  const createOrganization = vi.spyOn(organizationApi, 'createOrganization').mockResolvedValue({
    ...emptyOrgFields,
    name: '新组织',
    nature: '01',
    type: '01',
    organizationId: 7,
    ancestors: '',
    createBy: '',
    updateBy: '',
    createTime: '',
    updateTime: '',
  });
  render(organizationView());

  const queryButton = screen.getByRole('button', { name: '查询' });
  await waitFor(() => expect(queryButton).toBeEnabled());
  fireEvent.change(screen.getByPlaceholderText('输入组织名称'), { target: { value: '研发' } });
  fireEvent.click(queryButton);
  await waitFor(() => expect(queryButton).toBeEnabled());
  expect(queryOrganizations).toHaveBeenCalledTimes(2);

  fireEvent.click(screen.getByRole('button', { name: '新增组织' }));
  const editor = within(await screen.findByRole('dialog'));
  fireEvent.change(editor.getByRole('textbox', { name: /组织名称/ }), { target: { value: '新组织' } });
  const natureSelect = editor.getByRole('button', { name: /组织性质/ });
  const typeSelect = editor.getByRole('button', { name: /组织类型/ });
  await waitFor(() => expect(natureSelect).toBeEnabled());
  fireEvent.click(natureSelect);
  fireEvent.click(await screen.findByRole('option', { name: '国有独资企业' }));
  await waitFor(() => expect(typeSelect).toBeEnabled());
  fireEvent.click(typeSelect);
  fireEvent.click(await screen.findByRole('option', { name: '集团总部' }));
  fireEvent.click(editor.getByRole('button', { name: '保存组织' }));

  await screen.findByText('组织已新增。');
  expect(createOrganization).toHaveBeenCalledWith(expect.objectContaining({ nature: '01', type: '01' }));
  expect(dictionaryApi.queryOptionsBatchFn).toHaveBeenCalledWith([ORG_NATURE_DICT_CODE, ORG_TYPE_DICT_CODE]);
  expect(screen.getByPlaceholderText('输入组织名称')).toHaveValue('');
  expect(queryOrganizations).toHaveBeenCalledTimes(3);
  expect(queryOrganizations).toHaveBeenLastCalledWith({ pageNum: 1, pageSize: 10, filterList: [] });
});

it('shows a single floating error without a page banner and allows retry from the Toast', async () => {
  const queryOrganizations = vi.spyOn(organizationApi, 'queryOrganizations')
    .mockRejectedValueOnce(new OrganizationApiError('SERVICE_UNAVAILABLE', 'unavailable'))
    .mockResolvedValue(emptyPage);
  const { container, rerender } = render(organizationView());

  const errorDescription = await screen.findByText(connectionMessage);
  expect(errorDescription.closest('.hrs-toast')).not.toBeNull();
  expect(container.querySelector('main')).not.toContainElement(errorDescription);
  expect(container.querySelector('[role="alert"]')).toBeNull();
  expect(document.querySelectorAll('.hrs-toast')).toHaveLength(1);

  // StrictMode 重渲染不应重复弹 Toast，也不应重复发起查询
  rerender(organizationView());
  expect(document.querySelectorAll('.hrs-toast')).toHaveLength(1);
  expect(queryOrganizations).toHaveBeenCalledTimes(1);

  // 点击 Toast 重试后错误消失，回到空数据状态
  fireEvent.click(screen.getByRole('button', { name: '重试' }));
  await screen.findByText('暂无数据');
  expect(queryOrganizations).toHaveBeenCalledTimes(2);
  expect(document.querySelectorAll('.hrs-toast')).toHaveLength(0);
});

it('opens the editor even when the organization tree cannot be loaded', async () => {
  vi.spyOn(organizationApi, 'queryOrganizations').mockResolvedValue(emptyPage);
  // 上级组织候选改由弹窗内的 OrgTreeSelect 自行请求；失败时在弹层内提示重试，不应阻断弹窗打开。
  vi.spyOn(organizationApi, 'getParentCandidates')
    .mockRejectedValue(new OrganizationApiError('SERVICE_UNAVAILABLE', 'unavailable'));
  render(organizationView());
  await screen.findByText('暂无数据');

  fireEvent.click(screen.getByRole('button', { name: '新增组织' }));
  const editor = within(await screen.findByRole('dialog'));
  expect(editor.getByRole('button', { name: /上级组织/ })).toBeInTheDocument();
  expect(document.querySelectorAll('.hrs-toast')).toHaveLength(0);
});

it('disables the edited organization and other enterprises as parent candidates', async () => {
  const rootOrg = { ...emptyOrgFields, organizationId: 1, name: '总部', enterpriseId: 100,
    ancestors: '', createBy: '', updateBy: '', createTime: '', updateTime: '', children: [] };
  const editedOrg = { ...emptyOrgFields, organizationId: 2, name: '研发中心', enterpriseId: 100,
    ancestors: '1', createBy: '', updateBy: '', createTime: '', updateTime: '', children: [] };
  const otherEnterpriseOrg = { ...emptyOrgFields, organizationId: 4, name: '外部集团', enterpriseId: 200,
    ancestors: '', createBy: '', updateBy: '', createTime: '', updateTime: '', children: [] };
  vi.spyOn(organizationApi, 'queryOrganizations')
    .mockResolvedValue({ list: [rootOrg, editedOrg, otherEnterpriseOrg], total: 3, pages: 1, pageNum: 1, pageSize: 10 });
  vi.spyOn(organizationApi, 'getOrganization').mockResolvedValue({ ...editedOrg, parentId: 1 });
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue([rootOrg, editedOrg, otherEnterpriseOrg]);
  render(organizationView());

  // 三个根节点各有一个编辑入口，第二个是要编辑的「研发中心」。
  const editButtons = await screen.findAllByRole('button', { name: '编辑组织' });
  fireEvent.click(editButtons[1]);
  const editor = within(await screen.findByRole('dialog'));
  fireEvent.click(editor.getByRole('button', { name: /上级组织/ }));

  // 同企业的其它节点可选；自身与非同企业节点标记为不可选。
  expect(await screen.findByRole('row', { name: '总部' })).not.toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByRole('row', { name: '研发中心' })).toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByRole('row', { name: '外部集团' })).toHaveAttribute('aria-disabled', 'true');
});

it('displays organization labels and clears one dictionary field while retaining an old code', async () => {
  const organization = { ...emptyOrgFields, organizationId: 9, name: '测试组织', nature: 'legacy-nature', type: '01',
    ancestors: '', createBy: '', updateBy: '', createTime: '', updateTime: '', children: [] };
  vi.spyOn(organizationApi, 'queryOrganizations').mockResolvedValue({ ...emptyPage, list: [organization], total: 1, pages: 1 });
  vi.spyOn(organizationApi, 'getOrganization').mockResolvedValue(organization);
  vi.spyOn(organizationApi, 'getParentCandidates').mockResolvedValue([]);
  const editOrganization = vi.spyOn(organizationApi, 'editOrganization').mockResolvedValue({ ...organization, type: null });
  render(organizationView());

  // 页头筛选下拉内部有隐藏原生 select，选项文案与表格单元格重名，只在表格行内断言
  const orgRow = within(await screen.findByRole('row', { name: /测试组织/ }));
  expect(orgRow.getByText('集团总部')).toBeInTheDocument();
  expect(orgRow.getByText('legacy-nature')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '编辑组织' }));
  const editor = within(await screen.findByRole('dialog'));
  // 字典请求完成会替换历史值节点；在同一次重试中查询并断言，避免持有旧 DOM。
  await waitFor(() => expect(editor.getByText(/legacy-nature/)).toBeInTheDocument());
  fireEvent.click(editor.getByRole('button', { name: '组织类型 · 清除' }));
  fireEvent.click(editor.getByRole('button', { name: '保存组织' }));
  await waitFor(() => expect(editOrganization).toHaveBeenCalledWith(9,
    expect.objectContaining({ nature: 'legacy-nature', type: null })));
});
