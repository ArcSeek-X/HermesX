/**
 * 组织树组件：自请求组织数据、自管理搜索、树筛选与「包含下级」开关，对外只发选择通知。
 * 「全部组织」作为虚拟根节点展示，保证只有一个真实根节点时也能查询未分配组织的用户。
 * 性质 / 类型 / 状态等筛选项收在搜索框右侧筛选图标的下拉里，由服务端裁剪树；
 * 「包含下级」同在这个下拉里，但只影响右侧用户列表，不参与树请求。
 *
 * @author Lensgcx (GaoCangxiong)
 */

import { memo, useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { Key } from 'react-aria-components';
import { Search } from 'lucide-react';
import { Tree, type TreeNodeDef } from '@components/basic/Tree';
import { ScrollShadow } from '@components/basic/ScrollShadow';
import { HrsInput } from '@components/basic/HrsInput';
import { HrsButton } from '@components/basic/HrsButton';
import { InlineToast } from '@components/basic/InlineToast';
import { useOrgTree } from './hooks/useOrgTree';
import { OrgTreeFilterPanel } from './components/orgTreeFilterPanel';
import { hasOrgTreeFiltersFn, type OrgTreeFilterDraftDef } from './config/orgTreeFilterConfig';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { cn } from '@/utils/cn';
import type { UserOrganizationNodeDef } from '@/types/systemUser';
import type { UseOrgTreeOptions } from './hooks/useOrgTree';

/** 虚拟「全部组织」节点标识；真实组织主键均为正整数，故用 0 作保留值。 */
const ALL_ORGANIZATION_ID = 0;

/** 组件 Props：对外通知契约 + 页面控制的禁用态与尺寸。 */
export interface OrgTreeProps extends UseOrgTreeOptions {
  /** 外部禁用态，例如写入进行中。 */
  isDisabledState?: boolean;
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
function buildOrgTreeNodesFn(
  organizationNodesData: UserOrganizationNodeDef[],
): TreeNodeDef<UserOrganizationNodeDef>[] {
  return organizationNodesData.map(organizationNodeData => ({
    id: organizationNodeData.organizationId,
    label: organizationNodeData.name,
    data: organizationNodeData,
    children: buildOrgTreeNodesFn(organizationNodeData.children),
  }));
}

/**
 * 按组织名称搜索，保留命中节点的完整子树和祖先路径。
 * @param organizationNodesData - 待过滤的组织树
 * @param keywordText - 已去空白的搜索关键词
 * @returns 过滤后的组织树；关键词为空时原样返回
 */
function filterOrgTreeFn(
  organizationNodesData: UserOrganizationNodeDef[],
  keywordText: string,
): UserOrganizationNodeDef[] {
  if (!keywordText) return organizationNodesData;
  const lowerKeywordText = keywordText.toLowerCase();

  function filterNodes(nodes: UserOrganizationNodeDef[]): UserOrganizationNodeDef[] {
    const matchedNodes: UserOrganizationNodeDef[] = [];
    for (const node of nodes) {
      if (node.name.toLowerCase().includes(lowerKeywordText)) {
        matchedNodes.push(node);
      } else {
        const children = filterNodes(node.children);
        if (children.length > 0) matchedNodes.push({ ...node, children });
      }
    }
    return matchedNodes;
  }

  return filterNodes(organizationNodesData);
}

/**
 * 组织树入口：引入即自带请求，调用方只需接收选择通知。
 *
 * @param onOrgSelectionChangeFn - 选中组织变化通知
 * @param isDisabledState - 外部禁用态，例如写入进行中
 * @param size - 节点尺寸，默认 sm
 * @param className - 根容器样式类
 */
export const OrgTree = memo(function OrgTree({
  onOrgSelectionChangeFn,
  isDisabledState = false,
  size = 'sm',
  className,
}: OrgTreeProps) {
  const { t } = useUiLanguage();
  const {
    orgTreeFiltersData,
    orgTreeData,
    orgSelectionData,
    isOrgFetchingState,
    orgQueryErrorData,
    queryOrgTreeFn,
    changeOrgSelectionFn,
  } = useOrgTree({ onOrgSelectionChangeFn });

  /** 查询失败时保留已有树展示，仅在工具栏额外给出重试入口。 */
  const isOrgQueryFailedState = orgQueryErrorData != null;
  /** 外部禁用与加载中都不允许交互，避免选择与结果不一致。 */
  const isOrgInteractionDisabledState = isDisabledState || isOrgFetchingState;
  /**
   * 有节点就包装「全部组织」：树筛选后经常只剩一个根节点，
   * 若此时省掉虚拟根，「全部组织」将无法再被选中。
   */
  const hasAllOrganizationRootState = orgTreeData.length > 0;

  /** 搜索只作用于树展示；不改变选择与右侧列表条件。 */
  const [orgSearchMsg, setOrgSearchFn] = useState('');
  /** 搜索框右侧筛选弹层展开态；含树筛选条件与「包含下级」开关。 */
  const [isFilterOptionsOpenState, setFilterOptionsOpenFn] = useState(false);
  /**
   * 过滤用延迟值：输入框跟手更新，树的过滤与重渲染让出主线程，
   * 组织量大时打字也不会卡顿。
   */
  const orgDeferredSearchMsg = useDeferredValue(orgSearchMsg);
  const orgFilteredTreeData = useMemo(
    () => filterOrgTreeFn(orgTreeData, orgDeferredSearchMsg.trim()),
    [orgTreeData, orgDeferredSearchMsg],
  );

  /** 渲染用节点：虚拟根只在多根时出现，只改变展示结构，不进入对外快照。 */
  const orgTreeNodesData = useMemo(() => {
    const orgNodesData = buildOrgTreeNodesFn(orgFilteredTreeData);
    if (!hasAllOrganizationRootState || orgNodesData.length === 0) return orgNodesData;
    return [{
      id: ALL_ORGANIZATION_ID,
      label: t('userManagement.allOrganizations'),
      data: undefined,
      children: orgNodesData,
    }];
  }, [orgFilteredTreeData, hasAllOrganizationRootState, t]);

  /** 虚拟根有无作为 Tree 的 key：结构变化时重建以重置展开态。 */
  const orgTreeStructureCode = hasAllOrganizationRootState ? 'with-all-root' : 'without-all-root';
  /** 默认展开虚拟根与第一个真实根，让用户直接看到组织入口；结构变化时重新初始化。 */
  const [orgExpandedState, setOrgExpandedStateFn] = useState<{
    structureCode: string;
    expandedIdsData: Set<Key>;
  }>(() => ({
    structureCode: orgTreeStructureCode,
    expandedIdsData: new Set<Key>([
      ...(hasAllOrganizationRootState ? [ALL_ORGANIZATION_ID] : []),
      ...orgTreeData.slice(0, 1).map(organizationNodeData => organizationNodeData.organizationId),
    ]),
  }));
  const orgExpandedIdsData = orgExpandedState.structureCode === orgTreeStructureCode
    ? orgExpandedState.expandedIdsData
    : new Set<Key>([
      ...(hasAllOrganizationRootState ? [ALL_ORGANIZATION_ID] : []),
      ...orgTreeData.slice(0, 1).map(organizationNodeData => organizationNodeData.organizationId),
    ]);

  /** 受控选中项：未选真实组织时同步虚拟根，保证「全部组织」始终显示为选中。 */
  const orgSelectedIdsData = useMemo(
    () => [orgSelectionData.organizationId ?? ALL_ORGANIZATION_ID],
    [orgSelectionData.organizationId],
  );

  /** 当前树内的组织主键集合，用于判断选中项是否已被服务端筛选排除。 */
  const orgTreeIdSetData = useMemo(() => {
    const orgTreeIdDataSet = new Set<number>();
    function collectOrgIdsFn(organizationNodesData: UserOrganizationNodeDef[]) {
      for (const organizationNodeData of organizationNodesData) {
        orgTreeIdDataSet.add(organizationNodeData.organizationId);
        collectOrgIdsFn(organizationNodeData.children);
      }
    }
    collectOrgIdsFn(orgTreeData);
    return orgTreeIdDataSet;
  }, [orgTreeData]);

  /**
   * 筛选后原选中组织可能已不在树中：回落到「全部组织」。
   * 否则右侧列表会继续按一个左侧已不可见的组织过滤，用户无从察觉也无法取消。
   */
  useEffect(() => {
    if (isOrgFetchingState || isOrgQueryFailedState) return;
    const { organizationId } = orgSelectionData;
    if (organizationId === null || orgTreeIdSetData.has(organizationId)) return;
    changeOrgSelectionFn({ ...orgSelectionData, organizationId: null });
  }, [isOrgFetchingState, isOrgQueryFailedState, orgSelectionData, orgTreeIdSetData, changeOrgSelectionFn]);

  /**
   * 选中节点：虚拟根清空组织条件，真实节点保留组织主键；两种选择都保留「包含下级」意图。
   * @param orgSelectedKeysData - Tree 回调的选中集合
   */
  function changeOrgSelectedKeysFn(orgSelectedKeysData: Iterable<Key> | 'all') {
    if (isOrgInteractionDisabledState || orgSelectedKeysData === 'all') return;
    const orgSelectedKeyListData = [...orgSelectedKeysData];
    if (orgSelectedKeyListData.length === 0) return;
    const [orgSelectedIdCode] = orgSelectedKeyListData;
    changeOrgSelectionFn({
      organizationId: orgSelectedIdCode === ALL_ORGANIZATION_ID ? null : Number(orgSelectedIdCode),
      includeDescendants: orgSelectionData.includeDescendants,
    });
  }

  /**
   * 切换「包含下级」；未选中真实组织时先记住意图，选中组织后随条件一起提交。
   * @param isIncludeDescendantsState - 新的开关状态
   */
  function changeIncludeDescendantsFn(isIncludeDescendantsState: boolean) {
    changeOrgSelectionFn({ ...orgSelectionData, includeDescendants: isIncludeDescendantsState });
  }

  /**
   * 提交树筛选条件：只重新请求组织树，不触碰选中组织与右侧列表条件。
   * @param orgNextFiltersData - 新的筛选草稿
   */
  function changeOrgTreeFiltersFn(orgNextFiltersData: OrgTreeFilterDraftDef) {
    void queryOrgTreeFn(orgNextFiltersData);
  }

  /** 树是否处于筛选态：用于在树上方提示，避免把过滤后的树误读成组织全集。 */
  const isOrgTreeFilteredState = hasOrgTreeFiltersFn(orgTreeFiltersData);
  /** 筛选提示内容：InlineToast 只消费结构化提示，这里不伪造错误语义。 */
  const orgTreeFilteredHintData = useMemo(() => ({
    title: t('userManagement.organizationFilteredTitle'),
    message: t('userManagement.organizationFiltered'),
    rawMessage: '',
    category: 'unknown' as const,
  }), [t]);

  return (
    <>
      <div className="mb-2 flex shrink-0 items-center gap-2">
        <h2 className="text-md font-semibold text-foreground-dim">{t('userManagement.organization')}</h2>
      </div>
      <ScrollShadow className={cn('min-h-0 flex-1', className)} aria-busy={isOrgFetchingState}>
        <div className="mb-2 flex items-center gap-1">
          <HrsInput
            className="min-w-0 flex-1"
            aria-label={t('userManagement.searchOrganization')}
            value={orgSearchMsg}
            placeholder={t('userManagement.searchOrganization')}
            prefixNode={<Search size={14} aria-hidden="true" />}
            disabled={isOrgInteractionDisabledState}
            clearLabel={t('userManagement.clearSearch')}
            onChange={orgSearchEventData => setOrgSearchFn(orgSearchEventData.target.value)}
          />
          <OrgTreeFilterPanel
            isOpenState={isFilterOptionsOpenState}
            onOpenChangeFn={setFilterOptionsOpenFn}
            orgFilterDraftData={orgTreeFiltersData}
            onApplyFiltersFn={changeOrgTreeFiltersFn}
            isIncludeDescendantsState={orgSelectionData.includeDescendants}
            onChangeIncludeDescendantsFn={changeIncludeDescendantsFn}
            isDisabledState={isOrgInteractionDisabledState}
          />
          {isOrgQueryFailedState && (
            <HrsButton
              size="xs"
              variant="ghost"
              isDisabled={isOrgInteractionDisabledState}
              onClick={() => { void queryOrgTreeFn(); }}
            >
              {t('common.retry')}
            </HrsButton>
          )}
        </div>

        {/* 筛选态提示：放在树上方，避免用户把裁剪后的树当成组织全集。 */}
        {isOrgTreeFilteredState && (
          <InlineToast
            variant="primary"
            content={orgTreeFilteredHintData}
            className="mb-2"
          />
        )}

        {!isOrgFetchingState
          && !isOrgQueryFailedState
          && orgTreeNodesData.length === 0 && (
            <p role="status" className="px-2 py-4 text-center text-xs text-foreground-dim">
              {t('userManagement.noOrganizationMatch')}
            </p>
          )}

        {orgTreeNodesData.length > 0 && (
          <Tree
            key={orgTreeStructureCode}
            aria-label={t('userManagement.organization')}
            items={orgTreeNodesData}
            size={size}
            showCheckboxes={false}
            selectionMode="single"
            disallowEmptySelection
            isDisabled={isOrgInteractionDisabledState}
            expandedKeys={orgExpandedIdsData}
            onExpandedChange={orgExpandedKeysData => setOrgExpandedStateFn({
              structureCode: orgTreeStructureCode,
              expandedIdsData: new Set(orgExpandedKeysData),
            })}
            selectedKeys={orgSelectedIdsData}
            onSelectionChange={changeOrgSelectedKeysFn}
          />
        )}
      </ScrollShadow>
    </>
  );
});
