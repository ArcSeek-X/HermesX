import { StrictMode } from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { useDictOptions } from '@/hooks/common/useDictOptions';
import { beforeEach, expect, it, vi } from 'vitest';
import { dictionaryApi } from '@/api/system/dictionary';
import type { DictBatchOptionsDef, DictOptionsDef } from '@/types/systemDictionary';
import { HrsDictSelect } from '..';

vi.mock('@/api/system/dictionary', () => ({
  dictionaryApi: { queryOptionsBatchFn: vi.fn() },
}));

const queryOptionsBatch = vi.mocked(dictionaryApi.queryOptionsBatchFn);

function activeDictionary(dictTypeCode: string, dictLabel = '有效选项'): DictOptionsDef {
  return {
    dictTypeCode,
    dictTypeName: dictTypeCode,
    state: 'ready',
    options: [{ dictValue: 'active', dictLabel, dictTag: 'default', isDefault: true, sort: 1 }],
  };
}

beforeEach(() => {
  queryOptionsBatch.mockReset();
});

it('batches distinct codes and deduplicates equal codes in the same mount without selecting defaults', async () => {
  const onChange = vi.fn();
  queryOptionsBatch.mockImplementation(async codes => codes.map(code => activeDictionary(code)));
  render(
    <StrictMode>
      <HrsDictSelect dictCode="a" label="性质" onChange={onChange} />
      <HrsDictSelect dictCode="b" label="类型" onChange={onChange} />
      <HrsDictSelect dictCode="a" label="另一个性质" onChange={onChange} />
    </StrictMode>,
  );
  // 加载中的文案只在弹层内展示，未展开时不占位
  expect(screen.queryByText('正在加载')).not.toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('button', { name: /类型/ })).toBeEnabled());
  expect(queryOptionsBatch.mock.calls).toEqual([[['a', 'b']]]);
  screen.getAllByRole('button').forEach(button => expect(button).toHaveTextContent('请选择'));
  expect(onChange).not.toHaveBeenCalled();
});

it.each(['ready', 'error'] as const)('shares in-flight options across mounts and reloads after %s', async outcome => {
  let finishBatch: () => void = () => {};
  const initialDictionary = activeDictionary('shared', '初始选项');
  const updatedDictionary = activeDictionary('shared', '更新后的选项');
  queryOptionsBatch.mockImplementationOnce(() => new Promise((resolve, reject) => {
    finishBatch = () => outcome === 'ready' ? resolve([initialDictionary]) : reject(new Error('offline'));
  }));
  queryOptionsBatch.mockResolvedValueOnce([updatedDictionary]);

  const first = renderHook(() => useDictOptions('shared'));
  await waitFor(() => expect(queryOptionsBatch).toHaveBeenCalledTimes(1));
  const second = renderHook(() => useDictOptions('shared'));
  await act(async () => {});
  expect(queryOptionsBatch.mock.calls).toEqual([[['shared']]]);

  await act(async () => finishBatch());
  expect(first.result.current.state).toBe(outcome);
  expect(second.result.current.state).toBe(outcome);
  expect(second.result.current.dictOptionsData).toEqual(outcome === 'ready' ? initialDictionary : null);

  await act(() => second.result.current.queryDictOptionsFn());
  expect(queryOptionsBatch).toHaveBeenCalledTimes(2);
  expect(second.result.current.dictOptionsData).toEqual(updatedDictionary);
});

it('shows disabled, missing and empty dictionaries separately', async () => {
  const dictionaryByCode: Record<string, DictBatchOptionsDef> = {
    disabled: { dictTypeCode: 'disabled', dictTypeName: 'Disabled', state: 'disabled', options: [] },
    missing: { dictTypeCode: 'missing', dictTypeName: null, state: 'missing', options: [] },
    empty: { dictTypeCode: 'empty', dictTypeName: 'Empty', state: 'empty', options: [] },
  };
  queryOptionsBatch.mockImplementation(async codes => codes.map(code => dictionaryByCode[code]));
  // 弹层打开时其他区域会被 aria-hidden，因此逐项渲染，不复用同一个容器
  const cases = [
    { dictCode: 'disabled', label: '停用', message: '该字典已停用' },
    { dictCode: 'missing', label: '缺失', message: '该字典不存在' },
    { dictCode: 'empty', label: '空', message: '该字典暂无可用选项' },
  ] as const;
  for (const { dictCode, label, message } of cases) {
    const { unmount } = render(<HrsDictSelect dictCode={dictCode} label={label} />);
    const trigger = await screen.findByRole('button', { name: new RegExp(label) });
    // 非就绪态仍需可展开，否则用户看不到状态原因
    expect(trigger).toBeEnabled();
    expect(screen.queryByText(message)).not.toBeInTheDocument();
    fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 });
    fireEvent.pointerUp(trigger, { pointerType: 'mouse', button: 0 });
    fireEvent.click(trigger);
    expect(await screen.findByText(message)).toBeInTheDocument();
    unmount();
  }
});

it('retries an error from inside the popover without losing a historical single value', async () => {
  const onChange = vi.fn();
  const renderItem = vi.fn(option => option.label);
  queryOptionsBatch.mockRejectedValueOnce(new Error('offline'));
  queryOptionsBatch.mockResolvedValueOnce([activeDictionary('nature')]);
  render(
    <HrsDictSelect
      dictCode="nature"
      value="legacy"
      label="性质"
      description="字段说明"
      renderItem={renderItem}
      onChange={onChange}
    />,
  );
  const trigger = await screen.findByRole('button', { name: /性质/ });
  // 加载失败时触发器保持可展开，错误文案与重试都在弹层里
  await waitFor(() => expect(trigger).toBeEnabled());
  expect(screen.getByText('当前值：legacy')).toBeInTheDocument();
  expect(screen.getByText('字段说明')).toBeInTheDocument();
  expect(screen.queryByText('字典选项加载失败')).not.toBeInTheDocument();
  fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 });
  fireEvent.pointerUp(trigger, { pointerType: 'mouse', button: 0 });
  fireEvent.click(trigger);
  expect(await screen.findByText('字典选项加载失败')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '重试' }));
  // 重试成功后弹层保持打开并直接展示新选项（此时触发器被弹层的 aria-hidden 遮蔽，改从选项断言）
  expect(await screen.findByRole('option', { name: '有效选项' })).toBeInTheDocument();
  expect(screen.queryByRole('option', { name: 'legacy' })).not.toBeInTheDocument();
  expect(renderItem).toHaveBeenCalledWith({ value: 'active', label: '有效选项' });
  expect(queryOptionsBatch.mock.calls).toEqual([[['nature']], [['nature']]]);
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('option', { name: '有效选项' }));
  expect(onChange).toHaveBeenCalledExactlyOnceWith('active');
  expect(screen.queryByText('当前值：legacy')).not.toBeInTheDocument();
});

it('isolates a custom loader failure from the batched selector for the same code', async () => {
  const loadOptions = vi.fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(activeDictionary('nature', '重试后的选项'));
  queryOptionsBatch.mockResolvedValueOnce([activeDictionary('nature', '批量选项')]);
  render(
    <>
      <HrsDictSelect dictCode="nature" label="对照" value="active" />
      <HrsDictSelect dictCode="nature" label="模拟失败" loadOptions={loadOptions} />
    </>,
  );
  expect(await screen.findByRole('button', { name: /批量选项.*对照/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /模拟失败/ }));
  expect(await screen.findByText('字典选项加载失败')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '重试' }));
  expect(await screen.findByRole('option', { name: '重试后的选项' })).toBeInTheDocument();
  expect(loadOptions.mock.calls).toEqual([['nature'], ['nature']]);
  expect(queryOptionsBatch.mock.calls).toEqual([[['nature']]]);
});

it('retains historical multi-value defaults through a user selection and keeps real options selectable', async () => {
  const onChange = vi.fn();
  queryOptionsBatch.mockResolvedValueOnce([activeDictionary('type')]);
  render(
    <HrsDictSelect
      dictCode="type"
      defaultValue={['legacy']}
      label="类型"
      selectionMode="multiple"
      collapseTags={false}
      onChange={onChange}
    />,
  );
  await waitFor(() => expect(screen.getByRole('button', { name: /类型/ })).toBeEnabled());
  expect(screen.getByText('当前值：legacy')).toBeInTheDocument();
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /类型/ }));
  fireEvent.click(await screen.findByRole('option', { name: '有效选项' }));
  expect(onChange).toHaveBeenCalledExactlyOnceWith(['legacy', 'active']);
});

it('allows callers to clear a controlled historical multi-value without emitting a change', async () => {
  const onChange = vi.fn();
  queryOptionsBatch.mockResolvedValueOnce([activeDictionary('type')]);
  const { rerender } = render(
    <HrsDictSelect dictCode="type" value={['legacy']} selectionMode="multiple" onChange={onChange} />,
  );
  await waitFor(() => expect(screen.getByRole('button')).toBeEnabled());
  expect(screen.getByText('当前值：legacy')).toBeInTheDocument();
  rerender(<HrsDictSelect dictCode="type" value={[]} selectionMode="multiple" onChange={onChange} />);
  expect(screen.queryByText(/legacy/)).not.toBeInTheDocument();
  expect(onChange).not.toHaveBeenCalled();
});

it('ignores a slow response after the dictionary code changes', async () => {
  let resolveEarlier: (data: DictBatchOptionsDef[]) => void = () => undefined;
  queryOptionsBatch.mockImplementationOnce(() => new Promise(resolve => { resolveEarlier = resolve; }));
  queryOptionsBatch.mockResolvedValueOnce([activeDictionary('new', '新选项')]);
  const { rerender } = render(<HrsDictSelect dictCode="old" value="active" label="选择" />);
  await waitFor(() => expect(queryOptionsBatch).toHaveBeenCalledWith(['old']));
  rerender(<HrsDictSelect dictCode="new" value="active" label="选择" />);
  const trigger = await screen.findByRole('button', { name: /新选项/ });
  await act(async () => resolveEarlier([activeDictionary('old', '旧选项')]));
  expect(screen.queryByText('旧选项')).not.toBeInTheDocument();
  expect(trigger).toHaveTextContent('新选项');
});
