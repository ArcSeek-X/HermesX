/**
 * 用户页组织树唯一请求入口：加载、选择、搜索、是否包含下级与通知。
 * 组织增删改仍在组织管理页完成，本 Hook 只读取组织树。
 *
 * @author Lensgcx (GaoCangxiong)
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { organizationApi } from '@/api/system/organization';
import type { UserOrganizationNodeDef, UserOrganizationSelectionDef } from '@/types/systemUser';

/** 组织树对外通知：成功加载后发布只读快照，供用户表单生成候选项。 */
export interface UserOrganizationTreeChangeDef {
  /** 真实组织树快照，不含「全部组织」虚拟节点与搜索结果，调用方不得修改。 */
  userOrganizationTreeData: UserOrganizationNodeDef[];
}

/** 组织树参数：选择通知与树快照通知。 */
export interface UserOrganizationTreeProps {
  /** 选中组织通知；选「全部组织」时为 null 与 false。同样的选择不重复通知。 */
  onUserOrganizationChangeFn?: (userOrganizationSelectionData: UserOrganizationSelectionDef) => void;
  /** 成功加载后通知真实组织树快照；失败不发布假空树。 */
  onUserOrganizationTreeChangeFn?: (userOrganizationTreeChangeData: UserOrganizationTreeChangeDef) => void;
}

/**
 * 组织树状态与请求：只维护树数据、选中项、包含下级开关与加载/错误态。
 * @param userOrganizationTreeOptionsData - 对外通知回调
 * @returns 树组件需要的全部状态与操作
 */
export function useUserOrganizationTree(
  userOrganizationTreeOptionsData: UserOrganizationTreeProps = {},
) {
  /** 真实组织树快照（未过滤）。 */
  const [userOrganizationTreeData, setUserOrganizationTreeFn] = useState<UserOrganizationNodeDef[]>([]);
  /** 当前选中组织；null 表示「全部组织」。 */
  const [userOrganizationSelectionData, setUserOrganizationSelectionFn] =
    useState<UserOrganizationSelectionDef>({ organizationId: null, includeDescendants: false });
  const [isUserOrganizationFetchingState, setUserOrganizationFetchingFn] = useState(true);
  const [userOrganizationQueryErrorData, setUserOrganizationQueryErrorFn] = useState<unknown>(null);

  const userOrganizationCallbacksRefData = useRef(userOrganizationTreeOptionsData);
  const userOrganizationSelectionRefData = useRef(userOrganizationSelectionData);
  const userOrganizationGenerationRefData = useRef(0);
  const isUserOrganizationMountedRefData = useRef(false);

  useEffect(() => {
    userOrganizationCallbacksRefData.current = userOrganizationTreeOptionsData;
  }, [userOrganizationTreeOptionsData]);

  /** 加载组织树并发布快照；旧响应与卸载后的响应都不得写回或通知页面。 */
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
      userOrganizationCallbacksRefData.current.onUserOrganizationTreeChangeFn?.({
        userOrganizationTreeData: userOrganizationNextTreeData,
      });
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
