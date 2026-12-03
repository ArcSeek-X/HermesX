/** 日期与日期范围选择器共用的尺寸及交互样式。
 * @author Lensgcx (GaoCangxiong)
 */
export const DATE_FIELD_SURFACE_CLASSES =
  'form-field-surface flex items-stretch overflow-hidden';

/** DatePicker 尺寸档位。 */
export type HrsDatePickerSize = 'xs' | 'sm' | 'md' | 'lg';

/** 尺寸对应的整体高度 / 圆角，与 HrsInput 对齐。 */
export const SIZE_CLASSES: Record<HrsDatePickerSize, string> = {
  xs: 'h-7 rounded-sm',
  sm: 'h-8 rounded-sm',
  md: 'h-9 rounded-md',
  lg: 'h-10 rounded-md',
};

/**
 * 字号单独作用于 DateField.Input：HeroUI 的 .date-input-group__input 写死 text-base sm:text-sm，
 * 必须用 ! 前缀覆盖，否则 Group 上的字号无法生效、四档看起来一样大。
 */
export const SIZE_TEXT_CLASSES: Record<HrsDatePickerSize, string> = {
  xs: '!text-xs',
  sm: '!text-xs',
  md: '!text-sm',
  lg: '!text-sm',
};

/** 日期段焦点色，与日期/范围选择器共用。 */
export const DATE_SEGMENT_CLASSES = 'data-[focused=true]:!rounded-sm data-[focused=true]:!bg-primary/10 data-[focused=true]:!text-primary';

/** 年份选项字号与主色选中态。 */
export const YEAR_CELL_CLASSES = '!text-xs !text-foreground-soft data-[selected=true]:!bg-primary data-[selected=true]:!text-primary-foreground rounded-md';

/** 日历触发图标按钮的尺寸与悬停态。 */
export const DATE_TRIGGER_CLASSES = 'flex h-6 w-6 items-center justify-center rounded-sm text-secondary-text transition-colors hover:bg-hover hover:text-foreground';
