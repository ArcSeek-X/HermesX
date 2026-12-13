/**
 * @file useDictCategoryTreeSelect.ts
 * @description 管理字典分组快照、接口加载、搜索与单选主键，供字典分组树选择器使用。
 * @author Lensgcx (GaoCangxiong)
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Key } from 'react-aria-components';
import { dictionaryApi } from '@/api/system/dictionary';
import type { DictCategoryDef } from '../../../DictCategoryTree/dictCategoryTree.types';
import { filterDictCategoriesFn, normalizeDictSearchFn, queryDictSearchIndexFn, queryDictTreeNodesFn } from '../../../DictCategoryTree/dictTreeSearch';

/** 空树复用同一引用，等待请求时不反复构建索引。 */
const EMPTY_CATEGORIES: DictCategoryDef[] = [];

/** 以请求代次关联结果，重试期间不展示上次失败。 */
type CategoryRequestResult = {
  attempt: number;
  status: 'ready';
  categories: DictCategoryDef[];
} | {
  attempt: number;
  status: 'error';
};

interface DictCategorySelectionOptions {
  /** 已加载的分组快照，省略时读取分组接口。 */
  treeOption?: DictCategoryDef[];
  /** 可选的无上级选项文案，对应主键 0。 */
  rootOptionLabel?: string;
  /** 受控主键数组，单选取第一项，空数组表示未选。 */
  value?: readonly number[];
  /** 非受控的初始主键数组。 */
  defaultValue?: readonly number[];
  /** 回传显式选择的分组主键、本次新增的分组和全部选中分组；分组不含 `children`，虚拟「无上级」只有主键。 */
  onChange?: (
    categoryIds: number[],
    currentCategory: Omit<DictCategoryDef, 'children'> | null,
    categories: Omit<DictCategoryDef, 'children'>[],
  ) => void;
}

/**
 * 查找选中分组的路径，用于回显和初始展开。
 * @param categories - 候选分组树
 * @param categoryId - 分组主键
 * @returns 根到匹配节点的路径，无匹配时为空
 */
function findCategoryPath(categories: DictCategoryDef[], categoryId: number): DictCategoryDef[] {
  for (const category of categories) {
    if (category.id === categoryId) return [category];
    const childPath = findCategoryPath(category.children, categoryId);
    if (childPath.length) return [category, ...childPath];
  }
  return [];
}

/**
 * 按分组主键建立索引，去掉子节点，供选择回调使用。
 * @param categories - 候选分组树
 * @returns 分组主键到分组自身字段的映射
 */
function collectCategoryNodes(categories: DictCategoryDef[], index = new Map<number, Omit<DictCategoryDef, 'children'>>()) {
  for (const category of categories) {
    const { children, ...categoryFields } = category;
    index.set(category.id, categoryFields);
    collectCategoryNodes(children, index);
  }
  return index;
}

/**
 * 一次性收集分组主键，供选中校验使用。
 * @param categories - 候选分组树
 * @returns 按树顺序排列的分组主键
 */
function collectCategoryIds(categories: DictCategoryDef[]): number[] {
  const ids: number[] = [];
  const visit = (children: DictCategoryDef[]) => {
    for (const category of children) {
      ids.push(category.id);
      visit(category.children);
    }
  };
  visit(categories);
  return ids;
}

/**
 * 提供字典分组候选树和单选操作。
 * @param options - 可选的外部数据、受控值、初始值和选择回调
 * @returns 可渲染节点、搜索与选中结果，以及加载状态和重试入口
 */
export function useDictCategoryTreeSelect({ treeOption, rootOptionLabel, value, defaultValue = [], onChange }: DictCategorySelectionOptions) {
  const [categoryId, setCategoryId] = useState<number | null>(defaultValue[0] ?? null);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<CategoryRequestResult>();
  const usesProvidedCategories = treeOption !== undefined;

  useEffect(() => {
    if (usesProvidedCategories) return;
    let active = true;
    // 延迟启动，使 StrictMode 清理后的首次 effect 不会发出重复请求。
    void Promise.resolve().then(async () => {
      if (!active) return;
      try {
        const loadedCategories = await dictionaryApi.queryCategoriesFn();
        if (active) setResult({ attempt, status: 'ready', categories: loadedCategories });
      } catch {
        if (active) setResult({ attempt, status: 'error' });
      }
    });
    return () => { active = false; };
  }, [attempt, usesProvidedCategories]);

  const currentResult = result?.attempt === attempt ? result : undefined;
  const loadStatus: 'loading' | CategoryRequestResult['status'] = usesProvidedCategories ? 'ready' : currentResult?.status ?? 'loading';
  const availableCategories = treeOption ?? (currentResult?.status === 'ready' ? currentResult.categories : EMPTY_CATEGORIES);
  const rootOption = useMemo(() => rootOptionLabel ? { id: 0, label: rootOptionLabel } : null, [rootOptionLabel]);
  const nodes = useMemo(() => {
    const categoryNodes = queryDictTreeNodesFn(availableCategories);
    return rootOption ? [rootOption, ...categoryNodes] : categoryNodes;
  }, [availableCategories, rootOption]);
  const selectedId = value === undefined ? categoryId : value[0] ?? null;
  const isRootSelected = selectedId === 0 && rootOption !== null;
  const selectedPath = useMemo(
    () => selectedId == null ? [] : findCategoryPath(availableCategories, selectedId),
    [availableCategories, selectedId],
  );

  /** 仅用于校验选中主键是否属于当前快照，不触发拼音索引。 */
  const categoryIdSet = useMemo(() => new Set(collectCategoryIds(availableCategories)), [availableCategories]);
  /** 回调里回传分组自身字段，不含整棵子树。 */
  const categoryNodeIndex = useMemo(() => collectCategoryNodes(availableCategories), [availableCategories]);

  /** 拼音索引只在首次搜索时构建，同一份快照内复用。 */
  const searchIndexRef = useRef<{ source: DictCategoryDef[]; index: Map<number, string[]> } | undefined>(undefined);

  const filterNodes = useCallback((query: string) => {
    if (searchIndexRef.current?.source !== availableCategories) {
      searchIndexRef.current = { source: availableCategories, index: queryDictSearchIndexFn(availableCategories) };
    }
    const matchingNodes = queryDictTreeNodesFn(filterDictCategoriesFn(availableCategories, query, searchIndexRef.current.index));
    return rootOption && normalizeDictSearchFn(rootOption.label).includes(query) ? [rootOption, ...matchingNodes] : matchingNodes;
  }, [availableCategories, rootOption]);

  /** 接受当前快照中的数字主键，以及启用时的无上级选项。 */
  const selectCategory = useCallback((keys: Key[]) => {
    const [nextId] = keys;
    if (typeof nextId !== 'number' || !(categoryIdSet.has(nextId) || (nextId === 0 && rootOption))) return false;
    if (value === undefined) setCategoryId(nextId);
    const selectedCategoryNode = categoryNodeIndex.get(nextId);
    // 虚拟「无上级」没有分组记录，只有主键，此时不提供当前分组。
    onChange?.([nextId], selectedCategoryNode ?? null, selectedCategoryNode ? [selectedCategoryNode] : []);
    return true;
  }, [categoryIdSet, categoryNodeIndex, onChange, rootOption, value]);

  /** 发起下一次读取，上一代请求完成后不会覆盖它。 */
  const retry = useCallback(() => {
    setAttempt(previous => previous + 1);
  }, []);

  return {
    /** 由当前快照转换的 Tree 节点，供选择器渲染。 */
    nodes,
    /** 分组快照的加载阶段，外部传入时恒为 ready。 */
    loadStatus,
    /** 选中分组从根到自身的路径，用于名称回显与祖先展开。 */
    selectedPath,
    /** 是否选中无上级选项。 */
    isRootSelected,
    /** 按名称、编码或拼音过滤并转换为 Tree 节点。 */
    filterNodes,
    /** 应用单选的数字主键；非当前快照中的标识返回 false。 */
    selectCategory,
    /** 重新请求分组快照，供失败提示中的重试按钮使用。 */
    retry,
  };
}
