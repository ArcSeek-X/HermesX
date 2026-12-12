import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AxiosAdapter } from 'axios';
import apiClient, { clearAllApiCache } from '@/api';
import { UserApiError, userApi } from '@/api/system/userManagement';
import type { UserDetailDef, UserQueryDef, UserRowDef, UserWriteDef } from '@/types/systemUser';

vi.mock('@/components/basic/Toast/Toast', () => ({ showToast: { danger: vi.fn() } }));
const originalAdapter = apiClient.defaults.adapter;
const adapter = vi.fn<AxiosAdapter>();

const userQuery: UserQueryDef = { pageNum: 1, pageSize: 20, filterList: [] };

const userRowFixture = (): UserRowDef => ({
  userId: 7,
  userAccount: 'learner',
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

const userDetailFixture = (): UserDetailDef => ({
  ...userRowFixture(),
  createBy: 'manager',
  updateBy: 'manager',
  createTime: '2026-12-08 00:00:00',
  updateTime: '2026-12-08 00:00:00',
});

const wrapResult = (resultData: unknown) => ({ resultCode: '200', resultMsg: '操作成功。', resultData });

/** 新增/编辑请求体的完整可写字段，测试只需要最小的合法取值。 */
const userWriteFixture = (): UserWriteDef => ({
  userAccount: 'learner',
  userName: '学习用户',
  userNickname: null,
  userPhone: null,
  userEmail: null,
  userAvatar: null,
  userSex: null,
  userAge: null,
  organizationId: null,
  userPosition: null,
  userJob: null,
  userEmploymentState: 1,
  userStatus: 1,
  userOrder: 0,
  userRemark: null,
});

let responseBody: unknown;
beforeEach(() => {
  clearAllApiCache();
  adapter.mockReset();
  apiClient.defaults.adapter = adapter;
  responseBody = wrapResult({ list: [userRowFixture()], total: 1, pages: 1, pageNum: 1, pageSize: 20 });
  adapter.mockImplementation(async config => ({ data: responseBody, status: 200, statusText: 'OK', headers: {}, config }));
});
afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
  clearAllApiCache();
});

describe('user management API contract', () => {
  it('posts pagination and typed filters to the action-style list endpoint', async () => {
    const filteredQuery: UserQueryDef = {
      ...userQuery,
      filterList: [
        { fieldName: 'organizationId', comparison: 'EQUAL', fieldValue: 42 },
        { fieldName: 'includeDescendants', comparison: 'EQUAL', fieldValue: true },
      ],
    };
    const userPageData = await userApi.queryUsers(filteredQuery);
    expect(userPageData.list[0].userId).toBe(7);
    expect(adapter.mock.calls[0][0]).toMatchObject({
      method: 'post',
      url: '/api/system/user/list-user',
      handleErrorLocally: true,
      skipCache: true,
    });
    expect(JSON.parse(String(adapter.mock.calls[0][0].data))).toEqual(filteredQuery);
  });

  it('never caches detail reads', async () => {
    responseBody = wrapResult(userDetailFixture());
    await userApi.getUser(7);
    await userApi.getUser(7);
    expect(adapter).toHaveBeenCalledTimes(2);
    expect(adapter.mock.calls.every(([request]) => request.skipCache)).toBe(true);
    expect(adapter.mock.calls[0][0].url).toBe('/api/system/user/detail-user/7');
  });

  it('sends create payload with the initial password and no enterprise id', async () => {
    responseBody = wrapResult(userDetailFixture());
    await userApi.createUser({ ...userWriteFixture(), userPassword: 'learning-secret' });
    expect(adapter.mock.calls[0][0].url).toBe('/api/system/user/add-user');
    const createPayloadData = JSON.parse(String(adapter.mock.calls[0][0].data));
    expect(createPayloadData.userPassword).toBe('learning-secret');
    expect(createPayloadData).not.toHaveProperty('enterpriseId');
    expect(createPayloadData).not.toHaveProperty('userCertificateType');
  });

  it('keeps the edit identifier in the JSON body and validates the delete result', async () => {
    responseBody = wrapResult(userDetailFixture());
    await userApi.editUser(7, userWriteFixture());
    expect(adapter.mock.calls[0][0].url).toBe('/api/system/user/edit-user');
    expect(JSON.parse(String(adapter.mock.calls[0][0].data)).userId).toBe(7);

    responseBody = wrapResult(true);
    await userApi.deleteUser(7);
    expect(adapter.mock.calls[1][0].url).toBe('/api/system/user/delete-user');
    expect(JSON.parse(String(adapter.mock.calls[1][0].data))).toEqual({ userId: 7 });

    responseBody = wrapResult(null);
    await expect(userApi.deleteUser(7)).rejects.toMatchObject({ resultCode: 'INVALID_RESPONSE' });
  });

  it('rejects malformed pagination and invalid row fields', async () => {
    for (const invalidUserPageData of [
      // pages 与 total/pageSize 不自洽
      { list: [], total: 1, pages: 0, pageNum: 1, pageSize: 20 },
      // 回显页码与请求不一致
      { list: [], total: 0, pages: 0, pageNum: 2, pageSize: 20 },
      // 行数超过 total
      { list: [userRowFixture(), userRowFixture()], total: 1, pages: 1, pageNum: 1, pageSize: 20 },
      // 状态越界
      { list: [{ ...userRowFixture(), userStatus: 2 }], total: 1, pages: 1, pageNum: 1, pageSize: 20 },
      // 主键不是正整数
      { list: [{ ...userRowFixture(), userId: 0 }], total: 1, pages: 1, pageNum: 1, pageSize: 20 },
      // 缺少必填文本
      { list: [{ ...userRowFixture(), userName: '' }], total: 1, pages: 1, pageNum: 1, pageSize: 20 },
    ]) {
      responseBody = wrapResult(invalidUserPageData);
      await expect(userApi.queryUsers(userQuery)).rejects.toMatchObject({ resultCode: 'INVALID_RESPONSE' });
    }
    responseBody = wrapResult([userRowFixture()]);
    await expect(userApi.queryUsers(userQuery)).rejects.toMatchObject({ resultCode: 'INVALID_RESPONSE' });
  });

  it('preserves business codes and falls back to SERVICE_UNAVAILABLE', async () => {
    adapter.mockImplementationOnce(async config => ({
      data: { resultCode: 'USERNAME_EXISTS', resultMsg: '登录账号已存在。', resultData: null },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }));
    await expect(userApi.createUser({
      ...userWriteFixture(), userPassword: 'learning-secret',
    })).rejects.toMatchObject({ resultCode: 'USERNAME_EXISTS' });
    expect(UserApiError).toBeDefined();

    adapter.mockImplementationOnce(async () => {
      throw new Error('network down');
    });
    await expect(userApi.getUser(7)).rejects.toMatchObject({ resultCode: 'SERVICE_UNAVAILABLE' });
  });

  it('rejects detail responses with malicious or malformed audit fields', async () => {
    responseBody = wrapResult({ ...userDetailFixture(), createTime: 12345 });
    await expect(userApi.getUser(7)).rejects.toMatchObject({ resultCode: 'INVALID_RESPONSE' });
    responseBody = wrapResult({ ...userDetailFixture(), userAge: 999 });
    await expect(userApi.getUser(7)).rejects.toMatchObject({ resultCode: 'INVALID_RESPONSE' });
    responseBody = wrapResult({ ...userDetailFixture(), userPassword: 'leaked-hash' });
    // 详情契约不包含密码字段，额外字段不得被当作列表数据透出。
    expect((await userApi.getUser(7)) as unknown as Record<string, unknown>).not.toHaveProperty('userPassword');
  });
});
