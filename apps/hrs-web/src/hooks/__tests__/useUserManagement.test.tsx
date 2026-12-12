/**
 * @file useUserManagement.test.tsx
 * @description 覆盖组织条件合并、迟到响应、写入互斥与保存后刷新失败；HTTP/SQLite 另有 Java 集成测试。
 * @author Lensgcx (GaoCangxiong)
 */
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { userApi } from '@/api/system/userManagement';
import { useUserManagement } from '../pages/System/useUserManagement';
import type { UserPageDef, UserRowDef, UserDetailDef } from '@/types/systemUser';

vi.mock('@/api/system/userManagement', () => ({
  userApi: {
    queryUsers: vi.fn(),
    getUser: vi.fn(),
    createUser: vi.fn(),
    editUser: vi.fn(),
    changeUserStatus: vi.fn(),
    deleteUser: vi.fn(),
  },
}));

/** 独立分页响应：total 用于识别响应来源。 */
const createUserPageFn = (userTotalCode = 0): UserPageDef => ({
  list: [], total: userTotalCode, pages: userTotalCode ? 1 : 0, pageNum: 1, pageSize: 20,
});

const userRowFixture = (userId: number): UserRowDef => ({
  userId,
  userAccount: `user-${userId}`,
  userName: '学习用户',
  userNickname: null,
  userPhone: null,
  userEmail: null,
  userAvatar: null,
  userSex: null,
  userAge: null,
  userCertificateType: null,
  userCertificateNumber: null,
  organizationId: 42,
  organizationName: '总部',
  enterpriseId: 100,
  userPosition: null,
  userJob: null,
  userEmploymentState: 1,
  userStatus: 1,
  userOrder: 0,
  userRemark: null,
});

const userDetailFixture = (userId: number): UserDetailDef => ({
  ...userRowFixture(userId),
  createBy: 'manager',
  updateBy: 'manager',
  createTime: '2026-12-08 00:00:00',
  updateTime: '2026-12-08 00:00:00',
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(userApi.queryUsers).mockResolvedValue(createUserPageFn());
});

describe('useUserManagement', () => {
  it('merges the organization selection into filterList and resets to page 1', async () => {
    const { result } = renderHook(() => useUserManagement());
    await waitFor(() => expect(userApi.queryUsers).toHaveBeenCalledOnce());

    act(() => result.current.queryUserTableFn([
      { fieldName: 'userStatus', comparison: 'EQUAL', fieldValue: 1 },
    ]));
    await waitFor(() => expect(userApi.queryUsers).toHaveBeenLastCalledWith({
      pageNum: 1,
      pageSize: 20,
      filterList: [{ fieldName: 'userStatus', comparison: 'EQUAL', fieldValue: 1 }],
    }));

    // 选中组织并包含下级：组织条件追加在页面自有条件之后。
    act(() => result.current.changeUserOrganizationSelectionFn({
      organizationId: 42, includeDescendants: true,
    }));
    await waitFor(() => expect(userApi.queryUsers).toHaveBeenLastCalledWith({
      pageNum: 1,
      pageSize: 20,
      filterList: [
        { fieldName: 'userStatus', comparison: 'EQUAL', fieldValue: 1 },
        { fieldName: 'organizationId', comparison: 'EQUAL', fieldValue: 42 },
        { fieldName: 'includeDescendants', comparison: 'EQUAL', fieldValue: true },
      ],
    }));

    // 回到「全部组织」移除组织与下级条件。
    act(() => result.current.changeUserOrganizationSelectionFn({
      organizationId: null, includeDescendants: false,
    }));
    await waitFor(() => expect(userApi.queryUsers).toHaveBeenLastCalledWith({
      pageNum: 1,
      pageSize: 20,
      filterList: [{ fieldName: 'userStatus', comparison: 'EQUAL', fieldValue: 1 }],
    }));
  });

  it('ignores stale responses after organization changes', async () => {
    let resolveStaleFn!: (userPageData: UserPageDef) => void;
    vi.mocked(userApi.queryUsers)
      .mockImplementationOnce(() => new Promise(userResolveFn => { resolveStaleFn = userResolveFn; }))
      .mockResolvedValue(createUserPageFn(5));

    const { result } = renderHook(() => useUserManagement());
    await waitFor(() => expect(userApi.queryUsers).toHaveBeenCalledOnce());

    act(() => result.current.changeUserOrganizationSelectionFn({ organizationId: 42, includeDescendants: false }));
    await waitFor(() => expect(result.current.userTableData.total).toBe(5));

    // 旧请求迟到不能覆盖当前表格。
    await act(async () => resolveStaleFn(createUserPageFn(9)));
    expect(result.current.userTableData.total).toBe(5);
  });

  it('prevents duplicate writes and reports refresh failure after successful creation', async () => {
    vi.mocked(userApi.createUser).mockResolvedValue(userDetailFixture(1));
    const { result } = renderHook(() => useUserManagement());
    await waitFor(() => expect(result.current.isUserFetchingState).toBe(false));

    // 未打开弹窗时提交应被忽略。
    await act(async () => { await result.current.submitUserFormFn({ ...userDetailFixture(1) } as never, 'learning-secret'); });
    expect(userApi.createUser).not.toHaveBeenCalled();

    act(() => { void result.current.openUserEditorDialogFn(); });
    await waitFor(() => expect(result.current.userEditorDialogData).not.toBeNull());

    // 写成功但刷新失败：只提示刷新失败，不重放创建请求。
    vi.mocked(userApi.queryUsers).mockRejectedValue(new Error('refresh down'));
    await act(async () => {
      await result.current.submitUserFormFn(
        { ...userDetailFixture(1) } as never,
        'learning-secret',
      );
    });
    expect(userApi.createUser).toHaveBeenCalledOnce();
    expect(result.current.userActionFeedbackCode).toBe('savedRefreshFailed');
  });

  it('rejects creation without an initial password', async () => {
    const { result } = renderHook(() => useUserManagement());
    await waitFor(() => expect(result.current.isUserFetchingState).toBe(false));

    act(() => { void result.current.openUserEditorDialogFn(); });
    await waitFor(() => expect(result.current.userEditorDialogData).not.toBeNull());

    // 新增缺少初始密码时不发请求，避免服务端返回 400 后草稿丢失。
    await act(async () => { await result.current.submitUserFormFn({ ...userDetailFixture(1) } as never); });
    expect(userApi.createUser).not.toHaveBeenCalled();
  });

  it('toggles account status through the dedicated endpoint without opening the editor', async () => {
    vi.mocked(userApi.changeUserStatus).mockResolvedValue(userDetailFixture(7));
    const { result } = renderHook(() => useUserManagement());
    await waitFor(() => expect(result.current.isUserFetchingState).toBe(false));

    // 打开启停确认框不应触发详情请求，也不应打开资料编辑弹窗。
    act(() => result.current.openUserStatusDialogFn(userRowFixture(7)));
    expect(result.current.userStatusDialogData?.userId).toBe(7);
    expect(result.current.userEditorDialogData).toBeNull();
    expect(userApi.getUser).not.toHaveBeenCalled();

    await act(async () => { await result.current.confirmUserStatusChangeFn(); });
    // 当前启用（1）→ 目标停用（0）。
    expect(userApi.changeUserStatus).toHaveBeenCalledWith(7, 0);
    expect(result.current.userStatusDialogData).toBeNull();
    expect(result.current.userActionFeedbackCode).toBe('statusChanged');
  });

  it('enables a disabled account and reports refresh failure separately', async () => {
    vi.mocked(userApi.changeUserStatus).mockResolvedValue(userDetailFixture(8));
    const { result } = renderHook(() => useUserManagement());
    await waitFor(() => expect(result.current.isUserFetchingState).toBe(false));

    // 当前停用（0）→ 目标启用（1）。
    act(() => result.current.openUserStatusDialogFn({ ...userRowFixture(8), userStatus: 0 }));
    vi.mocked(userApi.queryUsers).mockRejectedValue(new Error('refresh down'));
    await act(async () => { await result.current.confirmUserStatusChangeFn(); });
    expect(userApi.changeUserStatus).toHaveBeenCalledWith(8, 1);
    expect(result.current.userActionFeedbackCode).toBe('savedRefreshFailed');
  });
});
