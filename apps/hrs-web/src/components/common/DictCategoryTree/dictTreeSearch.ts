/**
 * 字典分组树的节点适配与本地搜索，供分组管理树和下拉选择器共用。
 * 仅生成展示数据，不修改接口快照或当前业务选择。
 * @author Lensgcx (GaoCangxiong)
 */
import type { Key } from 'react-aria-components';
import type { TreeNodeDef } from '@components/basic/Tree';
import { pinyin } from 'pinyin-pro';
import type { DictCategoryDef } from './dictCategoryTree.types';

/**
 * 将分组记录转为 Tree 节点，附上原记录供节点操作读取。
 * @param dictCategoriesData - 接口分组快照或搜索后的子树
 * @returns 保持分组层级的树节点
 */
export function queryDictTreeNodesFn(dictCategoriesData: DictCategoryDef[]): TreeNodeDef<DictCategoryDef>[] {
  return dictCategoriesData.map(dictCategoryData => ({
    id: dictCategoryData.id,
    label: dictCategoryData.dictCategoryName,
    data: dictCategoryData,
    children: queryDictTreeNodesFn(dictCategoryData.children),
  }));
}

/** 忽略大小写、声调、全半角与拼音分隔符，支持包含匹配。 */
export function normalizeDictSearchFn(dictSearchMsg: string): string {
  return dictSearchMsg.normalize('NFKC').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[\s'-]+/g, '');
}

/** 数据更新时预计算拼音，避免每次输入重新转写整棵树。 */
export function queryDictSearchIndexFn(dictCategoriesData: DictCategoryDef[]): Map<number, string[]> {
  const dictSearchIndexData = new Map<number, string[]>();
  function addDictNodesFn(dictNodesData: DictCategoryDef[]) {
    for (const dictNodeData of dictNodesData) {
      dictSearchIndexData.set(dictNodeData.id, [dictNodeData.dictCategoryName, dictNodeData.dictCategoryCode,
        pinyin(dictNodeData.dictCategoryName, { toneType: 'none', type: 'array' }).join(''),
        pinyin(dictNodeData.dictCategoryName, { pattern: 'first', toneType: 'none', type: 'array' }).join(''),
      ].map(normalizeDictSearchFn));
      addDictNodesFn(dictNodeData.children);
    }
  }
  addDictNodesFn(dictCategoriesData);
  return dictSearchIndexData;
}

/** 命中父组时保留全部后代；仅命中后代时保留通往它的祖先路径。 */
export function filterDictCategoriesFn(dictCategoriesData: DictCategoryDef[], dictSearchCode: string, dictSearchIndexData: Map<number, string[]>): DictCategoryDef[] {
  if (!dictSearchCode) return dictCategoriesData;
  return dictCategoriesData.flatMap(dictCategoryData => {
    if (dictSearchIndexData.get(dictCategoryData.id)?.some(dictCandidateMsg => dictCandidateMsg.includes(dictSearchCode))) return [dictCategoryData];
    const dictChildrenData = filterDictCategoriesFn(dictCategoryData.children, dictSearchCode, dictSearchIndexData);
    return dictChildrenData.length ? [{ ...dictCategoryData, children: dictChildrenData }] : [];
  });
}

/** 收集搜索结果中可展开的节点。 */
export function queryDictExpandedIdsFn(dictCategoriesData: DictCategoryDef[], dictExpandedIds: Set<Key>): void {
  for (const dictCategoryData of dictCategoriesData) {
    if (!dictCategoryData.children.length) continue;
    dictExpandedIds.add(dictCategoryData.id);
    queryDictExpandedIdsFn(dictCategoryData.children, dictExpandedIds);
  }
}
