/**
 * 字典树本地搜索：预建名称/编码/拼音索引，过滤时保留祖先及命中分组的完整子树。
 * 仅生成展示数据，不修改接口快照或当前业务选择。
 * @author Lensgcx (GaoCangxiong)
 */
import { pinyin } from 'pinyin-pro';
import type { DictCategoryDef } from './dictCategoryTree.types';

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

/** 搜索结果展开所有可展开节点，让深层匹配直接可见。 */
export function queryDictExpandedIdsFn(dictCategoriesData: DictCategoryDef[]): number[] {
  return dictCategoriesData.flatMap(dictCategoryData => dictCategoryData.children.length
    ? [dictCategoryData.id, ...queryDictExpandedIdsFn(dictCategoryData.children)] : []);
}
