/**
 * @file HrsSwitch.tsx
 * @description 基于 HeroUI v3 Switch 的开关封装：保留原生表单能力，统一 Label、Description、FieldError 与滑轨/滑块结构。
 * @author Lensgcx (GaoCangxiong)
 * @date 2026-12-04
 */

import { type ReactNode } from 'react';
import {
  Description,
  FieldError,
  Label,
  Switch,
  type SwitchRootProps,
} from '@heroui/react';
import { cn } from '../../../utils/cn';
import type { FormSize } from '../../config/formSize';

/** 开关尺寸档位，复用表单控件共用尺寸；xs 为项目扩展档位。 */
export type HrsSwitchSize = FormSize;

/** xs 基于 HeroUI 的 sm 缩小滑轨和滑块，提示缩进等于滑轨宽度加上 gap-2。 */
const SWITCH_SIZE_STYLES: Record<HrsSwitchSize, {
  heroSize: NonNullable<SwitchRootProps['size']>;
  control?: string;
  thumb?: string;
  label: string;
  messagePadding: string;
}> = {
  xs: {
    heroSize: 'sm',
    control: '!h-3.5 !w-7',
    thumb: '!h-2.5 !w-3.5 ![--switch-thumb-offset:calc(100%-0.875rem-var(--spacing))]',
    label: 'text-xs',
    messagePadding: 'ps-9',
  },
  sm: { heroSize: 'sm', label: 'text-xs', messagePadding: 'ps-10' },
  md: { heroSize: 'md', label: 'text-sm', messagePadding: 'ps-12' },
  lg: { heroSize: 'lg', label: 'text-sm', messagePadding: 'ps-14' },
};
/**
 * 开关绑定值的类型：布尔、字符串或数字。
 * value / activeValue / inactiveValue 都使用该类型，三者需保持同一类型；
 * 未指定 activeValue / inactiveValue 时默认使用 true / false，即布尔绑定值。
 */
export type HrsSwitchValue = boolean | string | number;

/**
 * HrsSwitch 组件属性。
 * 继承 HeroUI Switch 原生表单属性（isSelected / defaultSelected / isDisabled / isReadOnly / isRequired 等），
 * 并通过 value 与 activeValue / inactiveValue 提供绑定值能力：
 * 打开时 value 等于 activeValue（默认 true），关闭时等于 inactiveValue（默认 false）。
 * label / description / errorMessage 作为独立属性渲染。
 */
export interface HrsSwitchProps<TValue extends HrsSwitchValue = boolean>
  extends Omit<SwitchRootProps, 'children' | 'size' | 'value' | 'onChange'> {
  /** 绑定值：开关打开时等于 activeValue，关闭时等于 inactiveValue。 */
  value?: TValue;
  /** 开关打开时的值，默认 true。 */
  activeValue?: TValue;
  /** 开关关闭时的值，默认 false。 */
  inactiveValue?: TValue;
  /** 可见标签，渲染为 HeroUI Label；无可见标签时需传 aria-label。 */
  label?: ReactNode;
  /** 是否禁用（HeroUI 原生属性）。 */
  isDisabled?: boolean;
  /** 是否必填（HeroUI 原生属性）。 */
  isRequired?: boolean;
  /** 尺寸档位，默认 md。 */
  size?: HrsSwitchSize;
  /** 辅助说明，渲染为 HeroUI Description。 */
  description?: ReactNode;
  /** 错误提示，存在时优先于 description 渲染。 */
  errorMessage?: ReactNode;
  /** 受控选中状态；未传 value 时用于直接控制开关（HeroUI 原生属性）。 */
  isSelected?: boolean;
  /** 非受控初始选中状态（HeroUI 原生属性）。 */
  defaultSelected?: boolean;
  /** 是否只读，可选中但不可切换（HeroUI 原生属性）。 */
  isReadOnly?: boolean;
  /** 绑定值变化回调，回传 activeValue 或 inactiveValue。 */
  onChange?: (value: TValue) => void;
  /** 可选图标，渲染在滑块内。 */
  thumbIconNode?: ReactNode;
  /** 可点击内容区追加的 className。 */
  contentClassName?: string;
  /** 滑轨追加的 className。 */
  controlClassName?: string;
  /** 滑块追加的 className。 */
  thumbClassName?: string;
  /** 标签追加的 className。 */
  labelClassName?: string;
}

/**
 * 通用开关组件。
 *
 * 内部固定为 Switch → Switch.Content → Switch.Control → Switch.Thumb。
 * 绑定值模式：value 打开时等于 activeValue，关闭时等于 inactiveValue。
 * 也可直接用 HeroUI 原生的 isSelected/defaultSelected 控制选中状态。
 *
 * @example
 * ```tsx
 * // 布尔绑定值
 * <HrsSwitch label="启用通知" value={enabled} onChange={setEnabledFn} />
 *
 * // 自定义开/关值
 * <HrsSwitch label="状态" value={status} activeValue="on" inactiveValue="off" onChange={setStatusFn} />
 *
 * // 非受控 + 说明
 * <HrsSwitch label="启用通知" defaultSelected description="开启后将接收更新提醒" />
 * ```
 */
export const HrsSwitch = <TValue extends HrsSwitchValue = boolean,>({
  value,
  activeValue,
  inactiveValue,
  isSelected,
  defaultSelected,
  onChange,
  label,
  description,
  errorMessage,
  size = 'md',
  thumbIconNode,
  className,
  contentClassName,
  controlClassName,
  thumbClassName,
  labelClassName,
  ...switchProps
}: HrsSwitchProps<TValue>) => {
  // 当前尺寸对应的 HeroUI 档位与滑轨 / 滑块 / 字号类名。
  const sizeStyles = SWITCH_SIZE_STYLES[size];
  // 说明与错误提示与标签文字左对齐；无可见标签时贴近滑轨左侧。
  const messagePadding = label ? sizeStyles.messagePadding : 'ps-0';
  // 未显式传入时，打开 / 关闭值默认是布尔 true / false。
  const resolvedActiveValue = (activeValue ?? true) as TValue;
  const resolvedInactiveValue = (inactiveValue ?? false) as TValue;
  // 传了 value 就以绑定值为准，否则回退到 HeroUI 原生的 isSelected。
  const isSelectedState = value !== undefined ? Object.is(value, resolvedActiveValue) : isSelected;

  // HeroUI 只回传 boolean，这里翻译成业务绑定的开 / 关值后再上抛。
  const handleSelectedChangeFn = (nextSelected: boolean) => {
    onChange?.(nextSelected ? resolvedActiveValue : resolvedInactiveValue);
  };

  return (
  <Switch
    {...switchProps}
    isSelected={isSelectedState}
    defaultSelected={defaultSelected}
    onChange={handleSelectedChangeFn}
    size={sizeStyles.heroSize}
    className={cn(
      'hrs-switch',
      'group/hrs-switch',
      '[--switch-control-bg-checked:hsl(var(--primary))]',
      '[--switch-control-bg-checked-hover:hsl(var(--primary)/0.85)]',
      '[--switch-control-bg:hsl(var(--muted))]',
      '[--switch-control-bg-hover:color-mix(in_oklab,hsl(var(--muted)),hsl(var(--foreground))_10%)]',
      className,
    )}
  >
    <Switch.Content className={cn('items-center gap-2', contentClassName)}>
      <Switch.Control className={cn(sizeStyles.control, controlClassName)}>
        <Switch.Thumb
          className={cn(
            'group-data-[selected=true]/hrs-switch:bg-card!',
            'group-data-[selected=true]/hrs-switch:text-primary!',
            sizeStyles.thumb,
            thumbClassName,
          )}>
          {thumbIconNode ? <Switch.Icon>{thumbIconNode}</Switch.Icon> : null}
        </Switch.Thumb>
      </Switch.Control>
      {label ? (
        <Label
          className={cn(
            'hrs-switch-label cursor-[inherit] text-foreground select-none',
            sizeStyles.label,
            labelClassName,
          )}>
          {label}
        </Label>
      ) : null}
    </Switch.Content>
    {errorMessage ? (
      <FieldError className={cn('hrs-switch-errorMessage text-xs text-danger', messagePadding)}>{errorMessage}</FieldError>
    ) : description ? (
      <Description className={cn('hrs-switch-description text-xs text-foreground-soft', messagePadding)}>{description}</Description>
    ) : null}
  </Switch>
  );
};

export default HrsSwitch;
