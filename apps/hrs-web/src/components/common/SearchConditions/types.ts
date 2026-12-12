/** 公共筛选器的数据契约；字段名由页面配置，操作符由控件语义推导。
 * @author Lensgcx (GaoCangxiong)
 */

import type { CountryMarketOptionDef } from '../CountryMarketSelect/types';

/** 日期范围控件的草稿及API值；端点为 yyyy-MM-dd 字符串。 */
export interface SearchDateRangeValueDef {
  /** 范围起始日期。 */
  start: string;
  /** 范围结束日期。 */
  end: string;
}

/** 控件草稿及API支持的值；多选保留数组，日期范围保留 start/end 结构。 */
export type SearchValueDef = string | number | boolean | (string | number)[] | SearchDateRangeValueDef;

/** 可直接放入请求filterList的条件，不包含控件配置或显示文案。 */
export interface SearchFilterDef {
  /** 接口字段名，使用Java DTO规定的名称。 */
  fieldName: string;
  /** 比较方式；具体接口仍负责白名单校验。 */
  comparison: 'LIKE' | 'EQUAL' | 'IN';
  /** 原始业务值，数值0保留，空文本不输出。 */
  fieldValue: SearchValueDef;
}

/** 选择控件共用选项；value的类型就是最终fieldValue的类型。 */
export interface SearchOptionDef {
  /** 业务值，空字符串可作为“不限”选项。 */
  value: string | number;
  /** 显示名称。 */
  label: string;
  /** 是否禁用该选项，默认false。 */
  isDisabled?: boolean;
}

/** 每一项描述一个筛选控件，fieldName在同一组件中必须唯一。 */
export type SearchConditionDef = {
  /** 可选控件宽度，单位px；输入/选择类默认200，checkbox/radio默认按内容排布。 */
  width?: number;
  /** API字段名，同时作为控件标识。 */
  fieldName: string;
  /** 可选字段标题，配置时显示在控件上方；与placeholder独立。 */
  fieldLabel?: string;
  /** 独立的占位文案；未配置时不显示，不回退到fieldLabel。 */
  placeholder?: string;
  /** 当前条件是否禁用，默认false；禁用条件不输出。 */
  disabled?: boolean;
} & (
    | { formType: 'text' | 'textarea'; maxLength?: number }
    | { formType: 'stockSearch' }
    | { formType: 'numberField'; min?: number; max?: number; step?: number; hideControls?: boolean; vertical?: boolean; formatOptions?: Intl.NumberFormatOptions }
    | { formType: 'datetime'; min?: string; max?: string }
    | { formType: 'datetimeRange'; min?: string; max?: string }
    | { formType: 'select'; selectionMode?: 'single' | 'multiple'; option: SearchOptionDef[] }
    // 不传option为布尔框；传入数组（含空数组）为多选组，min/max限制勾选数量。
    | { formType: 'checkbox'; option?: never }
    | { formType: 'checkbox'; option: SearchOptionDef[]; min?: number; max?: number }
    | { formType: 'radio'; option: SearchOptionDef[] }
    // 开关支持自定义绑定值：label 显示在开关右侧，未配置开/关值时保持布尔语义。
    | {
        formType: 'switch';
        /** 开关右侧的内联标签，与上方 fieldLabel 独立，可同时显示。 */
        label?: string;
        /** 打开时输出的值，默认 true。 */
        activeValue?: boolean | string | number;
        /** 关闭时输出的值，默认 false。 */
        inactiveValue?: boolean | string | number;
        /** 初始选中态对应的绑定值；只影响控件显示，条件输出仍以用户操作后的草稿为准。 */
        value?: boolean | string | number;
      }
    | { formType: 'countryMarketSelect'; option: CountryMarketOptionDef[]; selectionMode?: 'single' | 'multiple'; groupBy?: 'A-Z' | 'flattening' }
    // 组织树自行请求组织数据，不接收 option；多选时输出主键数组（IN），单选输出单个主键（EQUAL）。
    | { formType: 'organizationSelectTree'; selectionMode?: 'single' | 'multiple' }
    // 字典控件同样自行请求选项，只接收字典编码；多选输出键值数组（IN），单选输出单个键值（EQUAL）。
    | { formType: 'dictSelect'; dictCode: string; selectionMode?: 'single' | 'multiple' }
  );

/** 配置驱动的公共筛选器，内部管理草稿，外部直接接收标准filterList。 */
export interface SearchConditionsProps {
  /** 字段配置，必填；显示顺序与数组一致。 */
  conditionsData: SearchConditionDef[];
  /** 查询/回车/重置时提交标准条件，必填；重置提交空数组。 */
  onQueryFn: (searchFiltersData: SearchFilterDef[]) => void;
  /** 输入或选择变化时同步标准条件，默认不处理；不自动请求接口。 */
  onChangeFn?: (searchFiltersData: SearchFilterDef[]) => void;
  /** 禁用整个筛选器，默认false。 */
  isDisabledState?: boolean;
  /** 筛选控件和操作按钮的尺寸，默认 sm。 */
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** 查询按钮文案，默认使用公共翻译。 */
  queryLabel?: string;
  /** 重置按钮文案，默认使用公共翻译。 */
  resetLabel?: string;
  /** 外层布局附加样式，默认展示首行，通过更多按钮动画展开剩余条件。 */
  className?: string;
}
