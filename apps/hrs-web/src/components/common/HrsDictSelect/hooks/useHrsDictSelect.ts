import { useMemo, useState } from 'react';
import type { Key } from '@heroui/react';
import type { HrsSelectProps } from '@components/basic/HrsSelect';
import { useDictOptions } from '@/hooks/common/useDictOptions';

const STATUS_MESSAGES = {
  loading: 'common.loading',
  disabled: 'component.HrsDictSelect.status.disabled',
  missing: 'component.HrsDictSelect.status.missing',
  empty: 'component.HrsDictSelect.status.empty',
  error: 'component.HrsDictSelect.status.loadError',
} as const;

type HrsDictSelectHookProps = Pick<HrsSelectProps, 'value' | 'defaultValue' | 'selectionMode' | 'isDisabled' | 'onChange'> & {
  dictCode: string;
  loadOptions?: Parameters<typeof useDictOptions>[1];
};

export function useHrsDictSelect({
  dictCode, loadOptions, value, defaultValue, selectionMode, isDisabled, onChange,
}: HrsDictSelectHookProps) {
  const { dictOptionsData, state, queryDictOptionsFn } = useDictOptions(dictCode, loadOptions);
  const options = useMemo(() => dictOptionsData?.options.map(option => ({
    value: option.dictValue,
    label: option.dictLabel,
  })) ?? [], [dictOptionsData]);
  const [internalValue, setInternalValue] = useState(defaultValue ?? null);
  const currentValue = value === undefined ? internalValue : value;
  const isMultiple = selectionMode === 'multiple';
  const selectedKeys = Array.isArray(currentValue)
    ? (isMultiple ? currentValue : currentValue.slice(0, 1))
    : currentValue == null ? [] : [currentValue];
  const optionKeys = new Set<Key>(options.map(option => option.value));
  const activeKeys = selectedKeys.filter(key => optionKeys.has(key));
  const unavailableKeys = selectedKeys.filter(key => !optionKeys.has(key));
  const historicalPlaceholder = !isMultiple && options.length > 0 && unavailableKeys.length > 0
    ? String(unavailableKeys[0])
    : undefined;
  const statusMessageKey = state === 'idle' || state === 'ready' ? null : STATUS_MESSAGES[state];

  function changeSelection(nextValue: Parameters<NonNullable<HrsSelectProps['onChange']>>[0]) {
    if (isDisabled) return;
    let nextSelection = nextValue;
    if (isMultiple && Array.isArray(nextValue) && unavailableKeys.length > 0) {
      const retainedKeys = selectedKeys.filter(key => !optionKeys.has(key) || nextValue.includes(key));
      nextSelection = [...new Set([...retainedKeys, ...nextValue])];
    }
    if (value === undefined) setInternalValue(nextSelection);
    onChange?.(nextSelection);
  }

  return {
    options,
    selectedValue: isMultiple ? activeKeys : activeKeys[0] ?? null,
    unavailableKeys,
    historicalPlaceholder,
    statusMessageKey,
    retry: state === 'error' ? queryDictOptionsFn : undefined,
    changeSelection,
  };
}
