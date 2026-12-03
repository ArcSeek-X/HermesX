



/**
 * 表单控件的文字大小，由组件的 size 属性选择档位。
 * HrsInput 和 HrsNumberField 用于输入区，HrsDatePicker 和 HrsDateRangePicker 用于日期输入文字。
 * HrsDateRangePicker 还用于弹层中的时间输入，HrsSelect 用于触发器、选中值、占位符和选项。
 * StockSearch 用于搜索框文字，StockSearchList 用于候选股票名称。
 * 保留 ! 修饰符，以覆盖 HeroUI 输入控件自带的字号规则。
 */
export const FORM_TEXT_SIZE_CLASSES = {
  xs: '!text-xs',
  sm: '!text-xs',
  md: '!text-sm',
  lg: '!text-sm',
} as const;

/**
 * 表单控件的主输入区高度，用于对齐同一尺寸的控件。
 * HrsInput 用于输入框和带插槽的组合容器；HrsNumberField、HrsDatePicker、HrsDateRangePicker 用于输入区容器。
 * HrsSelect 用于下拉触发器，StockSearch 用于搜索框容器。
 * 使用普通高度类，允许支持高度覆盖的组件通过 className 指定自定义高度。
 */
export const FORM_HEIGHT_CLASSES = {
  xs: 'h-7',
  sm: 'h-8',
  md: 'h-9',
  lg: 'h-10',
} as const;

/**
 * 表单控件的圆角，用于主输入区的外轮廓。
 * HrsInput 用于输入框和带插槽的组合容器；HrsNumberField、HrsDatePicker、HrsDateRangePicker 用于输入区容器。
 * HrsSelect 用于触发器和弹层，StockSearch 用于搜索框容器。
 */
export const FORM_RADIUS_CLASSES = {
  xs: 'rounded-sm',
  sm: 'rounded-sm',
  md: 'rounded-md',
  lg: 'rounded-md',
} as const;
