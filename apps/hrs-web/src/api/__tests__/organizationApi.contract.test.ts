import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders, type AxiosAdapter } from 'axios';
import apiClient, { clearAllApiCache } from '@/api';
import { organizationApi } from '@/api/system/organization';
import type { OrganizationFormDef } from '@/types/systemOrganization';

vi.mock('@/components/basic/Toast/Toast', () => ({ showToast: { danger: vi.fn() } }));
const originalAdapter = apiClient.defaults.adapter;
const adapter = vi.fn<AxiosAdapter>();
const organizationQuery = { pageNum: 1, pageSize: 10, filterList: [] };
/** 组织写入字段的完整默认值，与 OrganizationFormDef 保持一致。 */
const emptyOrgFields: OrganizationFormDef = {
  parentId: 0, name: '', shortName: null, code: null, email: null, phone: null, leader: null,
  nature: null, type: null, remark: null, sort: 0, status: 1, enterpriseId: null,
};
const organizationFixture = () => ({ ...emptyOrgFields, organizationId: 7, name: '总部', ancestors: '',
  createBy: 'manager', updateBy: 'manager', createTime: '2026-11-24 00:00:00', updateTime: '2026-11-24 00:00:00', children: [] });

let responseBody: unknown;
const wrapResult = (resultData: unknown) => ({ resultCode: '200', resultMsg: '操作成功。', resultData });

beforeEach(() => {
  clearAllApiCache(); adapter.mockReset(); apiClient.defaults.adapter = adapter;
  responseBody = wrapResult({ list: [organizationFixture()], total: 1, pages: 1, pageNum: 1, pageSize: 10 });
  adapter.mockImplementation(async config => ({ data: responseBody, status: 200, statusText: 'OK', headers: {}, config }));
});
afterEach(() => { apiClient.defaults.adapter = originalAdapter; clearAllApiCache(); });

describe('organization common response contract', () => {
  it('sends POST pagination and typed filters without mainSearch or keyword', async () => {
    const filteredQuery = { ...organizationQuery, filterList: [{ fieldName: 'status' as const, comparison: 'EQUAL' as const, fieldValue: 0 as const }] };
    expect((await organizationApi.queryOrganizations(filteredQuery)).list[0].organizationId).toBe(7);
    expect(adapter.mock.calls[0][0]).toMatchObject({ method: 'post', url: '/api/system/organization/list-organization', handleErrorLocally: true });
    expect(JSON.parse(adapter.mock.calls[0][0].data)).toEqual(filteredQuery);
  });

  it('never caches detail and candidate tree reads', async () => {
    responseBody = wrapResult([organizationFixture()]);
    await organizationApi.getParentCandidates(); await organizationApi.getParentCandidates();
    responseBody = wrapResult(organizationFixture());
    await organizationApi.getOrganization(7); await organizationApi.getOrganization(7);
    expect(adapter).toHaveBeenCalledTimes(4);
    expect(adapter.mock.calls.every(([request]) => request.skipCache)).toBe(true);
  });

  it('keeps edit/delete identifiers in JSON, and validates the delete result', async () => {
    responseBody = wrapResult(organizationFixture());
    await organizationApi.editOrganization(7, { ...emptyOrgFields, name: '总部' });
    expect(adapter.mock.calls[0][0].url).toBe('/api/system/organization/edit-organization');
    expect(JSON.parse(adapter.mock.calls[0][0].data).organizationId).toBe(7);
    responseBody = wrapResult(true); await organizationApi.deleteOrganization(7);
    expect(adapter.mock.calls[1][0].url).toBe('/api/system/organization/delete-organization');
    expect(JSON.parse(adapter.mock.calls[1][0].data)).toEqual({ organizationId: 7 });
    responseBody = wrapResult(null);
    await expect(organizationApi.deleteOrganization(7)).rejects.toMatchObject({ resultCode: 'INVALID_RESPONSE' });
  });

  it('returns detail records without children and ignores their payload', async () => {
    responseBody = wrapResult(organizationFixture());
    expect(await organizationApi.getOrganization(7)).not.toHaveProperty('children');

    // 详情只描述一条记录：children 里的脏数据不参与校验，也不影响详情返回。
    responseBody = wrapResult({ ...organizationFixture(), children: [{ organizationId: 'broken', parentId: null }] });
    const orgDetailData = await organizationApi.getOrganization(7);
    expect(orgDetailData.organizationId).toBe(7);
    expect(orgDetailData).not.toHaveProperty('children');
  });

  it('still rejects a detail response missing required audit fields', async () => {
    const orgDetailWithoutCreateTime: Record<string, unknown> = { ...organizationFixture() };
    delete orgDetailWithoutCreateTime.createTime;
    responseBody = wrapResult(orgDetailWithoutCreateTime);
    await expect(organizationApi.getOrganization(7)).rejects.toMatchObject({ resultCode: 'INVALID_RESPONSE' });
  });

  it('rejects malformed pagination, duplicate nodes and broken parent links', async () => {
    for (const invalidPage of [
      { list: [], total: 1, pages: 0, pageNum: 1, pageSize: 10 },
      { list: [organizationFixture(), organizationFixture()], total: 2, pages: 1, pageNum: 1, pageSize: 10 },
      { list: [{ ...organizationFixture(), children: [{ ...organizationFixture(), organizationId: 8, parentId: 9 }] }], total: 1, pages: 1, pageNum: 1, pageSize: 10 },
    ]) {
      responseBody = wrapResult(invalidPage);
      await expect(organizationApi.queryOrganizations(organizationQuery)).rejects.toMatchObject({ resultCode: 'INVALID_RESPONSE' });
    }
  });

  it('posts tree filters and validates the returned tree', async () => {
    responseBody = wrapResult([organizationFixture()]);
    const orgTreeQuery = {
      enterpriseId: null,
      filterList: [{ fieldName: 'type' as const, comparison: 'IN' as const, fieldValue: ['group'] }],
    };
    expect((await organizationApi.queryOrganizationTree(orgTreeQuery))[0].organizationId).toBe(7);
    expect(adapter.mock.calls[0][0]).toMatchObject({
      method: 'post',
      url: '/api/system/organization/query-organization-tree',
      skipCache: true,
      handleErrorLocally: true,
    });
    // 筛选条件走请求体，多选值保持数组，不拼成逗号字符串。
    expect(JSON.parse(adapter.mock.calls[0][0].data)).toEqual(orgTreeQuery);

    // 裁剪后的树同样要满足父链与主键唯一，不能因为“已过滤”就放宽契约。
    responseBody = wrapResult([{ ...organizationFixture(), children: [{ ...organizationFixture(), organizationId: 8, parentId: 9 }] }]);
    await expect(organizationApi.queryOrganizationTree(orgTreeQuery)).rejects.toMatchObject({ resultCode: 'INVALID_RESPONSE' });
  });

  it('preserves common business/security codes from HTTP errors', async () => {
    for (const resultCode of ['HAS_CHILDREN', 'CSRF_INVALID', 'UNAUTHENTICATED']) {
      adapter.mockImplementation(async config => { throw new AxiosError('request rejected', 'ERR_BAD_REQUEST', config, undefined,
        { data: { resultCode, resultMsg: '失败', resultData: null }, status: 403, statusText: 'Forbidden', headers: new AxiosHeaders(), config }); });
      await expect(organizationApi.deleteOrganization(7)).rejects.toMatchObject({ resultCode });
    }
  });
});
