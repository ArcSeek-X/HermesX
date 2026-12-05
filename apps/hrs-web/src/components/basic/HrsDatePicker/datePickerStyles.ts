/** 日期与日期范围选择器共用的尺寸及交互样式。
 * @author Lensgcx (GaoCangxiong)
 */
export const DATE_FIELD_SURFACE_CLASSES =
  'form-field-surface flex items-stretch overflow-hidden';

import type { FormSize } from '../../config/formSize';

/** DatePicker 尺寸档位，复用表单控件共用尺寸。 */
export type HrsDatePickerSize = FormSize;

/** 日期段焦点色，与日期/范围选择器共用。 */
export const DATE_SEGMENT_CLASSES = 'data-[focused=true]:!rounded-sm data-[focused=true]:!bg-primary/10 data-[focused=true]:!text-primary';

/** 年份选项字号与主色选中态。 */
export const YEAR_CELL_CLASSES = '!text-xs !text-foreground-soft data-[selected=true]:!bg-primary data-[selected=true]:!text-primary-foreground rounded-md';

/** 日历触发图标按钮的尺寸与悬停态。 */
export const DATE_TRIGGER_CLASSES = 'flex h-6 w-6 items-center justify-center rounded-sm text-secondary-text transition-colors hover:bg-hover hover:text-foreground';
