/**
 * @file HrsTextArea.test.tsx
 * @description HrsTextArea 多行文本输入组件单元测试：覆盖 textarea 渲染、受控输入回调与禁用态。
 * @author Lensgcx (GaoCangxiong)
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HrsTextArea } from '../HrsTextArea';

describe('HrsTextArea', () => {
  it('renders a textarea element', () => {
    render(<HrsTextArea placeholder="备注" />);

    expect(screen.getByRole('textbox')).toBeInTheDocument();
  });

  it('fires onChange when the value changes', () => {
    const onChange = vi.fn();
    render(<HrsTextArea value="" onChange={onChange} />);

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'hello' } });
    expect(onChange).toHaveBeenCalled();
  });

  it('applies the disabled attribute', () => {
    render(<HrsTextArea value="" onChange={() => undefined} disabled />);

    expect(screen.getByRole('textbox')).toBeDisabled();
  });
});
