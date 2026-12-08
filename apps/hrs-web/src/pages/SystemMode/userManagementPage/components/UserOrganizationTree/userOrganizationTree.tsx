/**
 * 用户管理页左侧组织树：自请求组织数据、自管理搜索与「包含下级」开关，对外只发选择与快照通知。
 * 「全部组织」作为虚拟根节点展示，保证只有一个真实根节点时也能查询未分配组织的用户。
 *
 * @author Lensgcx (GaoCangxiong)
 */

import { memo, useDeferredValue, useMemo, useState } from 'react';
import type { Key } from 'react-aria-components';
import { Search } from 'lucide-react';
import { Tree, type TreeNodeDef } from '@components/basic/Tree';
import { ScrollShadow } from '@components/basic/ScrollShadow';
import { HrsInput } from '@components/basic/HrsInput';
import { HrsButton } from '@components/basic/HrsButton';
import { HrsCheckbox } from '@components/basic/HrsCheckbox';
import { useUserOrganizationTree } from '@/hooks/components/useUserOrganizationTree';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { cn } from '@/utils/cn';
import type { UserOrganizationNodeDef } from '@/types/systemUser';
import { filterUserOrganizationTreeFn } from '../../utils/userOrganizationTree';
import type { UserOrganizationTreeProps } from '@/hooks/components/useUserOrganizationTree';

export type { UserOrganizationTreeProps, UserOrganizationTreeChangeDef } from '@/hooks/components/useUserOrganizationTree';

/** 虚拟「全部组织」节点标识；真实组织主键均为正整数，故用 0 作保留值。 */
const USER_ALL_ORGANIZATION_ID = 0;

/** 组件 Props：对外通知契约 + 页面控制的禁用态与尺寸。 */
interface UserOrganizationTreeComponentProps extends UserOrganizationTreeProps {
  /** 外部禁用态，例如写入进行中。 */
  isUserDisabledState?: boolean;
  /** 节点尺寸，默认 sm。 */
  size?: 'sm' | 'md' | 'lg';
  /** 根容器样式类。 */
  className?: string;
}

/**
 * 把组织记录递归适配成 Tree 的节点结构。
 * data 保留原始组织记录，供选择回调读取主键。
 *
 * @param organizationNodesData - 组织树节点
 * @returns Tree 节点数组
 */
function buildUserOrganizationTreeNodesFn(
  organizationNodesData: UserOrganizationNodeDef[],
): TreeNodeDef<UserOrganizationNodeDef>[] {
  return organizationNodesData.map(organizationNodeData => ({
    id: organizationNodeData.organizationId,
    label: organizationNodeData.name,
    data: organizationNodeData,
    children: buildUserOrganizationTreeNodesFn(organizationNodeData.children),
  }));
}

/**
 * 组织树入口：引入即自带请求，调用方只需接收选择与快照通知。
 *
 * @param onUserOrganizationChangeFn - 选中组织变化通知
 * @param onUserOrganizationTreeChangeFn - 成功加载后的真实组织树快照通知
 * @param isUserDisabledState - 外部禁用态，例如写入进行中
 * @param size - 节点尺寸，默认 sm
 * @param className - 根容器样式类
 */
export const UserOrganizationTree = memo(function UserOrganizationTree({
  onUserOrganizationChangeFn,
  onUserOrganizationTreeChangeFn,
  isUserDisabledState = false,
  size = 'sm',
  className,
}: UserOrganizationTreeComponentProps) {
  const { t } = useUiLanguage();
  const {
    userOrganizationTreeData,
    userOrganizationSelectionData,
    isUserOrganizationFetchingState,
    userOrganizationQueryErrorData,
    queryUserOrganizationTreeFn,
    changeUserOrganizationFn,
  } = useUserOrganizationTree({ onUserOrganizationChangeFn, onUserOrganizationTreeChangeFn });

  /** 查询失败时保留已有树展示，仅在工具栏额外给出重试入口。 */
  const isUserOrganizationQueryFailedState = userOrganizationQueryErrorData != null;
  /** 外部禁用与加载中都不允许交互，避免选择与结果不一致。 */
  const isUserOrganizationInteractionDisabledState = isUserDisabledState || isUserOrganizationFetchingState;
  /** 多根时包装「全部组织」；单根时直接用真实节点，但仍需虚拟根查询未分配用户。 */
  const hasUserAllOrganizationRootState = userOrganizationTreeData.length > 1;

  /** 搜索只作用于树展示；不改变选择与右侧列表条件。 */
  const [userOrganizationSearchMsg, setUserOrganizationSearchFn] = useState('');
  /**
   * 过滤用延迟值：输入框跟手更新，树的过滤与重渲染让出主线程，
   * 组织量大时打字也不会卡顿。
   */
  const userOrganizationDeferredSearchMsg = useDeferredValue(userOrganizationSearchMsg);
  const userOrganizationFilteredTreeData = useMemo(
    () => filterUserOrganizationTreeFn(userOrganizationTreeData, userOrganizationDeferredSearchMsg.trim()),
    [userOrganizationTreeData, userOrganizationDeferredSearchMsg],
  );

  /** 渲染用节点：虚拟根只在多根时出现，只改变展示结构，不进入对外快照。 */
  const userOrganizationTreeNodesData = useMemo(() => {
    const userOrganizationNodesData = buildUserOrganizationTreeNodesFn(userOrganizationFilteredTreeData);
    if (!hasUserAllOrganizationRootState || userOrganizationNodesData.length === 0) return userOrganizationNodesData;
    return [{
      id: USER_ALL_ORGANIZATION_ID,
      label: t('userManagement.allOrganizations'),
      data: undefined,
      children: userOrganizationNodesData,
    }];
  }, [userOrganizationFilteredTreeData, hasUserAllOrganizationRootState, t]);

  /** 虚拟根有无作为 Tree 的 key：结构变化时重建以重置展开态。 */
  const userOrganizationTreeStructureCode = hasUserAllOrganizationRootState ? 'with-all-root' : 'without-all-root';
  /** 默认展开虚拟根与第一个真实根，让用户直接看到组织入口；结构变化时重新初始化。 */
  const [userOrganizationExpandedState, setUserOrganizationExpandedStateFn] = useState<{
    structureCode: string;
    expandedIdsData: Set<Key>;
  }>(() => ({
    structureCode: userOrganizationTreeStructureCode,
    expandedIdsData: new Set<Key>([
      ...(hasUserAllOrganizationRootState ? [USER_ALL_ORGANIZATION_ID] : []),
      ...userOrganizationTreeData.slice(0, 1).map(organizationNodeData => organizationNodeData.organizationId),
    ]),
  }));
  const userOrganizationExpandedIdsData = userOrganizationExpandedState.structureCode === userOrganizationTreeStructureCode
    ? userOrganizationExpandedState.expandedIdsData
    : new Set<Key>([
      ...(hasUserAllOrganizationRootState ? [USER_ALL_ORGANIZATION_ID] : []),
      ...userOrganizationTreeData.slice(0, 1).map(organizationNodeData => organizationNodeData.organizationId),
    ]);

  /** 受控选中项：未选真实组织时同步虚拟根，保证「全部组织」始终显示为选中。 */
  const userOrganizationSelectedIdsData = useMemo(
    () => [userOrganizationSelectionData.organizationId ?? USER_ALL_ORGANIZATION_ID],
    [userOrganizationSelectionData.organizationId],
  );

  /**
   * 选中节点：虚拟根清空组织条件，真实节点保留「包含下级」开关。
   * @param userOrganizationSelectedKeysData - Tree 回调的选中集合
   */
  function changeUserOrganizationSelectionFn(userOrganizationSelectedKeysData: Iterable<Key> | 'all') {
    if (isUserOrganizationInteractionDisabledState || userOrganizationSelectedKeysData === 'all') return;
    const userOrganizationSelectedKeyListData = [...userOrganizationSelectedKeysData];
    if (userOrganizationSelectedKeyListData.length === 0) return;
    const [userOrganizationSelectedIdCode] = userOrganizationSelectedKeyListData;
    const isUserAllOrganizationSelectedState = userOrganizationSelectedIdCode === USER_ALL_ORGANIZATION_ID;
    changeUserOrganizationFn({
      organizationId: isUserAllOrganizationSelectedState ? null : Number(userOrganizationSelectedIdCode),
      includeDescendants: isUserAllOrganizationSelectedState
        ? false
        : userOrganizationSelectionData.includeDescendants,
    });
  }

  /**
   * 切换「包含下级」；未选中真实组织时该开关不可用。
   * @param isUserIncludeDescendantsState - 新的开关状态
   */
  function changeUserIncludeDescendantsFn(isUserIncludeDescendantsState: boolean) {
    if (userOrganizationSelectionData.organizationId === null) return;
    changeUserOrganizationFn({ ...userOrganizationSelectionData, includeDescendants: isUserIncludeDescendantsState });
  }

  return (
    <>
      <div className="mb-2 flex shrink-0 items-center gap-2">
        <h2 className="text-md font-semibold text-foreground-dim">{t('userManagement.organization')}</h2>
      </div>
      <ScrollShadow className={cn('min-h-0 flex-1', className)} aria-busy={isUserOrganizationFetchingState}>
        <div className="mb-2 flex items-center gap-1">
          <HrsInput
            className="min-w-0 flex-1"
            aria-label={t('userManagement.searchOrganization')}
            value={userOrganizationSearchMsg}
            placeholder={t('userManagement.searchOrganization')}
            prefixNode={<Search size={14} aria-hidden="true" />}
            disabled={isUserOrganizationInteractionDisabledState}
            clearLabel={t('userManagement.clearSearch')}
            onChange={userOrganizationEventData => setUserOrganizationSearchFn(userOrganizationEventData.target.value)}
          />
          {isUserOrganizationQueryFailedState && (
            <HrsButton
              size="xs"
              variant="ghost"
              isDisabled={isUserOrganizationInteractionDisabledState}
              onClick={() => { void queryUserOrganizationTreeFn(); }}
            >
              {t('common.retry')}
            </HrsButton>
          )}
        </div>

        {!isUserOrganizationFetchingState
          && !isUserOrganizationQueryFailedState
          && userOrganizationTreeNodesData.length === 0 && (
            <p role="status" className="px-2 py-4 text-center text-xs text-foreground-dim">
              {t('userManagement.noOrganizationMatch')}
            </p>
          )}

        {userOrganizationTreeNodesData.length > 0 && (
          <Tree
            key={userOrganizationTreeStructureCode}
            aria-label={t('userManagement.organization')}
            items={userOrganizationTreeNodesData}
            size={size}
            showCheckboxes={false}
            selectionMode="single"
            disallowEmptySelection
            isDisabled={isUserOrganizationInteractionDisabledState}
            expandedKeys={userOrganizationExpandedIdsData}
            onExpandedChange={userOrganizationExpandedKeysData => setUserOrganizationExpandedStateFn({
              structureCode: userOrganizationTreeStructureCode,
              expandedIdsData: new Set(userOrganizationExpandedKeysData),
            })}
            selectedKeys={userOrganizationSelectedIdsData}
            onSelectionChange={changeUserOrganizationSelectionFn}
          />
        )}

        {/* 停用组织仍可查询其历史成员；「包含下级」只在选中真实组织时可用。 */}
        <div className="mt-2 px-2">
          <HrsCheckbox
            isSelected={userOrganizationSelectionData.includeDescendants}
            isDisabled={isUserOrganizationInteractionDisabledState
              || userOrganizationSelectionData.organizationId === null}
            label={t('userManagement.includeDescendants')}
            onChange={userIncludeDescendantsState =>
              changeUserIncludeDescendantsFn(userIncludeDescendantsState as boolean)}
          />
        </div>
      </ScrollShadow>
    </>
  );
});
