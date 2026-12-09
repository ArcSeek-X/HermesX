/**
 * HrsTextArea —— 通用多行文本输入组件（基础层），基于 HeroUI（@heroui/react）的 TextArea 封装。
 *
 * 名称：HrsTextArea（多行文本输入框）
 * 作用：在表单 / 配置 / 备注等场景提供多行文本录入能力，底层复用 HeroUI 的 TextArea，
 *       并统一本项目尺寸体系与视觉规范。
 * 描述：
 *   - size 使用共用表单字号和圆角，初始高度为该档表单高度乘以 rows。
 *   - 继承所有原生 <textarea> 属性（value / defaultValue / onChange / placeholder / disabled /
 *     readOnly / maxLength 等）并原样透传，受控写法与 HTML 一致：
 *       <HrsTextArea value={v} onChange={(e) => setV(e.target.value)} />
 *   - 复用项目的 form-field-surface 样式。
 *   - 支持可见 label，校验和错误文案可通过外层表单提供。
 * @author Lensgcx (GaoCangxiong)
 */
import type * as React from 'react';
import { useId, useMemo } from 'react';
import { TextArea as HeroTextArea } from '@heroui/react';
import { cn } from '../../../utils/cn';
import { FORM_HEIGHT_SIZE, FORM_RADIUS_SIZE, FORM_TEXT_SIZE, type FormSize } from '../../config/formSize';

export interface HrsTextAreaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'size'> {
  /** 表单字号、圆角和每行基准高度档位，默认 'sm'。 */
  size?: FormSize;
  /** 高度的行数倍数，同时传给原生 textarea，默认 5。 */
  rows?: number;
  /** 文本域上方的可见标签。传入 label 或 description 时，className 应用于字段容器。 */
  label?: React.ReactNode;
  /** 文本域下方的辅助说明，通过 aria-describedby 关联。 */
  description?: React.ReactNode;
}

/** 通用多行文本输入组件，底层渲染 HeroUI 的 TextArea。 */
export const HrsTextArea = ({
  className = '',
  size = 'sm',
  rows = 5,
  label,
  description,
  id,
  style,
  'aria-describedby': ariaDescribedBy,
  ...props
}: HrsTextAreaProps) => {
  const generatedId = useId();

  const hasLabel = Boolean(label);
  const hasDescription = Boolean(description);
  const hasFieldWrapper = hasLabel || hasDescription;
  const textAreaId = id ?? (hasLabel ? generatedId : props.name ?? generatedId);
  const descriptionId = hasDescription ? `${generatedId}-description` : undefined;
  const describedBy = [ariaDescribedBy, descriptionId].filter(Boolean).join(' ') || undefined;

  // 原生属性 + 固定样式统一透传给 HeroUI TextArea。
  // 注：HeroUI v3 基于 react-aria-components，其 HrsTextArea props 类型在部分 IDE 解析下不完整，
  // 因此以 object 类型透传，保证原生属性（含 value / onChange 等）正常下发。

  // 受控警告防护：HeroUI(react-aria) 在「传了 value 但未传 onChange/readOnly」时会告警
  // "provided a value prop to a form field without an onChange handler"。
  // 此时语义即为「只读展示」，这里自动补 readOnly，消除告警且不改变既有视觉/行为。
  const isReadOnlyView = props.value !== undefined && props.onChange === undefined;
  const rowCount = Number.isFinite(rows) ? Math.max(1, Math.trunc(rows)) : 5;
  const textAreaStyle = useMemo(() => {
    const rowHeightUnits = Number(FORM_HEIGHT_SIZE[size].slice(2));
    return {
      '--textarea-height': `calc(var(--spacing) * ${rowHeightUnits * rowCount})`,
      ...style,
    } as React.CSSProperties;
  }, [size, rowCount, style]);

  const heroProps = {
    id: textAreaId,
    rows: rowCount,
    className: cn(
      'form-field-surface h-(--textarea-height) min-h-0 resize-y',
      hasFieldWrapper ? 'w-full' : 'w-50',
      'focus:outline-none',
      'disabled:cursor-not-allowed disabled:opacity-60',
      FORM_TEXT_SIZE[size],
      FORM_RADIUS_SIZE[size],
      rowCount === 1 && 'py-[max(0px,calc((var(--textarea-height)-1lh)/2-var(--border-width-field)))]',
      !hasFieldWrapper && className,
    ),
    ...props,
    'aria-describedby': describedBy,
    style: textAreaStyle,
    readOnly: props.readOnly ?? (isReadOnlyView ? true : undefined),
  };

  const control = <HeroTextArea {...(heroProps as object)} />;
  return hasFieldWrapper ? (
    <div className={cn('flex w-50 min-w-0 flex-col gap-1', className)}>
      {hasLabel && <label htmlFor={textAreaId} className="form-field-label">{label}</label>}
      {control}
      {hasDescription && <div id={descriptionId} className="form-field-description">{description}</div>}
    </div>
  ) : control;
};
