/**
 * @file OrgTreeSelect.tsx
 * @description 基于基础树选择器提供组织单选、多选与父子关联，供组织字段及筛选器使用。
 * @author Lensgcx (GaoCangxiong)
 */
import { useCallback, useMemo } from 'react';
import type { Key } from 'react-aria-components';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import type { OrganizationTreeItemDef } from '@/types/systemOrganization';
import { BasicTreeSelect, type BasicTreeSelectFieldProps } from '../basicTreeSelect';
import {
  useOrgTreeSelect,
  type OrgNodeDisabledFn,
  type OrgSelectValue,
  type OrgSelectChangeFn,
  type OrgTreeNodeDef,
} from './hooks/useOrgTreeSelect';

export type { OrgNodeDisabledFn, OrgSelectValue, OrgTreeNodeDef };

/** 组织选择器的业务属性和共用表单配置。 */
export interface OrgTreeSelectProps extends BasicTreeSelectFieldProps {
  /** 受控组织主键，单选可传单个主键或 null，多选传数组。 */
  value?: OrgSelectValue;
  /** 非受控的初始已选组织主键，默认未选。 */
  defaultValue?: OrgSelectValue;
  /** 已加载的组织树，省略时自行查询，空数组表示无组织。 */
  treeOption?: OrganizationTreeItemDef[];
  /** 选择模式，默认 multiple。 */
  selectionMode?: 'single' | 'multiple';
  /** 父子是否关联，默认 false；关联时只显式回传被选父级。 */
  nodeCascade?: boolean;
  /** 节点禁用规则，省略时沿用数据默认值。 */
  isNodeDisabledFn?: OrgNodeDisabledFn;
  /** 回传显式选中主键、对应节点（不含 `children`）和当前级联配置。 */
  onChange?: OrgSelectChangeFn;
}

/** 组织名称按名称包含匹配：去空白并忽略大小写。 */
function normalizeOrgQuery(query: string): string {
  return query.trim().toLowerCase();
}

/**
 * 按组织名称搜索，保留命中节点的祖先。
 * @param nodes - 已转换的组织树节点
 * @param query - 已规范化的搜索词
 * @returns 命中的组织树
 */
function filterOrgNodes(nodes: OrgTreeNodeDef[], query: string): OrgTreeNodeDef[] {
  return nodes.flatMap(node => {
    if (node.label.toLowerCase().includes(query)) return [node];
    const children = filterOrgNodes(node.children ?? [], query);
    return children.length > 0 ? [{ ...node, children }] : [];
  });
}

/**
 * 组织树下拉选择器，组织接口与业务选择规则由专用 Hook 管理。
 * @param props - 组织选择规则、值与表单配置
 * @returns 可搜索的组织选择字段
 */
export function OrgTreeSelect({
  treeOption, value, defaultValue, selectionMode = 'multiple', nodeCascade = false, isNodeDisabledFn, onChange,
  isDisabled, ariaLabel, placeholder, ...fieldProps
}: OrgTreeSelectProps) {
  const { t } = useUiLanguage();
  const {
    orgTreeNodesData, orgLoadStateCode, orgFirstSelectedNameMsg, restSelectedCountData,
    queryOrgTreeFn, orgCheckedKeysData, changeOrgCheckedKeysFn, removeOrgFirstFn,
  } = useOrgTreeSelect({ treeOption, isDisabled, selectionMode, nodeCascade, value, defaultValue, isNodeDisabledFn, onChange });

  /** 将通用树键交给组织选择规则处理。 */
  const changeSelection = useCallback(
    (keys: Key[]) => changeOrgCheckedKeysFn(new Set(keys.map(Number))),
    [changeOrgCheckedKeysFn],
  );

  /** 基础树按数组接收勾选值，集合转数组并保持引用稳定。 */
  const orgCheckedKeyListData = useMemo(() => [...orgCheckedKeysData], [orgCheckedKeysData]);

  const retryQueryOrgTreeFn = useCallback(() => { void queryOrgTreeFn(); }, [queryOrgTreeFn]);

  /** 节点集合或语言变化时才重建搜索配置。 */
  const nodeSearchConfig = useMemo(() => ({
    placeholder: t('component.orgTreeSelect.search'),
    clearLabel: t('component.orgTreeSelect.clearSearch'),
    noMatchMessage: t('component.orgTreeSelect.noMatch'),
    normalize: normalizeOrgQuery,
    filterNodes: (query: string) => filterOrgNodes(orgTreeNodesData, query),
  }), [orgTreeNodesData, t]);

  return (
    <BasicTreeSelect
      nodes={orgTreeNodesData}
      value={orgCheckedKeyListData}
      selectedLabel={orgFirstSelectedNameMsg || undefined}
      additionalSelectedCount={restSelectedCountData}
      placeholder={placeholder || t('component.orgTreeSelect.placeholder')}
      nodeSearchConfig={nodeSearchConfig}
      isDisabled={isDisabled}
      selectionMode={nodeCascade ? 'multiple' : selectionMode}
      closeOnSelection={selectionMode === 'single'}
      allowsSelectAll={selectionMode === 'multiple'}
      loadStatus={orgLoadStateCode}
      loadErrorMessage={t('component.orgTreeSelect.loadError')}
      emptyMessage={t('component.orgTreeSelect.empty')}
      ariaLabel={ariaLabel ?? t('component.orgTreeSelect.triggerAria')}
      onChange={changeSelection}
      onRetry={retryQueryOrgTreeFn}
      onRemoveFirst={selectionMode === 'multiple' ? removeOrgFirstFn : undefined}
      {...fieldProps}
    />
  );
}
