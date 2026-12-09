/**
 * @file Input.test.tsx
 * @description Input 基础输入框组件的单元测试：覆盖尺寸档位、原生属性透传、只读兜底与左右插槽。
 * @author Lensgcx (GaoCangxiong)
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HrsInput } from '../HrsInput';

describe('Input', () => {
  it('renders a single input element by default', () => {
    render(<HrsInput placeholder="用户名" data-testid="native-input" />);

    const input = screen.getByTestId('native-input');
    expect(input.tagName).toBe('INPUT');
    // 默认尺寸 sm：h-8 / !text-xs / rounded-sm
    expect(input.className).toContain('h-8');
    expect(input.className).toContain('rounded-sm');
    expect(input.className).toContain('form-field-surface');
  });

  it.each([
    ['xs', 'h-7'],
    ['sm', 'h-8'],
    ['md', 'h-9'],
    ['lg', 'h-10'],
  ] as const)('applies the %s size classes', (size, heightClass) => {
    render(<HrsInput size={size} placeholder="尺寸" data-testid="native-input" />);

    expect(screen.getByTestId('native-input').className).toContain(heightClass);
  });

  it('passes through native input attributes', () => {
    render(
      <HrsInput
        placeholder="测试"
        type="text"
        maxLength={10}
        data-testid="native-input"
      />
    );

    const input = screen.getByTestId('native-input');
    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveAttribute('maxlength', '10');
  });

  it('marks a value without onChange as read-only to avoid react-aria warnings', () => {
    render(<HrsInput value="只读值" data-testid="native-input" />);

    expect(screen.getByTestId('native-input')).toHaveAttribute('readonly');
  });

  it('keeps an editable input when onChange is provided', () => {
    render(<HrsInput value="可编辑" onChange={() => undefined} data-testid="native-input" />);

    expect(screen.getByTestId('native-input')).not.toHaveAttribute('readonly');
  });

  it('renders prefix and suffix nodes through the input group without leaking them to the DOM', () => {
    render(
      <HrsInput
        placeholder="令牌"
        data-testid="native-input"
        prefixNode={<span>@</span>}
        suffixNode={<button type="button">显示</button>}
      />
    );

    const input = screen.getByTestId('native-input');
    expect(screen.getByText('@')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '显示' })).toBeInTheDocument();
    // 插槽不得作为未知属性落到 <input> 上
    expect(input).not.toHaveAttribute('prefixnode');
    expect(input).not.toHaveAttribute('suffixnode');
  });

  it('renders the clear button inside the suffix slot instead of overlapping it', () => {
    render(
      <HrsInput
        placeholder="组织"
        value="总部"
        onChange={() => undefined}
        suffixNode={<button type="button">筛选</button>}
        clearLabel="清除搜索"
      />
    );

    const clearButton = screen.getByRole('button', { name: '清除搜索' });
    // 有右侧插槽时清除按钮并入插槽，不再使用绝对定位压住插槽图标。
    expect(clearButton.className).not.toContain('absolute');
    expect(screen.getByRole('button', { name: '筛选' })).toBeInTheDocument();
  });

  it('merges the caller className into the generated class list', () => {
    // clearable 模式下 className 落在承载尺寸/定位的外层容器上；此处用 clearable={false}
    // 验证「无插槽 + 关闭 clearable」时 className 直接合入输入框类名列表。
    render(<HrsInput className="custom-input" clearable={false} data-testid="native-input" />);

    expect(screen.getByTestId('native-input').className).toContain('custom-input');
  });
});
