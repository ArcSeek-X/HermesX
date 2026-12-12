/** 筛选草稿到API条件的唯一转换：供变化通知与查询提交共用。
 * @author Lensgcx (GaoCangxiong)
 */
import type { SearchConditionDef, SearchFilterDef, SearchValueDef, SearchOptionDef } from '../types';

/**
 * 是否多选语义：复选组、多选下拉、多选国家/市场、多选组织树均为 IN。
 * @param conditionData - 单个筛选项配置
 * @returns 属于多选语义时返回 true
 */
function isMultipleSearchConditionFn(conditionData: SearchConditionDef): boolean {
  return (conditionData.formType === 'checkbox' && conditionData.option !== undefined)
    || ((conditionData.formType === 'select'
      || conditionData.formType === 'countryMarketSelect'
      || conditionData.formType === 'organizationSelectTree'
      || conditionData.formType === 'dictSelect')
      && conditionData.selectionMode === 'multiple');
}

/**
 * 草稿值是否为空：空文本、空数组与未填写均不进入filterList。
 * @param searchValueData - 草稿中的业务值，可能为undefined
 * @returns 为空时返回true；false与0均视为有效值
 */
function isEmptySearchValueFn(searchValueData: SearchValueDef | undefined): boolean {
  return searchValueData === undefined
    || searchValueData === ''
    || (Array.isArray(searchValueData) && searchValueData.length === 0);
}

/**
 * 比较方式由控件语义推导，不从页面接收。
 * @param searchConditionData - 单个筛选项配置，决定比较方式
 * @returns 文本为LIKE，多选为IN，其余为EQUAL
 */
function querySearchComparisonFn(searchConditionData: SearchConditionDef): SearchFilterDef['comparison'] {
  if (searchConditionData.formType === 'text' || searchConditionData.formType === 'textarea') return 'LIKE';
  if (isMultipleSearchConditionFn(searchConditionData)) return 'IN';
  return 'EQUAL';
}

/**
 * 把草稿值转换为可直接放入请求的filterList；变化通知与查询提交共用此入口。
 * @param searchConditionsData - 筛选项配置数组，决定字段顺序、比较方式与禁用态
 * @param searchValuesData - 当前草稿值字典，键为fieldName，值为业务原始值
 * @returns 按配置顺序排列的条件数组，已剔除空值与禁用项
 */
export function querySearchFiltersFn(
  searchConditionsData: SearchConditionDef[], // 筛选项配置数组，决定字段顺序、比较方式与禁用态
  searchValuesData: Record<string, SearchValueDef>, // 当前草稿值字典，键为fieldName，值为业务原始值
): SearchFilterDef[] {
  return searchConditionsData.flatMap(searchConditionData => {
    const searchRawValueData = searchValuesData[searchConditionData.fieldName];
    // 字符串统一去首尾空白；数字0与布尔false不受影响。
    const searchValueData = typeof searchRawValueData === 'string' ? searchRawValueData.trim() : searchRawValueData;
    if (searchConditionData.disabled || isEmptySearchValueFn(searchValueData)) return [];
    return [{
      fieldName: searchConditionData.fieldName,
      comparison: querySearchComparisonFn(searchConditionData),
      fieldValue: searchValueData,
    }];
  });
}

/**
 * 单选控件的字符串标识还原为原始业务值，保留数字0与字符串编码的区别。
 * @param searchOptionsData - 该控件的选项配置，value即最终业务值
 * @param searchKeyCode - 控件回传的选中标识，空值用''或null表示
 * @returns 匹配到的原始value；未匹配或清空时返回空字符串
 */
export function querySearchOptionValueFn(
  searchOptionsData: SearchOptionDef[], // 该控件的选项配置，value即最终业务值
  searchKeyCode: string | number | null, // 控件回传的选中标识，空值用''或null表示
): string | number {
  return searchOptionsData.find(searchOptionData => String(searchOptionData.value) === String(searchKeyCode))?.value ?? '';
}

/**
 * 多选控件的字符串标识还原为业务值数组，按配置顺序输出。
 * @param searchOptionsData - 该控件的选项配置，决定输出顺序与原始value类型
 * @param searchKeysData - 控件回传的选中标识数组，可含数字0与字符串编码
 * @returns 按配置顺序排列的原始value数组；无匹配时为空数组
 */
export function querySearchSelectionFn(
  searchOptionsData: SearchOptionDef[], // 该控件的选项配置，决定输出顺序与原始value类型
  searchKeysData: (string | number)[], // 控件回传的选中标识数组，可含数字0与字符串编码
): (string | number)[] {
  const searchSelectedCodesData = new Set(searchKeysData.map(String));
  return searchOptionsData
    .filter(searchOptionData => searchSelectedCodesData.has(String(searchOptionData.value)))
    .map(searchOptionData => searchOptionData.value);
}
