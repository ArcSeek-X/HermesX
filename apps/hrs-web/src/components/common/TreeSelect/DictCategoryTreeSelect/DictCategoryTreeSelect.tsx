/**
 * @file DictCategoryTreeSelect.tsx
 * @description 基于基础树选择器提供字典分组单选，供字典分类等业务表单使用。
 * @author Lensgcx (GaoCangxiong)
 */
import { useMemo } from 'react';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { BasicTreeSelect, type BasicTreeSelectFieldProps } from '../basicTreeSelect';
import type { DictCategoryDef } from '../../DictCategoryTree/dictCategoryTree.types';
import { normalizeDictSearchFn } from '../../DictCategoryTree/dictTreeSearch';
import { useDictCategoryTreeSelect } from './hooks/useDictCategoryTreeSelect';

/** 字典分组单选的业务属性和共用表单配置。 */
export interface DictCategoryTreeSelectProps extends BasicTreeSelectFieldProps {
  /** 受控分组主键，null 表示未选。 */
  value?: number | null;
  /** 非受控初始分组主键，默认未选。 */
  defaultValue?: number | null;
  /** 已加载的分组树，省略时由组件查询，空数组表示无分组。 */
  treeOption?: DictCategoryDef[];
  /** 可选的「无上级」文案，对应主键 0。 */
  rootOptionLabel?: string;
  /** 选中时回传数字主键，启用无上级选项时可回传 0。 */
  onChange?: (categoryId: number) => void;
}

/**
 * 显示可按名称、编码或拼音搜索的字典分组单选字段。
 * @param props - 分组数据、选中值及字段配置
 * @returns 字典分组树下拉字段
 */
export function DictCategoryTreeSelect({ treeOption, rootOptionLabel, value, defaultValue, placeholder, onChange, ...fieldProps }: DictCategoryTreeSelectProps) {
  const { t } = useUiLanguage();
  const { nodes, loadStatus, selectedPath, isRootSelected, filterNodes, selectCategory, retry } = useDictCategoryTreeSelect({ treeOption, rootOptionLabel, value, defaultValue, onChange });
  const selectedCategory = selectedPath.at(-1);

  /** 选中项与祖先路径只随选择或分组快照变化。 */
  const selectedKeys = useMemo(() => isRootSelected ? [0] : selectedCategory ? [selectedCategory.id] : [], [isRootSelected, selectedCategory]);
  const initialExpandedKeys = useMemo(
    () => selectedPath.slice(0, -1).map(category => category.id),
    [selectedPath],
  );
  const nodeSearchConfig = useMemo(() => ({
    placeholder: t('component.dictCategoryTree.search'),
    clearLabel: t('component.dictCategoryTree.clearSearch'),
    noMatchMessage: t('component.dictCategoryTree.noMatch'),
    normalize: normalizeDictSearchFn,
    filterNodes,
  }), [filterNodes, t]);

  return (
    <BasicTreeSelect
      nodes={nodes}
      selectedKeys={selectedKeys}
      selectedLabel={isRootSelected ? rootOptionLabel : selectedCategory?.dictCategoryName}
      initialExpandedKeys={initialExpandedKeys}
      placeholder={placeholder ?? t('component.dictCategoryTreeSelect.placeholder')}
      nodeSearchConfig={nodeSearchConfig}
      disallowEmptySelection
      loadStatus={loadStatus}
      loadErrorMessage={t('component.dictCategoryTreeSelect.loadError')}
      emptyMessage={t('component.dictCategoryTreeSelect.empty')}
      onSelectionChange={selectCategory}
      onRetry={retry}
      {...fieldProps}
    />
  );
}
