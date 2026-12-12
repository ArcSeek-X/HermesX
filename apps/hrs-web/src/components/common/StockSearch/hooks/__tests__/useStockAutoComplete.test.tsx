/**
 * useStockAutoComplete hook tests.
 */

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStockAutoComplete } from '../useStockAutoComplete';
import type { StockIndexItem } from '../../../../../types/stockIndex';

const searchStocksMock = vi.fn();

vi.mock('@utils/searchStocks', () => ({
  searchStocks: (...args: unknown[]) => searchStocksMock(...args),
}));

const mockIndex: StockIndexItem[] = [
  {
    canonicalCode: '600519.SH',
    displayCode: '600519',
    name: '贵州茅台',
    pinyinFull: 'guizhoumaotai',
    pinyinAbbr: 'gzmt',
    aliases: ['茅台'],
    market: 'CN',
    assetType: 'stock',
    active: true,
    popularity: 100,
  },
];

describe('useStockAutoComplete', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('activates runtime fallback when search throws', () => {
    searchStocksMock.mockImplementation(() => {
      throw new Error('Search exploded');
    });

    const { result } = renderHook(() => useStockAutoComplete(mockIndex, { debounceMs: 10 }));

    act(() => {
      result.current.setQuery('600519');
    });

    act(() => {
      vi.advanceTimersByTime(10);
    });

    expect(result.current.runtimeFallback).toBe(true);
    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.isOpen).toBe(false);
    expect(result.current.suggestions).toEqual([]);
  });

  it('keeps suggestions open without auto-highlighting the first result', () => {
    searchStocksMock.mockReturnValue([
      {
        canonicalCode: '600519.SH',
        displayCode: '600519',
        name: '贵州茅台',
        market: 'CN',
        matchType: 'exact',
        matchField: 'code',
        score: 100,
      },
    ]);

    const { result } = renderHook(() => useStockAutoComplete(mockIndex, { debounceMs: 10 }));

    act(() => {
      result.current.setQuery('600519');
    });

    act(() => {
      vi.advanceTimersByTime(10);
    });

    expect(result.current.isOpen).toBe(true);
    expect(result.current.suggestions).toHaveLength(1);
    expect(result.current.highlightedIndex).toBe(-1);

    act(() => result.current.setQuery('000001'));
    expect(result.current.isOpen).toBe(false);
    expect(result.current.suggestions).toEqual([]);
  });

  it.each([false, true])('only resumes an uncancelled query when the index arrives (closed: %s)', (closed) => {
    searchStocksMock.mockReturnValue([]);
    const initialProps: { index: StockIndexItem[] } = { index: [] };
    const { result, rerender } = renderHook(
      ({ index }) => useStockAutoComplete(index),
      { initialProps },
    );

    act(() => result.current.setQuery('600519'));
    if (closed) act(() => result.current.close());
    rerender({ index: mockIndex });
    act(() => vi.runOnlyPendingTimers());

    expect(searchStocksMock).toHaveBeenCalledTimes(closed ? 0 : 1);
  });
});
