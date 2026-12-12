/**
 * 表单控件的共用尺寸配置。集中维护 xs、sm、md、lg 四档对应的字号、高度和圆角类，
 * 供输入框、下拉选择、日期选择和股票搜索等组件按 size 复用，使同档控件的外观一致。
 *
 * @author Lensgcx (GaoCangxiong)
 */

/**
 * 表单控件共用的尺寸档位。
 * 各控件的 size 属性统一使用这四档，并与下方字号、高度、圆角配置的 key 一一对应。
 */
export type FormSize = 'xs' | 'sm' | 'md' | 'lg';

/**
 * 表单控件的文字大小，由组件的 size 属性选择档位。
 * HrsInput 和 HrsNumberField 用于输入区，HrsDatePicker 和 HrsDateRangePicker 用于日期输入文字。
 * HrsDateRangePicker 还用于弹层中的时间输入，HrsSelect 用于触发器、选中值、占位符和选项。
 * StockSearch 用于搜索框文字，StockSearchList 用于候选股票名称。
 * 保留 ! 修饰符，以覆盖 HeroUI 输入控件自带的字号规则。
 */
export const FORM_TEXT_SIZE = {
  xs: '!text-xs',
  sm: '!text-xs',
  md: '!text-sm',
  lg: '!text-sm',
} as const satisfies Record<FormSize, string>;

/**
 * 表单控件的主输入区高度，用于对齐同一尺寸的控件。
 * HrsInput 用于输入框和带插槽的组合容器；HrsNumberField、HrsDatePicker、HrsDateRangePicker 用于输入区容器。
 * HrsSelect 用于下拉触发器，StockSearch 用于搜索框容器。
 * 使用普通高度类，允许支持高度覆盖的组件通过 className 指定自定义高度。
 */
export const FORM_HEIGHT_SIZE = {
  xs: 'h-7',
  sm: 'h-8',
  md: 'h-9',
  lg: 'h-10',
} as const satisfies Record<FormSize, string>;

/**
 * 表单控件的圆角，用于主输入区的外轮廓。
 * HrsInput 用于输入框和带插槽的组合容器；HrsNumberField、HrsDatePicker、HrsDateRangePicker 用于输入区容器。
 * HrsSelect 用于触发器和弹层，StockSearch 用于搜索框容器。
 */
export const FORM_RADIUS_SIZE = {
  xs: 'rounded-sm',
  sm: 'rounded-sm',
  md: 'rounded-md',
  lg: 'rounded-md',
} as const satisfies Record<FormSize, string>;

/** HrsSelect 与树选择器共用的触发器、弹层及展开指示器样式。 */
export const FORM_SELECT_SURFACE = {
  trigger: 'form-field-trigger-surface',
  popover: 'form-popover-surface',
  indicator: 'transition-transform duration-200 data-[open=true]:rotate-180',
} as const;

/** 下拉触发器的内边距，按尺寸档位与 HrsInput 对齐。 */
export const FORM_FIELD_TRIGGER_PADDING_SIZE = {
  xs: 'px-2.5 py-1',
  sm: 'px-2.5 py-1.5',
  md: 'px-3',
  lg: 'px-3.5',
} as const satisfies Record<FormSize, string>;

/**
 * 单选项和复选项的文字字号，按 size 档位映射。
 */
export const FORM_OPTION_LABEL_SIZE = {
  xs: 'text-xs',
  sm: 'text-xs',
  md: 'text-sm',
  lg: 'text-sm',
} as const satisfies Record<FormSize, string>;
