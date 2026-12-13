/**
 * @file useOrgTreeSelect.ts
 * @description 组织树下拉选择的数据入口：组织树请求、节点适配、选中值与触发器回显。
 * 只服务 OrgTreeSelect；数据路径固定为 api → hook → components。
 * 搜索、展开、弹层开合属视图交互，由组件自身持有，因此打字不会重渲染触发器。
 * @author Lensgcx (GaoCangxiong)
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { organizationApi } from '@/api/system/organization';
import type { TreeNodeDef } from '@components/basic/Tree';
import { queryTreeIndexFn } from '@components/basic/Tree/treeDataFactory';
import type { OrganizationTreeItemDef } from '@/types/systemOrganization';

/** 组织树节点：data 保留原始组织记录，选择回调据此回传主键与快照。 */
export type OrgTreeNodeDef = TreeNodeDef<OrganizationTreeItemDef>;

/** 受控/非受控选中值：单选可传单个主键或 null，多选传主键数组。 */
export type OrgSelectValue = number[] | number | null;

/** 节点禁用规则：返回 true 的节点不可选，其后代随 Tree 语义一并禁用。 */
export type OrgNodeDisabledFn = (organizationNodeData: OrganizationTreeItemDef) => boolean;

/** 组织树加载状态：loading 加载中、error 失败可重试、ready 可展示。 */
export type OrgLoadStateCode = 'loading' | 'error' | 'ready';

/** 回传显式选中的组织主键、本次新增的节点、全部选中节点和当前父子勾选模式；节点不含 `children`。 */
export type OrgSelectChangeFn = (
  organizationIdsData: number[],
  currentOrganizationData: Omit<OrganizationTreeItemDef, 'children'> | null,
  organizationNodesData: Omit<OrganizationTreeItemDef, 'children'>[],
  nodeCascade: boolean,
) => void;

/** 数据入参。 */
export interface UseOrgTreeSelectOptions {
  /** 外部组织树，省略时查询组织接口。 */
  treeOption?: OrganizationTreeItemDef[];
  /** 是否禁用控件；禁用时选中变化一律忽略。 */
  isDisabled?: boolean;
  /** 单选最多保留一个显式选中的组织。 */
  selectionMode?: 'single' | 'multiple';
  /** 是否开启节点级联，默认 false。 */
  nodeCascade?: boolean;
  /** 受控已选组织主键；传入即表示受控模式。 */
  value?: OrgSelectValue;
  /** 非受控模式的初始已选组织主键。 */
  defaultValue?: OrgSelectValue;
  /** 节点禁用规则；必须传稳定引用，否则每次渲染都会重建整棵节点树。 */
  isNodeDisabledFn?: OrgNodeDisabledFn;
  /** 选中变化回调。 */
  onChange?: OrgSelectChangeFn;
}

/** 组件渲染所需的数据与操作。 */
export interface UseOrgTreeSelectResult {
  /** 已适配为 Tree 节点的组织树，节点上带 isDisabled 标记。 */
  orgTreeNodesData: OrgTreeNodeDef[];
  /** 加载状态，供弹层切换「加载中 / 重试 / 树」。 */
  orgLoadStateCode: OrgLoadStateCode;
  /** 回传给调用方的显式选中集合。 */
  orgSelectedKeysData: Set<number>;
  /** Tree 显示的勾选集合，包括由父级带选的后代。 */
  orgCheckedKeysData: Set<number>;
  /** 应用 Tree 的勾选变化，返回显式选中集合是否改变。 */
  changeOrgCheckedKeysFn: (nextCheckedKeysData: Set<number>) => boolean;
  /** 触发器展示的首个选中组织名称；未选时为空串。 */
  orgFirstSelectedNameMsg: string;
  /** 首个选中项之外的已选数量，用于「+ N」回显。 */
  restSelectedCountData: number;
  /** 重新加载组织树；并发调用复用同一在途请求。 */
  queryOrgTreeFn: () => Promise<void>;
  /** 提交新的选中集合；受控模式只通知调用方，非受控模式同时更新内部状态。 */
  changeOrgIdsFn: (organizationIdsData: number[]) => void;
  /** 移除首个选中项，供触发器 Chip 的关闭按钮使用。 */
  removeOrgFirstFn: () => void;
}

/**
 * 把受控/非受控选中值统一成组织主键数组，过滤非法值。
 * @param organizationValueData - 数组、单个主键或 null
 * @returns 去重后的组织主键数组
 */
export function normalizeOrgIdsFn(organizationValueData?: OrgSelectValue): number[] {
  if (organizationValueData == null) return [];
  const organizationIdListData = Array.isArray(organizationValueData)
    ? organizationValueData
    : [organizationValueData];
  return [...new Set(organizationIdListData)].filter(Number.isFinite);
}

/**
 * 递归把组织记录适配成 Tree 节点，并按规则标记不可选节点。
 * @param organizationNodesData - 组织树节点
 * @param isNodeDisabledFn - 节点禁用规则；不传时全部可选
 * @returns Tree 可消费的嵌套节点数组
 */
function buildOrgTreeNodesFn(
  organizationNodesData: OrganizationTreeItemDef[],
  isNodeDisabledFn?: OrgNodeDisabledFn,
): OrgTreeNodeDef[] {
  return organizationNodesData.map(organizationNodeData => ({
    id: organizationNodeData.organizationId,
    label: organizationNodeData.name,
    data: organizationNodeData,
    isDisabled: isNodeDisabledFn?.(organizationNodeData) || undefined,
    children: buildOrgTreeNodesFn(organizationNodeData.children, isNodeDisabledFn),
  }));
}

/**
 * 组织树下拉选择的数据入口。
 * @param options - 受控值与回调
 * @returns 树数据、加载状态、选中回显与操作函数
 */
export function useOrgTreeSelect({
  treeOption,
  isDisabled = false,
  selectionMode = 'multiple',
  nodeCascade = false,
  value,
  defaultValue,
  isNodeDisabledFn,
  onChange,
}: UseOrgTreeSelectOptions): UseOrgTreeSelectResult {
  const [orgTreeData, setOrgTreeData] = useState<OrganizationTreeItemDef[]>([]);
  const [isOrgFetchingState, setOrgFetchingFn] = useState(true);
  const [isOrgQueryFailedState, setOrgQueryFailedFn] = useState(false);
  const [orgSelectedIdsState, setOrgSelectedIdsFn] = useState<number[]>(
    () => normalizeOrgIdsFn(defaultValue),
  );
  const orgMountedRefData = useRef(false);
  /** 每次请求递增，只有最新一次的结果允许写回状态。 */
  const orgGenerationRefData = useRef(0);
  /** 在途请求：并发加载与连点重试复用它，避免打出多份树数据。 */
  const orgInFlightRefData = useRef<Promise<void> | null>(null);
  /** StrictMode 会重复执行 effect，用该标记保证同一实例只发起一次首屏加载。 */
  const orgRequestedRefData = useRef(false);
  /** 回调写入 ref，调用方传内联函数时不会重建节点树。 */
  const orgChangeRefData = useRef(onChange);

  useEffect(() => {
    orgChangeRefData.current = onChange;
  }, [onChange]);

  const hasTreeOption = treeOption !== undefined;
  const isOrgControlledState = value !== undefined;
  const isSingleSelection = selectionMode === 'single';
  /** 受控值按内容参与缓存；调用方传 value={[]} 字面量时不会每次渲染都重建选中态。 */
  const orgControlledValueKeyData = isOrgControlledState ? JSON.stringify(value) : '';

  /**
   * 加载组织树；失败后再次调用即重试。
   * 并发调用直接复用同一请求，过期响应与卸载后的响应都不写回状态。
   */
  const queryOrgTreeFn = useCallback(async (): Promise<void> => {
    if (hasTreeOption) return;
    if (orgInFlightRefData.current) return orgInFlightRefData.current;
    const orgQueryCode = ++orgGenerationRefData.current;
    setOrgFetchingFn(true);
    setOrgQueryFailedFn(false);
    const orgRequestPromise = (async () => {
      try {
        const organizationNodesData = await organizationApi.getParentCandidates();
        if (!orgMountedRefData.current || orgQueryCode !== orgGenerationRefData.current) return;
        setOrgTreeData(organizationNodesData);
      } catch {
        if (orgMountedRefData.current && orgQueryCode === orgGenerationRefData.current) setOrgQueryFailedFn(true);
      } finally {
        if (orgMountedRefData.current && orgQueryCode === orgGenerationRefData.current) setOrgFetchingFn(false);
        orgInFlightRefData.current = null;
      }
    })();
    orgInFlightRefData.current = orgRequestPromise;
    return orgRequestPromise;
  }, [hasTreeOption]);

  useEffect(() => {
    orgMountedRefData.current = true;
    return () => {
      orgMountedRefData.current = false;
    };
  }, []);

  useEffect(() => {
    if (hasTreeOption || orgRequestedRefData.current) return;
    orgRequestedRefData.current = true;
    void queryOrgTreeFn();
  }, [hasTreeOption, queryOrgTreeFn]);

  /** 外部树优先于请求结果，空数组同样是有效快照。 */
  const availableOrgTree = treeOption ?? orgTreeData;
  const orgTreeNodesData = useMemo(
    () => buildOrgTreeNodesFn(availableOrgTree, isNodeDisabledFn),
    [availableOrgTree, isNodeDisabledFn],
  );

  const orgNodeIndexData = useMemo(() => queryTreeIndexFn(orgTreeNodesData), [orgTreeNodesData]);

  /** 关联模式下，已选祖先覆盖其后代。单选仅保留第一项。 */
  const resolveOrgSelectedIdsFn = useCallback((idsData: number[]) => {
    if (isSingleSelection) return idsData.slice(0, 1);
    if (!nodeCascade) return idsData;
    const selectedIdsData = new Set<number | string>(idsData);
    return idsData.filter(id => !orgNodeIndexData.get(id)?.ancestorsData.some(ancestorId => selectedIdsData.has(ancestorId)));
  }, [nodeCascade, isSingleSelection, orgNodeIndexData]);

  // 内容 key 已覆盖 value 的所有有效变化，按引用依赖会让 value={[]} 每次渲染都重建选中态。
  const orgBaseIdsData = useMemo(
    () => isOrgControlledState ? normalizeOrgIdsFn(value) : orgSelectedIdsState,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isOrgControlledState, orgSelectedIdsState, orgControlledValueKeyData],
  );
  const orgSelectedIdsData = useMemo(
    () => resolveOrgSelectedIdsFn(orgBaseIdsData),
    [orgBaseIdsData, resolveOrgSelectedIdsFn],
  );
  const orgSelectedKeysData = useMemo(() => new Set(orgSelectedIdsData), [orgSelectedIdsData]);
  const orgCheckedKeysData = useMemo(() => {
    if (!nodeCascade || orgSelectedKeysData.size === 0) return orgSelectedKeysData;
    const checkedKeysData = new Set(orgSelectedKeysData);
    for (const [id, location] of orgNodeIndexData) {
      if (!location.isDisabledState && location.ancestorsData.some(ancestorId => checkedKeysData.has(Number(ancestorId)))) {
        checkedKeysData.add(Number(id));
      }
    }
    return checkedKeysData;
  }, [nodeCascade, orgNodeIndexData, orgSelectedKeysData]);

  /** 触发器回显：首个选中组织名称 + 其余数量，多选时由组件渲染成 Chip。 */
  const orgFirstSelectedIdData = orgSelectedIdsData[0];
  const orgFirstSelectedNameMsg = orgFirstSelectedIdData === undefined
    ? ''
    : orgNodeIndexData.get(orgFirstSelectedIdData)?.nodeData.label ?? String(orgFirstSelectedIdData);
  const restSelectedCountData = Math.max(orgSelectedIdsData.length - 1, 0);

  /** 加载状态由两个内部布尔量收敛成一个枚举，组件只需一次分支。 */
  const orgLoadStateCode: OrgLoadStateCode = hasTreeOption
    ? 'ready'
    : isOrgQueryFailedState ? 'error' : isOrgFetchingState ? 'loading' : 'ready';

  /**
   * 同步选中组织。
   * @param organizationIdsData - 新的组织主键数组
   */
  const changeOrgIdsFn = useCallback((organizationIdsData: number[]) => {
    if (isDisabled) return false;
    const nextIdsData = resolveOrgSelectedIdsFn(organizationIdsData);
    if (nextIdsData.length === orgSelectedKeysData.size && nextIdsData.every(id => orgSelectedKeysData.has(id))) return false;
    if (!isOrgControlledState) setOrgSelectedIdsFn(nextIdsData);
    // 只回传显式选中的节点自身字段，避免把整棵子树带给调用方。
    const selectedNodesData = nextIdsData.flatMap(organizationId => {
      const organizationNodeData = orgNodeIndexData.get(organizationId)?.nodeData.data;
      if (!organizationNodeData) return [];
      const organizationNodeFields: Partial<OrganizationTreeItemDef> = { ...organizationNodeData };
      delete organizationNodeFields.children;
      return [organizationNodeFields as Omit<OrganizationTreeItemDef, 'children'>];
    });
    // 只有本次恰好新增一个组织时，才能确定「当前选中的节点」；级联过滤掉的子节点不计入。
    const addedIdsData = nextIdsData.filter(id => !orgSelectedKeysData.has(id));
    const currentOrganizationData = addedIdsData.length === 1
      ? selectedNodesData.find(organizationNodeData => organizationNodeData.organizationId === addedIdsData[0]) ?? null
      : null;
    orgChangeRefData.current?.(nextIdsData, currentOrganizationData, selectedNodesData, nodeCascade);
    return true;
  }, [nodeCascade, isDisabled, isOrgControlledState, orgNodeIndexData, orgSelectedKeysData, resolveOrgSelectedIdsFn]);

  /**
   * 将原生 Tree 的勾选集合转换为显式选择。后代由已选父级带选，取消父级才会解除。
   * @param nextCheckedKeysData - Tree 回传的下一组勾选主键
   * @returns 显式选择是否发生变化
   */
  const changeOrgCheckedKeysFn = useCallback((nextCheckedKeysData: Set<number>) => {
    const addedIdsData = [...nextCheckedKeysData].filter(id =>
      !orgCheckedKeysData.has(id) && orgNodeIndexData.get(id)?.isDisabledState === false,
    );
    if (isSingleSelection && addedIdsData.length > 0) return changeOrgIdsFn(addedIdsData);
    const retainedIdsData = orgSelectedIdsData.filter(id => nextCheckedKeysData.has(id));
    return changeOrgIdsFn([...retainedIdsData, ...addedIdsData]);
  }, [changeOrgIdsFn, isSingleSelection, orgCheckedKeysData, orgNodeIndexData, orgSelectedIdsData]);

  /** 移除首个选中项（Chip 关闭按钮）。 */
  const removeOrgFirstFn = useCallback(() => {
    changeOrgIdsFn(orgSelectedIdsData.slice(1));
  }, [changeOrgIdsFn, orgSelectedIdsData]);

  return {
    /** 已适配为 Tree 节点的组织树，节点带禁用标记 */
    orgTreeNodesData,
    /** 加载状态：加载中 / 失败可重试 / 可展示 */
    orgLoadStateCode,
    /** 显式选中集合，用于回传调用方与触发器回显 */
    orgSelectedKeysData,
    /** Tree 显示的勾选集合，含被父级带选的后代 */
    orgCheckedKeysData,
    /** 应用 Tree 勾选结果，返回显式选中是否变化 */
    changeOrgCheckedKeysFn,
    /** 触发器展示的首个选中组织名称；未选时为空串 */
    orgFirstSelectedNameMsg,
    /** 首个选中项之外的已选数量，用于「+ N」回显 */
    restSelectedCountData,
    /** 重新加载组织树；并发调用复用同一在途请求 */
    queryOrgTreeFn,
    /** 提交新的选中集合；受控模式只通知调用方，非受控模式同时更新内部状态 */
    changeOrgIdsFn,
    /** 移除首个选中项，供触发器 Chip 的关闭按钮使用 */
    removeOrgFirstFn,
  };
}
