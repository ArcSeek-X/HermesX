/**
 * HrsInput —— 基于 HeroUI Input 封装的通用输入框（基础层）。
 *
 * - size 控制高度 / 字号 / 圆角：xs(h-7) / sm(h-8) / md(h-9) / lg(h-10)，默认 sm。
 * - 原生属性（value / type / onChange 等）经 ...props 透传。
 * - prefixNode / suffixNode：传入任一时切换为 HeroUI InputGroup 组合（边框由外层 group 承载）。
 * - clearable：默认开启，输入框有内容且非只读时显示右侧「×」清除按钮（绝对定位，不切换结构，打字不丢焦点）。
 * - 密码场景请用 PasswordInput。
 * @author Lensgcx (GaoCangxiong)
 */
import type * as React from 'react';
import { useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Input as HeroInput, InputGroup } from '@heroui/react';
import { cn } from '../../../utils/cn';
import { FORM_HEIGHT_SIZE, FORM_RADIUS_SIZE, FORM_TEXT_SIZE, type FormSize } from '../../config/formSize';

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  /** 尺寸，控制高度、字号与圆角，默认 'sm'。 */
  size?: FormSize;
  /** 输入框上方的可见标签。传入 label 或 description 时，className 应用于字段容器。 */
  label?: React.ReactNode;
  /** 输入框下方的辅助说明，通过 aria-describedby 关联。 */
  description?: React.ReactNode;
  /** 左侧插槽（如图标）；传入即切换为 InputGroup 组合结构。 */
  prefixNode?: React.ReactNode;
  /** 右侧插槽（如可见性切换）；传入即切换为 InputGroup 组合结构。 */
  suffixNode?: React.ReactNode;
  /** 是否显示右侧清除按钮，默认 true（无内容 / 只读时不显示）。 */
  clearable?: boolean;
  /** 清除按钮的无障碍标签，默认 '清除'。 */
  clearLabel?: string;
}

export const HrsInput = ({
  className = '',
  size = 'sm',
  label,
  description,
  id,
  'aria-describedby': ariaDescribedBy,
  prefixNode,
  suffixNode,
  clearable = true,
  clearLabel = '清除',
  ...props
}: InputProps) => {
  const generatedInputId = useId();
  const hasLabel = Boolean(label);
  const hasDescription = Boolean(description);
  const hasFieldWrapper = hasLabel || hasDescription;
  const inputId = id ?? (hasLabel ? generatedInputId : props.name ?? generatedInputId);
  const descriptionId = hasDescription ? `${generatedInputId}-description` : undefined;
  const describedBy = [ariaDescribedBy, descriptionId].filter(Boolean).join(' ') || undefined;
  const controlClassName = hasFieldWrapper ? undefined : className;
  const inputRef = useRef<HTMLInputElement>(null);

  // 受控 / 非受控分流：clearable 依赖当前显示值判断是否显示 ×。
  const isControlled = props.value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(
    String(props.value ?? props.defaultValue ?? ''),
  );
  const displayValue = isControlled ? (props.value as string) : internalValue;

  // 传了 value 却没传 onChange/readOnly 时，react-aria 会告警；语义即只读展示，这里自动补 readOnly。
  const isReadOnlyView = props.value !== undefined && props.onChange === undefined;
  const hasSlots = Boolean(prefixNode) || Boolean(suffixNode);
  const showClear = clearable && !isReadOnlyView && String(displayValue ?? '').length > 0;

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!isControlled) setInternalValue(event.target.value);
    props.onChange?.(event);
  };

  // 有插槽时边框由 group 承载；clearable 时 w-full 填满外层容器并留出清除按钮空间。
  const inputClassName = cn(
    hasSlots ? 'w-full' : cn('form-field-surface', clearable || hasFieldWrapper ? 'w-full' : 'w-50'),
    FORM_HEIGHT_SIZE[size],
    FORM_RADIUS_SIZE[size],
    FORM_TEXT_SIZE[size],
    clearable && 'pr-7',
  );

  const heroProps = {
    id: inputId,
    className: inputClassName,
    ...props,
    'aria-describedby': describedBy,
    onChange: handleChange,
    readOnly: props.readOnly ?? (isReadOnlyView ? true : undefined),
    style: props.style,
  };

  // 构造 value='' 的变更上抛（兼容 onValueChange）；非受控同步清空镜像值与底层 DOM 值。
  const handleClear = () => {
    if (!isControlled) {
      setInternalValue('');
      if (inputRef.current) inputRef.current.value = '';
    }
    const event = { target: { value: '' } } as unknown as React.ChangeEvent<HTMLInputElement>;
    props.onChange?.(event);
    (props as { onValueChange?: (value: string) => void }).onValueChange?.('');
  };

  // 有右侧插槽时清除按钮并入插槽内部，避免绝对定位压住插槽图标；无插槽时仍贴右缘。
  const inlineClearButton = showClear && suffixNode ? (
    <button
      type="button"
      aria-label={clearLabel}
      onClick={handleClear}
      className="flex items-center text-muted-text transition-colors hover:text-foreground"
    >
      <X aria-hidden className="h-3.5 w-3.5" />
    </button>
  ) : null;

  const clearButton = showClear && !suffixNode ? (
    <button
      type="button"
      aria-label={clearLabel}
      onClick={handleClear}
      className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center text-muted-text transition-colors hover:text-foreground"
    >
      <X aria-hidden className="h-3.5 w-3.5" />
    </button>
  ) : null;

  const inputNode = !hasSlots ? (
    <HeroInput {...(heroProps as object)} ref={inputRef} className={cn(heroProps.className, !clearable && controlClassName)} />
  ) : (
    // 有插槽：用 HeroUI InputGroup 承载边框，插槽落入 Prefix / Suffix，避免 React 节点透传到 <input>。
    // form-field-surface 的 --border-width-field 会让 HeroUI 在插槽与输入域之间画分隔线，归零以对齐官方默认外观。
    <InputGroup.Root
      className={cn(
        'w-50 form-field-surface min-h-0 [--border-width-field:0px]',
        FORM_HEIGHT_SIZE[size],
        FORM_RADIUS_SIZE[size],
        FORM_TEXT_SIZE[size],
        (clearable || hasFieldWrapper) && 'w-full',
        !clearable && controlClassName,
      )}
      style={heroProps.style as React.CSSProperties}
    >
      {prefixNode ? <InputGroup.Prefix>{prefixNode}</InputGroup.Prefix> : null}
      <InputGroup.Input {...(heroProps as object)} ref={inputRef} />
      {suffixNode || inlineClearButton ? (
        <InputGroup.Suffix className="flex items-center gap-1">
          {inlineClearButton}
          {suffixNode}
        </InputGroup.Suffix>
      ) : null}
    </InputGroup.Root>
  );

  // clearable：外层 relative 容器默认 w-50（显式宽度，避免被 CSS Grid 拉伸），
  // 输入框 w-full 填满容器，清除按钮贴输入框右缘内侧；传 w-full / col-span 时由 tailwind-merge 覆盖为全宽。
  const control = clearable ? (
    <div className={cn('relative flex items-center', hasFieldWrapper ? 'w-full' : 'w-50', controlClassName)} style={heroProps.style}>
      {inputNode}
      {clearButton}
    </div>
  ) : inputNode;

  return hasFieldWrapper ? (
    <div className={cn('flex w-50 min-w-0 flex-col gap-1', className)}>
      {hasLabel && <label htmlFor={inputId} className="form-field-label">{label}</label>}
      {control}
      {hasDescription && <div id={descriptionId} className="form-field-description">{description}</div>}
    </div>
  ) : control;
};
