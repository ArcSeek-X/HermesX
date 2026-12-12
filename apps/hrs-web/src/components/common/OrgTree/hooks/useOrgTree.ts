/**
 * 组织树请求入口：按筛选条件加载组织树、管理选中项、搜索与「包含下级」状态。
 * 组织增删改仍在组织管理页完成，本 Hook 只读取组织树。
 *
 * 两种条件的作用范围必须分清：
 * - 组织树筛选草稿（性质、类型、启用状态）转成 filterList 交给服务端裁剪树，只影响左侧展示；
 * - 「包含下级」不下推到树请求，它只决定右侧列表是否包含所选组织的后代用户。
 *
 * @author Lensgcx (GaoCangxiong)
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { organizationApi } from '@/api/system/organization';
import {
  buildOrgTreeFiltersFn,
  EMPTY_ORG_TREE_FILTER_DRAFT,
  type OrgTreeFilterDraftDef,
} from '../config/orgTreeFilterConfig';
import type { UserOrganizationNodeDef, UserOrganizationSelectionDef } from '@/types/systemUser';

/** 组织树参数：只发布选择通知，不向页面回传整棵树。 */
export interface UseOrgTreeOptions {
  /** 选中组织通知；选「全部组织」时为 null。同样的选择不重复通知。 */
  onOrgSelectionChangeFn?: (orgSelectionData: UserOrganizationSelectionDef) => void;
}

/**
 * 组织树状态与请求：只维护树数据、筛选草稿、选中项与加载/错误态。
 * @param orgTreeOptionsData - 对外通知回调
 * @returns 树组件需要的全部状态与操作
 */
export function useOrgTree(
  orgTreeOptionsData: UseOrgTreeOptions = {},
) {
  /** 已提交生效的树筛选草稿，空白值表示该条件不参与过滤。 */
  const [orgTreeFiltersData, setOrgTreeFiltersFn] =
    useState<OrgTreeFilterDraftDef>(EMPTY_ORG_TREE_FILTER_DRAFT);
  /** 真实组织树快照（已由服务端按筛选条件裁剪）。 */
  const [orgTreeData, setOrgTreeFn] = useState<UserOrganizationNodeDef[]>([]);
  /** 当前选中组织；null 表示「全部组织」。默认包含下级，与用户管理的默认查询范围一致。 */
  const [orgSelectionData, setOrgSelectionFn] =
    useState<UserOrganizationSelectionDef>({ organizationId: null, includeDescendants: true });
  const [isOrgFetchingState, setOrgFetchingFn] = useState(true);
  const [orgQueryErrorData, setOrgQueryErrorFn] = useState<unknown>(null);

  const orgCallbacksRefData = useRef(orgTreeOptionsData);
  const orgSelectionRefData = useRef(orgSelectionData);
  const orgFiltersRefData = useRef<OrgTreeFilterDraftDef>(EMPTY_ORG_TREE_FILTER_DRAFT);
  const orgGenerationRefData = useRef(0);
  const isOrgMountedRefData = useRef(false);

  useEffect(() => {
    orgCallbacksRefData.current = orgTreeOptionsData;
  }, [orgTreeOptionsData]);

  /**
   * 加载组织树；旧响应与卸载后的响应都不得写回状态。
   * @param orgNextFiltersData - 本次请求使用的筛选草稿；不传则沿用当前条件（重试、首屏）
   * @returns 是否真正写回页面
   */
  const queryOrgTreeFn = useCallback(async (
    orgNextFiltersData: OrgTreeFilterDraftDef = orgFiltersRefData.current,
  ): Promise<boolean> => {
    const orgQueryCode = ++orgGenerationRefData.current;
    orgFiltersRefData.current = orgNextFiltersData;
    setOrgFetchingFn(true);
    setOrgQueryErrorFn(null);
    try {
      // filterList 为空时退回无条件的 GET：服务端返回整棵树，不必多绕一层 body 解析。
      const orgFilterList = buildOrgTreeFiltersFn(orgNextFiltersData);
      const orgNextTreeData = orgFilterList.length === 0
        ? await organizationApi.getParentCandidates()
        : await organizationApi.queryOrganizationTree({ enterpriseId: null, filterList: orgFilterList });
      if (!isOrgMountedRefData.current
        || orgQueryCode !== orgGenerationRefData.current) return false;
      // 组织接口字段与用户页需要的字段同名同义，直接沿用只读快照。
      setOrgTreeFn(orgNextTreeData);
      setOrgTreeFiltersFn(orgNextFiltersData);
      return true;
    } catch (orgQueryError) {
      if (isOrgMountedRefData.current
        && orgQueryCode === orgGenerationRefData.current) {
        setOrgQueryErrorFn(orgQueryError);
      }
      return false;
    } finally {
      if (isOrgMountedRefData.current
        && orgQueryCode === orgGenerationRefData.current) {
        setOrgFetchingFn(false);
      }
    }
  }, []);

  useEffect(() => {
    isOrgMountedRefData.current = true;
    let isOrgQueryCancelledState = false;
    void Promise.resolve().then(() => {
      if (!isOrgQueryCancelledState) void queryOrgTreeFn(EMPTY_ORG_TREE_FILTER_DRAFT);
    });
    // 卸载只标记挂载状态：所有异步回调都会先检查它，不再写回状态。
    return () => {
      isOrgQueryCancelledState = true;
      isOrgMountedRefData.current = false;
    };
  }, [queryOrgTreeFn]);

  /**
   * 同步选择并通知页面；完全相同的选择不重复通知，避免重复查询。
   * @param orgNextSelectionData - 新的选中组织与包含下级开关
   */
  const changeOrgSelectionFn = useCallback((orgNextSelectionData: UserOrganizationSelectionDef) => {
    const orgSelectionSnapshot = orgSelectionRefData.current;
    if (orgSelectionSnapshot.organizationId === orgNextSelectionData.organizationId
      && orgSelectionSnapshot.includeDescendants === orgNextSelectionData.includeDescendants) {
      return;
    }
    orgSelectionRefData.current = orgNextSelectionData;
    setOrgSelectionFn(orgNextSelectionData);
    orgCallbacksRefData.current.onOrgSelectionChangeFn?.(orgNextSelectionData);
  }, []);

  return {
    /** 已生效的树筛选草稿，供筛选面板回显 */
    orgTreeFiltersData,
    /** 真实组织树快照（已按筛选条件裁剪） */
    orgTreeData,
    /** 当前选中组织与包含下级开关 */
    orgSelectionData,
    /** 组织树加载中 */
    isOrgFetchingState,
    /** 组织树查询失败原因，供树组件展示重试 */
    orgQueryErrorData,
    /** 按指定筛选草稿重新加载组织树；不传则沿用当前条件 */
    queryOrgTreeFn,
    /** 同步选中组织并通知页面 */
    changeOrgSelectionFn,
  };
}
