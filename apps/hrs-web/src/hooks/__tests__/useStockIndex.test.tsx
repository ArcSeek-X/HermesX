import { loadStockIndex } from '@utils/stockIndexLoader';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStockIndex } from '../useStockIndex';

vi.mock('@utils/stockIndexLoader', () => ({
  loadStockIndex: vi.fn(),
}));

describe('useStockIndex', () => {
  beforeEach(() => {
    vi.mocked(loadStockIndex).mockReset();
    vi.mocked(loadStockIndex).mockResolvedValue({
      data: [],
      fallback: false,
      loaded: true,
    });
  });

  it('waits until enabled and shares the same index across instances', async () => {
    const { result, rerender } = renderHook(
      ({ enabled }) => useStockIndex(enabled),
      { initialProps: { enabled: false } },
    );

    expect(loadStockIndex).not.toHaveBeenCalled();

    rerender({ enabled: true });
    const second = renderHook(() => useStockIndex());

    await waitFor(() => {
      expect(result.current.loaded).toBe(true);
      expect(second.result.current.loaded).toBe(true);
    });
    expect(loadStockIndex).toHaveBeenCalledOnce();
    expect(second.result.current.index).toBe(result.current.index);
  });
});
