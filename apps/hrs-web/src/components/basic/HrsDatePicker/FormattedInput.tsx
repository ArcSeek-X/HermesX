/**
 * @file FormattedInput.tsx
 * @description 日期选择器的格式化文本输入框：仅在 blur / Enter 时严格解析并提交，Escape 放弃草稿；
 * 保留 HeroUI DateField 的隐藏校验上下文，自身维护未提交草稿与原生 validity 状态，避免逐键回写绑定值。
 * 供 HrsDatePicker 与 HrsDateRangePicker 共用。
 * @author Lensgcx (GaoCangxiong)
 */
import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { fromDate, getLocalTimeZone, type DateValue } from '@internationalized/date';
import { HrsInput } from '../HrsInput';
import { cn } from '@/utils/cn';
import { FORM_TEXT_SIZE } from '../../config/formSize';
import { type HrsDatePickerSize } from './datePickerStyles';
import { datetimeFormat, parseDatetimeFormat } from './utils/datetimeFormat';
import { toNativeDate } from './utils/dateValue';

interface FormattedInputProps {
    /** HeroUI 内部当前值；未选择或清除时为 null。 */
    valueData: DateValue | null;
    /** 显示与解析共用的格式串，避免回显和输入不一致。 */
    format: string;
    /** 输入框无障碍名称，由主组件拼接日期语义。 */
    'aria-label': string;
    /** 尺寸档位，决定高度与字号。 */
    size: HrsDatePickerSize;
    /** 是否禁用输入。 */
    isDisabled?: boolean;
    /** 是否只读。 */
    isReadOnly?: boolean;
    /** 提交有效日期给主组件，由 HeroUI 校验上下限；清除时传 null。 */
    onCommitFn: (dateValueData: DateValue | null) => void;
}

/**
 * 格式化日期文本输入：只持有未提交草稿，不在每次按键时改动绑定值。
 * @param props - 见 FormattedInputProps
 * @returns 受控文本输入框，blur/Enter 提交、Escape 回滚
 */
export function FormattedInput({
    valueData,
    format,
    'aria-label': ariaLabel,
    size,
    isDisabled,
    isReadOnly,
    onCommitFn
}: FormattedInputProps) {
    const inputElementRefData = useRef<HTMLInputElement | null>(null);
    const inputValueMsg = valueData ? String(datetimeFormat(toNativeDate(valueData), format)) : '';
    const [inputDraftData, setInputDraftFn] = useState({ source: inputValueMsg, format, text: inputValueMsg, invalid: false });
    // 外部选择、清除或格式变更会立即回显，避免 effect 延迟及覆盖用户输入。
    const isDraftCurrentState = inputDraftData.source === inputValueMsg && inputDraftData.format === format;
    if (!isDraftCurrentState) setInputDraftFn({ source: inputValueMsg, format, text: inputValueMsg, invalid: false });
    const inputTextMsg = isDraftCurrentState ? inputDraftData.text : inputValueMsg;
    const isInputInvalidState = isDraftCurrentState && inputDraftData.invalid;

    // 外部回填或清除后同步原生有效性，不保留旧草稿的校验错误。
    useEffect(() => { inputElementRefData.current?.setCustomValidity(''); }, [inputValueMsg, format]);

    /** 仅有效文本才更新日期；非法草稿保留，且不产生错误绑定值。 */
    function commitInputFn(inputData: HTMLInputElement) {
        inputElementRefData.current = inputData;
        if (isDisabled || isReadOnly) return;
        if (inputTextMsg === inputValueMsg) return;
        const inputDateData = inputTextMsg === '' ? null : parseDatetimeFormat(inputTextMsg, format, valueData ? toNativeDate(valueData) : undefined);
        const isInvalidState = inputTextMsg !== '' && inputDateData === null;
        inputData.setCustomValidity(isInvalidState ? format : '');
        setInputDraftFn({ source: inputValueMsg, format, text: inputTextMsg, invalid: isInvalidState });
        if (!isInvalidState) onCommitFn(inputDateData ? fromDate(inputDateData, getLocalTimeZone()) : null);
    }

    /** blur 使用当前输入元素的原生有效性状态，供外层表单校验读取。 */
    function blurInputFn(inputEventData: FocusEvent<HTMLInputElement>) { commitInputFn(inputEventData.currentTarget); }

    /** Enter 完成字段编辑；Escape 放弃草稿，不触发表单提交。 */
    function keyDownInputFn(inputEventData: KeyboardEvent<HTMLInputElement>) {
        if (inputEventData.key === 'Enter') {
            inputEventData.preventDefault();
            commitInputFn(inputEventData.currentTarget);
        } else if (inputEventData.key === 'Escape') {
            inputEventData.currentTarget.setCustomValidity('');
            setInputDraftFn({ source: inputValueMsg, format, text: inputValueMsg, invalid: false });
        }
    }

    return (
        <HrsInput
            clearable={false}
            size={size}
            aria-label={ariaLabel}
            className={cn('min-w-0 w-full flex-1 border-0 !bg-transparent px-2 !shadow-none', FORM_TEXT_SIZE[size])}
            value={inputTextMsg} placeholder={format} disabled={isDisabled} readOnly={isReadOnly}
            aria-invalid={isInputInvalidState || undefined}
            onChange={inputEventData => {
                inputElementRefData.current = inputEventData.currentTarget;
                inputEventData.currentTarget.setCustomValidity('');
                setInputDraftFn({ source: inputValueMsg, format, text: inputEventData.target.value, invalid: false });
            }}
            onBlur={blurInputFn} onKeyDown={keyDownInputFn} />
    );
}
