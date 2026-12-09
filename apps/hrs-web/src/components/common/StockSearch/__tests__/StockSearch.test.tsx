/** StockSearch 组件测试 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type React from 'react';
import { StockSearch } from '../StockSearch';
import { UiLanguageProvider } from '../../../../contexts/UiLanguageContext';
import { UI_LANGUAGE_STORAGE_KEY } from '../../../../utils/uiLanguage';
import type { StockIndexItem, StockSuggestion } from '../../../../types/stockIndex';

let stockIndexHookImpl: () => {
  index: StockIndexItem[];
  loading: boolean;
  fallback: boolean;
  error: Error | null;
  loaded: boolean;
};

let autocompleteHookImpl: () => {
  query: string;
  setQuery: ReturnType<typeof vi.fn>;
  suggestions: StockSuggestion[];
  isOpen: boolean;
  highlightedIndex: number;
  setHighlightedIndex: ReturnType<typeof vi.fn>;
  highlightPrevious: ReturnType<typeof vi.fn>;
  highlightNext: ReturnType<typeof vi.fn>;
  handleSelect: ReturnType<typeof vi.fn>;
  close: ReturnType<typeof vi.fn>;
  reset: ReturnType<typeof vi.fn>;
  isComposing: boolean;
  setIsComposing: ReturnType<typeof vi.fn>;
  runtimeFallback: boolean;
  error: Error | null;
};

// Mock the hooks
vi.mock('../../../../hooks/useStockIndex', () => ({
  useStockIndex: () => stockIndexHookImpl(),
}));

vi.mock('../../../../hooks/useStockAutocomplete', () => ({
  useStockAutocomplete: () => autocompleteHookImpl(),
}));

const mockIndex: StockIndexItem[] = [
  {
    canonicalCode: "600519.SH",
    displayCode: "600519",
    name: "贵州茅台",
    pinyinFull: "guizhoumaotai",
    pinyinAbbr: "gzmt",
    aliases: ["茅台"],
    market: "CN",
    assetType: "stock",
    active: true,
    popularity: 100,
  },
];

const mockSuggestions: StockSuggestion[] = [
  {
    canonicalCode: "600519.SH",
    displayCode: "600519",
    name: "贵州茅台",
    market: "CN",
    matchType: "exact" as const,
    matchField: "code" as const,
    score: 100,
  },
];

const hkSuggestion = {
  canonicalCode: "00700.HK",
  displayCode: "00700",
  name: "腾讯控股",
  market: "HK" as const,
  matchType: "exact" as const,
  matchField: "code" as const,
  score: 100,
};

const bseSuggestion = {
  canonicalCode: "920493.BJ",
  displayCode: "920493",
  name: "示例北交所股票",
  market: "BSE" as const,
  matchType: "exact" as const,
  matchField: "code" as const,
  score: 100,
};

const krSuggestion = {
  canonicalCode: "000660.KS",
  displayCode: "000660.KS",
  name: "SK Hynix",
  market: "KR" as const,
  matchType: "contains" as const,
  matchField: "code" as const,
  score: 60,
};

const jpSuggestion = {
  canonicalCode: "7203.T",
  displayCode: "7203.T",
  name: "ソニーグループ",
  market: "JP" as const,
  matchType: "contains" as const,
  matchField: "code" as const,
  score: 60,
};

describe('StockSearch', () => {
  const mockOnChange = vi.fn();
  const mockOnSubmit = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    stockIndexHookImpl = () => ({
      index: mockIndex,
      loading: false,
      fallback: false,
      error: null,
      loaded: true,
    });
    autocompleteHookImpl = () => ({
      query: '',
      setQuery: vi.fn(),
      suggestions: mockSuggestions,
      isOpen: false,
      highlightedIndex: -1,
      setHighlightedIndex: vi.fn(),
      highlightPrevious: vi.fn(),
      highlightNext: vi.fn(),
      handleSelect: vi.fn(),
      close: vi.fn(),
      reset: vi.fn(),
      isComposing: false,
      setIsComposing: vi.fn(),
      runtimeFallback: false,
      error: null,
    });
  });

  it('uses its visible label as the search field name', () => {
    render(<StockSearch label="证券" value="" onChange={mockOnChange} />);

    expect(screen.getByRole('combobox', { name: '证券' })).toBeInTheDocument();
    expect(screen.getByText('证券')).toHaveClass('form-field-label');
  });

  it('renders the input element', () => {
    render(
      <StockSearch
        value=""
        onChange={mockOnChange}
        onSubmit={mockOnSubmit}
      />
    );

    const input = screen.getByPlaceholderText(/输入股票代码或名称/);
    expect(input).toBeInTheDocument();
  });

  it('clears the display label and draft when the parent clears the controlled value', () => {
    const props = {
      ariaLabel: '当前股票',
      displayValue: '贵州茅台（600519.SH）',
      onChange: mockOnChange,
      onSubmit: mockOnSubmit,
    };
    const { rerender } = render(<StockSearch {...props} value="600519.SH" />);
    const input = screen.getByLabelText('当前股票');
    expect(input).toHaveValue('贵州茅台（600519.SH）');
    fireEvent.change(input, { target: { value: 'other draft' } });
    rerender(<StockSearch {...props} value="" />);
    expect(input).toHaveValue('');
  });

  it('renders the i18n placeholder for the active UI language', () => {
    window.localStorage.setItem(UI_LANGUAGE_STORAGE_KEY, 'en');
    render(
      <UiLanguageProvider>
        <StockSearch
          value=""
          onChange={mockOnChange}
          onSubmit={mockOnSubmit}
        />
      </UiLanguageProvider>,
    );

    const input = screen.getByPlaceholderText(/Enter a stock code or name/);
    expect(input).toBeInTheDocument();
  });

  it('renders the current value', () => {
    render(
      <StockSearch
        value="600519"
        onChange={mockOnChange}
        onSubmit={mockOnSubmit}
      />
    );

    const input = screen.getByDisplayValue('600519');
    expect(input).toBeInTheDocument();
  });

  it('supports the isDisabled state', () => {
    render(
      <StockSearch
        value=""
        isDisabled={true}
        onChange={mockOnChange}
        onSubmit={mockOnSubmit}
      />
    );

    const input = screen.getByRole('combobox');
    expect(input).toBeDisabled();
  });

  it('calls onChange when the input changes', () => {
    render(
      <StockSearch
        value=""
        onChange={mockOnChange}
        onSubmit={mockOnSubmit}
      />
    );

    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: '600519' } });

    expect(mockOnChange).toHaveBeenCalledWith('600519');
  });

  it('applies a custom class name', () => {
    const { container } = render(
      <StockSearch
        className="custom-class"
        value=""
        onChange={mockOnChange}
        onSubmit={mockOnSubmit}
      />
    );

    const input = container.querySelector('.custom-class');
    expect(input).toBeInTheDocument();
  });

  it('exposes the expected accessibility attributes', () => {
    render(
      <StockSearch
        value=""
        onChange={mockOnChange}
        onSubmit={mockOnSubmit}
      />
    );

    const input = screen.getByRole('combobox');
    expect(input).toHaveAttribute('aria-autocomplete', 'none');
    expect(input).toHaveAttribute('role', 'combobox');
  });

  it('exposes the i18n placeholder as the input accessible label', () => {
    render(
      <StockSearch
        value=""
        onChange={mockOnChange}
        onSubmit={mockOnSubmit}
      />
    );

    const input = screen.getByRole('combobox');
    expect(input).toHaveAttribute('aria-label', '输入股票代码或名称');
  });

  describe('resilience', () => {
    it('renders a plain input when index loading fallback is active', () => {
      stockIndexHookImpl = () => ({
        index: [],
        loading: false,
        fallback: true,
        error: new Error('Index load failed'),
        loaded: false,
      });

      render(
        <StockSearch
          value=""
          onChange={mockOnChange}
          onSubmit={mockOnSubmit}
        />
      );

      const input = screen.getByPlaceholderText(/输入股票代码或名称/);
      expect(input).toBeInTheDocument();
    });

    it('renders a plain input when autocomplete runtime fallback is active', () => {
      autocompleteHookImpl = () => ({
        query: '',
        setQuery: vi.fn(),
        suggestions: [],
        isOpen: false,
        highlightedIndex: -1,
        setHighlightedIndex: vi.fn(),
        highlightPrevious: vi.fn(),
        highlightNext: vi.fn(),
        handleSelect: vi.fn(),
        close: vi.fn(),
        reset: vi.fn(),
        isComposing: false,
        setIsComposing: vi.fn(),
        runtimeFallback: true,
        error: new Error('Search crashed'),
      });

      render(
        <StockSearch
          value=""
          onChange={mockOnChange}
          onSubmit={mockOnSubmit}
        />
      );

      const input = screen.getByPlaceholderText(/输入股票代码或名称/);
      expect(input).toBeInTheDocument();
    });

    it('submits manually when fallback input receives Enter', () => {
      autocompleteHookImpl = () => ({
        query: '',
        setQuery: vi.fn(),
        suggestions: [],
        isOpen: false,
        highlightedIndex: -1,
        setHighlightedIndex: vi.fn(),
        highlightPrevious: vi.fn(),
        highlightNext: vi.fn(),
        handleSelect: vi.fn(),
        close: vi.fn(),
        reset: vi.fn(),
        isComposing: false,
        setIsComposing: vi.fn(),
        runtimeFallback: true,
        error: new Error('Search crashed'),
      });

      render(
        <StockSearch
          value="600519"
          onChange={mockOnChange}
          onSubmit={mockOnSubmit}
        />
      );

      const input = screen.getByDisplayValue('600519');
      fireEvent.keyDown(input, { key: 'Enter' });

      expect(mockOnSubmit).toHaveBeenCalledWith({
        canonicalCode: '600519',
        code: '600519',
        displayLabel: '600519',
        source: 'manual',
      });
    });

    it('exposes the i18n placeholder as the input accessible label', () => {
      autocompleteHookImpl = () => ({
        query: '',
        setQuery: vi.fn(),
        suggestions: [],
        isOpen: false,
        highlightedIndex: -1,
        setHighlightedIndex: vi.fn(),
        highlightPrevious: vi.fn(),
        highlightNext: vi.fn(),
        handleSelect: vi.fn(),
        close: vi.fn(),
        reset: vi.fn(),
        isComposing: false,
        setIsComposing: vi.fn(),
        runtimeFallback: false,
        error: null,
      });

      render(
        <StockSearch
          value=""
          onChange={mockOnChange}
          onSubmit={mockOnSubmit}
        />
      );

      expect(screen.getByRole('combobox')).toHaveAttribute('aria-label', '输入股票代码或名称');
    });

    it('prevents duplicate form submission when fallback input receives Enter', () => {
      const formSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
      autocompleteHookImpl = () => ({
        query: '',
        setQuery: vi.fn(),
        suggestions: [],
        isOpen: false,
        highlightedIndex: -1,
        setHighlightedIndex: vi.fn(),
        highlightPrevious: vi.fn(),
        highlightNext: vi.fn(),
        handleSelect: vi.fn(),
        close: vi.fn(),
        reset: vi.fn(),
        isComposing: false,
        setIsComposing: vi.fn(),
        runtimeFallback: true,
        error: new Error('Search crashed'),
      });

      render(
        <form onSubmit={formSubmit}>
          <StockSearch
            value="600519"
            onChange={mockOnChange}
            onSubmit={mockOnSubmit}
          />
        </form>
      );

      fireEvent.keyDown(screen.getByDisplayValue('600519'), { key: 'Enter' });

      expect(mockOnSubmit).toHaveBeenCalledTimes(1);
      expect(formSubmit).not.toHaveBeenCalled();
    });
  });

  describe('IME support', () => {
    it('handles composition start and end events', () => {
      render(
        <StockSearch
          value=""
          onChange={mockOnChange}
          onSubmit={mockOnSubmit}
        />
      );

      const input = screen.getByRole('combobox');

      fireEvent.compositionStart(input);
      fireEvent.compositionEnd(input);

      // The events should be handled without throwing.
      expect(input).toBeInTheDocument();
    });
  });

  describe('keyboard submission', () => {
    it('submits the first suggestion when suggestions are open but nothing is highlighted', () => {
      autocompleteHookImpl = () => ({
        query: '',
        setQuery: vi.fn(),
        suggestions: mockSuggestions,
        isOpen: true,
        highlightedIndex: -1,
        setHighlightedIndex: vi.fn(),
        highlightPrevious: vi.fn(),
        highlightNext: vi.fn(),
        handleSelect: vi.fn(),
        close: vi.fn(),
        reset: vi.fn(),
        isComposing: false,
        setIsComposing: vi.fn(),
        runtimeFallback: false,
        error: null,
      });

      render(
        <StockSearch
          value="6005"
          onChange={mockOnChange}
          onSubmit={mockOnSubmit}
        />
      );

      const input = screen.getByDisplayValue('6005');
      fireEvent.keyDown(input, { key: 'Enter' });

      // 候选展开但未高亮时，回车提交首个候选（component 统一把中文名/代码转换为规范代码）
      expect(mockOnSubmit).toHaveBeenCalledWith(expect.objectContaining({
        canonicalCode: '600519.SH',
        code: '600519',
        name: '贵州茅台',
        market: 'CN',
        displayLabel: '贵州茅台（600519.SH）',
        source: 'autocomplete',
      }));
    });

    it('submits the highlighted suggestion when one is explicitly selected', () => {
      autocompleteHookImpl = () => ({
        query: '',
        setQuery: vi.fn(),
        suggestions: mockSuggestions,
        isOpen: true,
        highlightedIndex: 0,
        setHighlightedIndex: vi.fn(),
        highlightPrevious: vi.fn(),
        highlightNext: vi.fn(),
        handleSelect: vi.fn(),
        close: vi.fn(),
        reset: vi.fn(),
        isComposing: false,
        setIsComposing: vi.fn(),
        runtimeFallback: false,
        error: null,
      });

      render(
        <StockSearch
          value="6005"
          onChange={mockOnChange}
          onSubmit={mockOnSubmit}
        />
      );

      const input = screen.getByDisplayValue('6005');
      fireEvent.keyDown(input, { key: 'Enter' });

      expect(mockOnChange).toHaveBeenCalledWith('600519');
      expect(mockOnSubmit).toHaveBeenCalledWith(expect.objectContaining({
        canonicalCode: '600519.SH',
        code: '600519',
        name: '贵州茅台',
        market: 'CN',
        displayLabel: '贵州茅台（600519.SH）',
        source: 'autocomplete',
      }));
    });

    it('submits the highlighted HK suggestion using the canonical .HK code', () => {
      autocompleteHookImpl = () => ({
        query: '',
        setQuery: vi.fn(),
        suggestions: [hkSuggestion],
        isOpen: true,
        highlightedIndex: 0,
        setHighlightedIndex: vi.fn(),
        highlightPrevious: vi.fn(),
        highlightNext: vi.fn(),
        handleSelect: vi.fn(),
        close: vi.fn(),
        reset: vi.fn(),
        isComposing: false,
        setIsComposing: vi.fn(),
        runtimeFallback: false,
        error: null,
      });

      render(
        <StockSearch
          value="00700"
          onChange={mockOnChange}
          onSubmit={mockOnSubmit}
        />
      );

      const input = screen.getByDisplayValue('00700');
      fireEvent.keyDown(input, { key: 'Enter' });

      expect(mockOnChange).toHaveBeenCalledWith('00700');
      expect(mockOnSubmit).toHaveBeenCalledWith(expect.objectContaining({
        canonicalCode: '00700.HK',
        code: '00700',
        name: '腾讯控股',
        market: 'HK',
        displayLabel: '腾讯控股（00700.HK）',
        source: 'autocomplete',
      }));
    });

    it('submits the highlighted BSE suggestion using the canonical .BJ code', () => {
      autocompleteHookImpl = () => ({
        query: '',
        setQuery: vi.fn(),
        suggestions: [bseSuggestion],
        isOpen: true,
        highlightedIndex: 0,
        setHighlightedIndex: vi.fn(),
        highlightPrevious: vi.fn(),
        highlightNext: vi.fn(),
        handleSelect: vi.fn(),
        close: vi.fn(),
        reset: vi.fn(),
        isComposing: false,
        setIsComposing: vi.fn(),
        runtimeFallback: false,
        error: null,
      });

      render(
        <StockSearch
          value="920493"
          onChange={mockOnChange}
          onSubmit={mockOnSubmit}
        />
      );

      const input = screen.getByDisplayValue('920493');
      fireEvent.keyDown(input, { key: 'Enter' });

      expect(mockOnChange).toHaveBeenCalledWith('920493');
      expect(mockOnSubmit).toHaveBeenCalledWith(expect.objectContaining({
        canonicalCode: '920493.BJ',
        code: '920493',
        name: '示例北交所股票',
        market: 'BSE',
        displayLabel: '示例北交所股票（920493.BJ）',
        source: 'autocomplete',
      }));
    });
  });

  describe('runtime boundary', () => {
    it('renders KR suggestions without falling back to plain input', () => {
      autocompleteHookImpl = () => ({
        query: '',
        setQuery: vi.fn(),
        suggestions: [krSuggestion],
        isOpen: true,
        highlightedIndex: -1,
        setHighlightedIndex: vi.fn(),
        highlightPrevious: vi.fn(),
        highlightNext: vi.fn(),
        handleSelect: vi.fn(),
        close: vi.fn(),
        reset: vi.fn(),
        isComposing: false,
        setIsComposing: vi.fn(),
        runtimeFallback: false,
        error: null,
      });

      render(
        <StockSearch
          value="000660"
          onChange={mockOnChange}
          onSubmit={mockOnSubmit}
        />
      );

      const input = screen.getByDisplayValue('000660');
      fireEvent.focus(input);

      expect(screen.getByText('000660.KS')).toBeInTheDocument();
    });

    it('renders KR and JP market badges in the suggestion list', () => {
      autocompleteHookImpl = () => ({
        query: '',
        setQuery: vi.fn(),
        suggestions: [krSuggestion, jpSuggestion],
        isOpen: true,
        highlightedIndex: 0,
        setHighlightedIndex: vi.fn(),
        highlightPrevious: vi.fn(),
        highlightNext: vi.fn(),
        handleSelect: vi.fn(),
        close: vi.fn(),
        reset: vi.fn(),
        isComposing: false,
        setIsComposing: vi.fn(),
        runtimeFallback: false,
        error: null,
      });

      render(
        <StockSearch
          value="000660"
          onChange={mockOnChange}
          onSubmit={mockOnSubmit}
        />
      );

      const input = screen.getByDisplayValue('000660');
      fireEvent.focus(input);

      expect(screen.getByText('韩股')).toBeInTheDocument();
      expect(screen.getByText('日股')).toBeInTheDocument();
      expect(screen.getByText('000660.KS')).toBeInTheDocument();
      expect(screen.getByText('7203.T')).toBeInTheDocument();
    });

    it('removes the input when the autocomplete tree throws during render', () => {
      autocompleteHookImpl = () => {
        throw new Error('Autocomplete render failed');
      };

      render(
        <StockSearch
          value="META"
          onChange={mockOnChange}
          onSubmit={mockOnSubmit}
        />
      );

      // 错误边界捕获渲染异常后整体不挂载搜索框，避免破损 UI 扩散
      expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    });

    it('degrades gracefully when a suggestion uses an unsupported market', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      autocompleteHookImpl = () => ({
        query: '',
        setQuery: vi.fn(),
        suggestions: [
          {
            canonicalCode: 'TEST.OTC',
            displayCode: 'TEST',
            name: '测试市场',
            market: 'OTC' as never,
            matchType: 'exact' as const,
            matchField: 'code' as const,
            score: 100,
          },
        ],
        isOpen: true,
        highlightedIndex: 0,
        setHighlightedIndex: vi.fn(),
        highlightPrevious: vi.fn(),
        highlightNext: vi.fn(),
        handleSelect: vi.fn(),
        close: vi.fn(),
        reset: vi.fn(),
        isComposing: false,
        setIsComposing: vi.fn(),
        runtimeFallback: false,
        error: null,
      });

      render(
        <StockSearch
          value="TEST"
          onChange={mockOnChange}
          onSubmit={mockOnSubmit}
        />
      );

      const input = screen.getByDisplayValue('TEST');
      fireEvent.focus(input);

      // 下拉展开后，不支持的市场徽标会抛错，错误边界捕获后整体不挂载搜索框（避免破损 UI）
      expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
      expect(consoleErrorSpy).toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });
  });
});
