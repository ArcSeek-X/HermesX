/**
 * @file useOrgTreeSelect.test.tsx
 * @description 覆盖组织树节点禁用规则、受控/非受控选中、并发请求去重与失败重试。
 * @author Lensgcx (GaoCangxiong)
 */

import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { organizationApi } from '@/api/system/organization';
import type { OrganizationTreeItemDef } from '@/types/systemOrganization';
import { useOrgTreeSelect } from '../useOrgTreeSelect';

vi.mock('@/api/system/organization', () => ({
  organizationApi: { getParentCandidates: vi.fn() },
}));

/**
 * 构造完整组织节点，只关心主键、名称、状态与层级。
 * @param organizationId - 组织主键
 * @param name - 组织名称
 * @param children - 子组织
 * @param status - 启用状态
 * @returns 可直接作为接口返回值的组织节点
 */
function organizationNodeFixture(
  organizationId: number,
  name: string,
  children: OrganizationTreeItemDef[] = [],
  status: 0 | 1 = 1,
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
    status,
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
    organizationNodeFixture(3, '已停用分部', [], 0),
  ]),
];

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(organizationApi.getParentCandidates).mockResolvedValue(organizationTreeFixture());
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useOrgTreeSelect', () => {
  it('marks nodes rejected by isNodeDisabledFn as disabled without hiding them', async () => {
    const { result } = renderHook(() => useOrgTreeSelect({
      isNodeDisabledFn: organizationNodeData => organizationNodeData.status !== 1,
    }));
    await waitFor(() => expect(result.current.orgLoadStateCode).toBe('ready'));

    const [organizationRootData] = result.current.orgTreeNodesData;
    // 停用节点保留在树中，但标记为不可选，旧归属仍能显示。
    expect(organizationRootData.children?.map(organizationNodeData => organizationNodeData.isDisabled))
      .toEqual([undefined, true]);
  });

  it('notifies the selected ids and node snapshots for uncontrolled selection', async () => {
    const changeFn = vi.fn();
    const { result } = renderHook(() => useOrgTreeSelect({
      onChange: changeFn,
    }));
    await waitFor(() => expect(result.current.orgLoadStateCode).toBe('ready'));

    act(() => result.current.changeOrgIdsFn([2, 3]));

    expect(changeFn).toHaveBeenCalledWith(
      [2, 3],
      // 一次新增两个节点，无法确定唯一的当前节点。
      null,
      [
        expect.objectContaining({ organizationId: 2, name: '研发中心' }),
        expect.objectContaining({ organizationId: 3, name: '已停用分部' }),
      ],
      false,
    );
    expect(result.current.orgFirstSelectedNameMsg).toBe('研发中心');
    expect(result.current.restSelectedCountData).toBe(1);
  });

  it('ignores selection changes when disabled and keeps controlled value authoritative', async () => {
    const changeFn = vi.fn();
    const { result, rerender } = renderHook(
      ({ isDisabled }) => useOrgTreeSelect({ isDisabled, value: 1, onChange: changeFn }),
      { initialProps: { isDisabled: true } },
    );
    await waitFor(() => expect(result.current.orgLoadStateCode).toBe('ready'));

    // 禁用时即使下游触发变化也不得回传。
    act(() => result.current.changeOrgIdsFn([2]));
    expect(changeFn).not.toHaveBeenCalled();

    rerender({ isDisabled: false });
    act(() => result.current.changeOrgIdsFn([2]));
    expect(changeFn).toHaveBeenCalledWith(
      [2],
      expect.objectContaining({ organizationId: 2 }),
      [expect.objectContaining({ organizationId: 2 })],
      false,
    );
    // 受控值由调用方决定，内部不接管。
    expect(result.current.orgSelectedKeysData.has(1)).toBe(true);
  });

  it('keeps controlled selection references stable when the value array is recreated with the same ids', async () => {
    const { result, rerender } = renderHook(
      ({ organizationIdsData }) => useOrgTreeSelect({ value: organizationIdsData }),
      { initialProps: { organizationIdsData: [2] } },
    );
    await waitFor(() => expect(result.current.orgLoadStateCode).toBe('ready'));

    const selectedKeysBeforeData = result.current.orgSelectedKeysData;
    const changeCheckedBeforeFn = result.current.changeOrgCheckedKeysFn;
    rerender({ organizationIdsData: [2] });

    // 父级重渲染传入新的 [] 字面量时，未变化的实例不应重建选中集合与回调。
    expect(result.current.orgSelectedKeysData).toBe(selectedKeysBeforeData);
    expect(result.current.changeOrgCheckedKeysFn).toBe(changeCheckedBeforeFn);

    rerender({ organizationIdsData: [3] });
    expect(result.current.orgSelectedKeysData.has(3)).toBe(true);
  });

  it('deduplicates concurrent loads and allows a later retry after failure', async () => {
    let resolveLoadFn!: (organizationNodesData: OrganizationTreeItemDef[]) => void;
    vi.mocked(organizationApi.getParentCandidates)
      .mockImplementationOnce(() => new Promise(resolveOrganizationData => { resolveLoadFn = resolveOrganizationData; }));

    const { result } = renderHook(() => useOrgTreeSelect({}));

    // 首屏请求在途时再次加载应复用同一请求，不额外发新请求。
    await act(async () => {
      void result.current.queryOrgTreeFn();
      void result.current.queryOrgTreeFn();
    });
    expect(organizationApi.getParentCandidates).toHaveBeenCalledTimes(1);

    await act(async () => { resolveLoadFn(organizationTreeFixture()); });
    await waitFor(() => expect(result.current.orgLoadStateCode).toBe('ready'));
    expect(result.current.orgTreeNodesData).toHaveLength(1);

    // 失败后可再次重试并写入新数据。
    vi.mocked(organizationApi.getParentCandidates).mockRejectedValueOnce(new Error('down'));
    await act(async () => { await result.current.queryOrgTreeFn(); });
    expect(result.current.orgLoadStateCode).toBe('error');

    await act(async () => { await result.current.queryOrgTreeFn(); });
    expect(result.current.orgLoadStateCode).toBe('ready');
    expect(organizationApi.getParentCandidates).toHaveBeenCalledTimes(3);
  });
});
