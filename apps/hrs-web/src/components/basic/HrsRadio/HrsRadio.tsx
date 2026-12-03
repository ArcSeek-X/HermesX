/**
 * @file HrsRadio.tsx
 * @description 基于 HeroUI v3 RadioGroup 的单选组封装：以 options 配置表单单选项，统一 Label、Description、FieldError 与圆形控件结构，供表单受控或非受控绑定。
 * @author Lensgcx (GaoCangxiong)
 * @date 2026-12-02
 */

import React, { type ReactNode } from 'react';
import {
  Description,
  FieldError,
  Label,
  Radio,
  RadioGroup,
  type RadioGroupProps,
  type RadioProps,
} from '@heroui/react';
import { cn } from '../../../utils/cn';

/** 单选组尺寸档位，同时缩放圆形控件、白色小圆与文案。 */
export type HrsRadioSize = 'xs' | 'sm' | 'md' | 'lg';

/** 各尺寸档位对应的圆形控件尺寸。 */
const CONTROL_SIZE_STYLES: Record<HrsRadioSize, string> = {
  xs: '!size-3',
  sm: '!size-3.5',
  md: '!size-4',
  lg: '!size-5',
};
/** 各尺寸档位对应的白色小圆尺寸。 */
const DOT_SIZE_STYLES: Record<HrsRadioSize, string> = {
  xs: '!size-2',
  sm: '!size-2.5',
  md: '!size-3',
  lg: '!size-3.5',
};
/** 各尺寸档位对应的文案字号。 */
const LABEL_SIZE_STYLES: Record<HrsRadioSize, string> = {
  xs: 'text-[11px]',
  sm: 'text-[12px]',
  md: 'text-[14px]',
  lg: 'text-[16px]',
};

/** 选项可点击区域基础样式：圆形控件与文案间距。 */
const CONTENT_BASE_STYLES = 'hrs-radio-content items-center gap-2';
/** 圆形控件基础样式：未选中为白色，悬停使用 HeroUI 的 field-hover，选中为主题色实底。 */
const CONTROL_BASE_STYLES = 'hrs-radio-control !border-transparent !bg-[hsl(var(--card))] [.hrs-radio:not([data-selected]):hover_&]:!bg-[var(--field-hover)] [.hrs-radio[data-selected]_&]:!bg-primary [.hrs-radio-invalid_&]:!border-[hsl(var(--danger))]';
/** 白色小圆基础样式：选中时由略大缩放到最终尺寸，同时淡入。 */
const DOT_BASE_STYLES = 'hrs-radio-dot rounded-full bg-[hsl(var(--card))] opacity-0 [scale:1.5] transition-[scale,opacity] duration-300 ease-out motion-reduce:transition-none [.hrs-radio[data-selected]_&]:opacity-100 [.hrs-radio[data-selected]_&]:[scale:0.65]';
/** 选项文案基础样式。 */
const LABEL_BASE_STYLES = 'hrs-radio-label cursor-[inherit] text-foreground select-none';
/** 辅助说明基础样式。 */
const DESCRIPTION_STYLES = 'hrs-radio-description text-xs text-foreground-soft';
/** 错误提示基础样式。 */
const ERROR_STYLES = 'hrs-radio-error text-xs text-danger';

/**
 * 单选组选项数据结构。
 * 继承 HeroUI Radio 原生属性，isDisabled 改名为 disabled；
 * HeroUI Radio 不支持选项级 isInvalid，invalid 用于渲染校验失败描边（组级 isInvalid 会同步到所有选项）。
 */
export interface HrsRadioOptionDef extends Omit<RadioProps, 'children' | 'value' | 'description' | 'errorMessage' | 'isDisabled'> {
  /** 选项唯一值，同时作为表单提交值，必填 */
  value: string;
  /** 选项显示文案，必填 */
  label: ReactNode;
  /** 是否禁用该选项，映射到 Radio 的 isDisabled */
  disabled?: boolean;
  /** 是否校验失败，渲染危险色描边；组级 isInvalid 会同步到所有选项 */
  invalid?: boolean;
  /** 选项辅助说明，渲染在 Radio.Content 之后 */
  description?: ReactNode;
  /** 选项错误提示，存在时优先于 description 渲染 */
  errorMessage?: ReactNode;
  /** 该选项根节点追加的 className */
  className?: string;
}

/**
 * HrsRadio 组件属性。
 * 继承 RadioGroup 原生表单属性（name / isDisabled / isReadOnly / isRequired / isInvalid 等），
 * 仅将 children 固定为 options 渲染，并统一 value / onChange 的回参为选项 value。
 */
export interface HrsRadioProps extends Omit<RadioGroupProps, 'children' | 'value' | 'defaultValue' | 'onChange' | 'description' | 'errorMessage'> {
  /** 单选项数据源，必填；value 需唯一 */
  options: HrsRadioOptionDef[];
  /** 受控选中值，对应 option.value */
  value?: string;
  /** 非受控初始选中值，对应 option.value */
  defaultValue?: string;
  /** 选中值变化回调，回传 option.value */
  onChange?: (value: string) => void;
  /** 分组标题，渲染为 HeroUI Label */
  label?: ReactNode;
  /** 分组说明，渲染为 HeroUI Description */
  description?: ReactNode;
  /** 分组错误提示，渲染为 HeroUI FieldError */
  errorMessage?: ReactNode;
  /** 尺寸档位，默认 md，同时缩放控件、白色小圆与文案 */
  size?: HrsRadioSize;
  /** 选项内容区追加的 className */
  contentClassName?: string;
  /** 圆形控件追加的 className */
  controlClassName?: string;
  /** 选中指示器追加的 className */
  indicatorClassName?: string;
  /** 选项文案追加的 className */
  labelClassName?: string;
}

/**
 * 通用单选组组件。
 *
 * 内部固定为 RadioGroup → Label / Description → Radio.Content → Radio.Control → Radio.Indicator，
 * 调用方只需传 options 与表单绑定值；原生状态属性透传给 RadioGroup。
 *
 * @example
 * ```tsx
 * // 受控
 * <HrsRadio name="plan" label="订阅方案" value={planCode} onChange={setPlanCodeFn}
 *   options={[{ value: 'basic', label: '基础版' }, { value: 'pro', label: '专业版' }]} />
 *
 * // 非受控
 * <HrsRadio name="plan" defaultValue="basic"
 *   options={[{ value: 'basic', label: '基础版' }, { value: 'pro', label: '专业版' }]} />
 * ```
 */
export const HrsRadio: React.FC<HrsRadioProps> = ({
  options,
  value,
  defaultValue,
  onChange,
  label,
  description,
  errorMessage,
  size = 'md',
  className,
  contentClassName,
  controlClassName,
  indicatorClassName,
  labelClassName,
  ...groupProps
}) => (
  <RadioGroup
    {...groupProps}
    value={value}
    defaultValue={defaultValue}
    onChange={onChange}
    className={cn('hrs-radio-group !flex-col !gap-2', className)}
  >
    {label ? <Label className={cn(LABEL_SIZE_STYLES[size], 'text-foreground')}>{label}</Label> : null}
    {description ? <Description className={DESCRIPTION_STYLES}>{description}</Description> : null}

    <div
      className={cn(
        'hrs-radio-options',
        groupProps.orientation === 'horizontal' ? 'flex flex-row flex-wrap gap-2' : 'flex flex-col',
      )}
    >
      {options.map((option) => {
        const {
          value: optionValue,
          label: optionLabel,
          description: optionDescription,
          errorMessage: optionErrorMessage,
          className: optionClassName,
          disabled: isOptionDisabled,
          invalid: isOptionInvalid,
          ...optionProps
        } = option;
        const isOptionInvalidState = isOptionInvalid ?? groupProps.isInvalid;

        return (
          <Radio
            key={optionValue}
            {...optionProps}
            isDisabled={isOptionDisabled}
            value={optionValue}
            className={cn('hrs-radio mr-3', isOptionInvalidState ? 'hrs-radio-invalid' : null, optionClassName)}
          >
            <Radio.Content className={cn(CONTENT_BASE_STYLES, contentClassName)}>
              <Radio.Control className={cn(CONTROL_BASE_STYLES, CONTROL_SIZE_STYLES[size], controlClassName)}>
                <Radio.Indicator className={cn('hrs-radio-indicator', indicatorClassName)}>
                  <span className={cn(DOT_BASE_STYLES, DOT_SIZE_STYLES[size])} />
                </Radio.Indicator>
              </Radio.Control>
              <span className={cn(LABEL_BASE_STYLES, LABEL_SIZE_STYLES[size], labelClassName)}>{optionLabel}</span>
            </Radio.Content>
            {optionErrorMessage ? (
              <span className={ERROR_STYLES}>{optionErrorMessage}</span>
            ) : optionDescription ? (
              <Description className={DESCRIPTION_STYLES}>{optionDescription}</Description>
            ) : null}
          </Radio>
        );
      })}
    </div>

    {errorMessage ? <FieldError className={ERROR_STYLES}>{errorMessage}</FieldError> : null}
  </RadioGroup>
);

export default HrsRadio;
