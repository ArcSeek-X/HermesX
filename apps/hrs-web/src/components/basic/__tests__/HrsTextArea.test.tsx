/**
 * @file HrsTextArea.test.tsx
 * @description HrsTextArea 多行文本输入组件单元测试：覆盖 textarea 渲染、受控输入回调与禁用态。
 * @author Lensgcx (GaoCangxiong)
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HrsTextArea } from '../HrsTextArea';

describe('HrsTextArea', () => {
  it('associates a visible label with the textarea id', () => {
    render(<HrsTextArea label="备注" id="notes" />);

    expect(screen.getByRole('textbox', { name: '备注' })).toHaveAttribute('id', 'notes');
    expect(screen.getByText('备注')).toHaveClass('form-field-label');
  });

  it('associates its description alongside external help without a visible label', () => {
    render(
      <>
        <p id="notes-help">请勿填写敏感信息。</p>
        <HrsTextArea aria-label="备注" aria-describedby="notes-help" description="最多 200 字。" />
      </>,
    );

    expect(screen.getByRole('textbox', { name: '备注' })).toHaveAccessibleDescription('请勿填写敏感信息。 最多 200 字。');
    expect(screen.getByText('最多 200 字。')).toHaveClass('form-field-description');
  });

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
