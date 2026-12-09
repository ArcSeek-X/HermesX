/**
 * 组织树请求入口：加载组织树、管理选中项、搜索与「包含下级」状态。
 * 组织增删改仍在组织管理页完成，本 Hook 只读取组织树。
 *
 * @author Lensgcx (GaoCangxiong)
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { organizationApi } from '@/api/system/organization';
import type { UserOrganizationNodeDef, UserOrganizationSelectionDef } from '@/types/systemUser';

/** 组织树参数：只发布选择通知，不向页面回传整棵树。 */
export interface UseOrgTreeOptions {
  /** 选中组织通知；选「全部组织」时为 null 与 false。同样的选择不重复通知。 */
  onUserOrganizationChangeFn?: (userOrganizationSelectionData: UserOrganizationSelectionDef) => void;
}

/**
 * 组织树状态与请求：只维护树数据、选中项与加载/错误态。
 * @param orgTreeOptionsData - 对外通知回调
 * @returns 树组件需要的全部状态与操作
 */
export function useOrgTree(
  orgTreeOptionsData: UseOrgTreeOptions = {},
) {
  /** 真实组织树快照（未过滤）。 */
  const [userOrganizationTreeData, setUserOrganizationTreeFn] = useState<UserOrganizationNodeDef[]>([]);
  /** 当前选中组织；null 表示「全部组织」。 */
  const [userOrganizationSelectionData, setUserOrganizationSelectionFn] =
    useState<UserOrganizationSelectionDef>({ organizationId: null, includeDescendants: false });
  const [isUserOrganizationFetchingState, setUserOrganizationFetchingFn] = useState(true);
  const [userOrganizationQueryErrorData, setUserOrganizationQueryErrorFn] = useState<unknown>(null);

  const userOrganizationCallbacksRefData = useRef(orgTreeOptionsData);
  const userOrganizationSelectionRefData = useRef(userOrganizationSelectionData);
  const userOrganizationGenerationRefData = useRef(0);
  const isUserOrganizationMountedRefData = useRef(false);

  useEffect(() => {
    userOrganizationCallbacksRefData.current = orgTreeOptionsData;
  }, [orgTreeOptionsData]);

  /** 加载组织树；旧响应与卸载后的响应都不得写回状态。 */
  const queryUserOrganizationTreeFn = useCallback(async (): Promise<boolean> => {
    const userOrganizationQueryCode = ++userOrganizationGenerationRefData.current;
    setUserOrganizationFetchingFn(true);
    setUserOrganizationQueryErrorFn(null);
    try {
      const userOrganizationNextTreeData = await organizationApi.getParentCandidates();
      if (!isUserOrganizationMountedRefData.current
        || userOrganizationQueryCode !== userOrganizationGenerationRefData.current) return false;
      // 组织接口字段与用户页需要的字段同名同义，直接沿用只读快照。
      setUserOrganizationTreeFn(userOrganizationNextTreeData);
      return true;
    } catch (userOrganizationQueryError) {
      if (isUserOrganizationMountedRefData.current
        && userOrganizationQueryCode === userOrganizationGenerationRefData.current) {
        setUserOrganizationQueryErrorFn(userOrganizationQueryError);
      }
      return false;
    } finally {
      if (isUserOrganizationMountedRefData.current
        && userOrganizationQueryCode === userOrganizationGenerationRefData.current) {
        setUserOrganizationFetchingFn(false);
      }
    }
  }, []);

  useEffect(() => {
    isUserOrganizationMountedRefData.current = true;
    let isUserOrganizationCancelledState = false;
    void Promise.resolve().then(() => {
      if (!isUserOrganizationCancelledState) void queryUserOrganizationTreeFn();
    });
    // 卸载只标记挂载状态：所有异步回调都会先检查它，不再写回状态。
    return () => {
      isUserOrganizationCancelledState = true;
      isUserOrganizationMountedRefData.current = false;
    };
  }, [queryUserOrganizationTreeFn]);

  /**
   * 同步选择并通知页面；完全相同的选择不重复通知，避免重复查询。
   * @param userOrganizationNextSelectionData - 新的选中组织与包含下级开关
   */
  const changeUserOrganizationFn = useCallback((userOrganizationNextSelectionData: UserOrganizationSelectionDef) => {
    const userOrganizationSelectionSnapshot = userOrganizationSelectionRefData.current;
    if (userOrganizationSelectionSnapshot.organizationId === userOrganizationNextSelectionData.organizationId
      && userOrganizationSelectionSnapshot.includeDescendants === userOrganizationNextSelectionData.includeDescendants) {
      return;
    }
    userOrganizationSelectionRefData.current = userOrganizationNextSelectionData;
    setUserOrganizationSelectionFn(userOrganizationNextSelectionData);
    userOrganizationCallbacksRefData.current.onUserOrganizationChangeFn?.(userOrganizationNextSelectionData);
  }, []);

  return {
    /** 真实组织树快照（未过滤） */
    userOrganizationTreeData,
    /** 当前选中组织与包含下级开关 */
    userOrganizationSelectionData,
    /** 组织树加载中 */
    isUserOrganizationFetchingState,
    /** 组织树查询失败原因，供树组件展示重试 */
    userOrganizationQueryErrorData,
    /** 重新加载组织树 */
    queryUserOrganizationTreeFn,
    /** 同步选中组织并通知页面 */
    changeUserOrganizationFn,
  };
}
