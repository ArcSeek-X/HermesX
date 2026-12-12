/**
 * @file JsonViewer.test.tsx
 * @description JsonViewer JSON 查看器组件的单元测试：覆盖 JSON 渲染、复制与多语言文案。
 * @author Lensgcx (GaoCangxiong)
 */
import { render, screen } from '@testing-library/react';
import type React from 'react';
import { describe, expect, it } from 'vitest';
import { UiLanguageProvider } from '../../../../contexts/UiLanguageContext';
import { JsonViewer } from '../JsonViewer';

function renderJsonViewer(data: React.ComponentProps<typeof JsonViewer>['data']) {
  return render(
    <UiLanguageProvider>
      <JsonViewer data={data} />
    </UiLanguageProvider>,
  );
}

describe('JsonViewer', () => {
  it('renders html-like JSON strings as inert text', () => {
    const { container } = renderJsonViewer({
      payload: '<img src=x onerror="window.__jsonViewerXss = true">',
      nested: {
        script: '<script>window.__jsonViewerScript = true</script>',
      },
    });

    expect(container.textContent).toContain('<img src=x onerror=\\"window.__jsonViewerXss = true\\">');
    expect(container.textContent).toContain('<script>window.__jsonViewerScript = true</script>');
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('[onerror]')).toBeNull();
  });

  it('keeps keys and values visually tokenized without injecting html', () => {
    renderJsonViewer({
      status: true,
      score: 82,
      note: 'ok',
    });

    expect(screen.getByText('"status"')).toHaveClass('text-cyan-400');
    expect(screen.getByText('true')).toHaveClass('text-purple-400');
    expect(screen.getByText('82')).toHaveClass('text-amber-400');
    expect(screen.getByText('"ok"')).toHaveClass('text-emerald-400');
  });

  it.each([
    ['xs', 'text-xs'],
    ['sm', 'text-sm'],
    ['md', 'text-md'],
    ['lg', 'text-lg'],
    ['xl', 'text-xl'],
  ] as const)('applies the %s size text class', (size, textClass) => {
    const { container } = render(
      <UiLanguageProvider>
        <JsonViewer data={{ key: 'value' }} size={size} />
      </UiLanguageProvider>,
    );
    const content = container.querySelector('.font-mono');
    expect(content).toHaveClass(textClass);
  });

  it('keeps arrays on one line only when requested and preserves bracket characters in strings', () => {
    const data = { value: ['social_org', 'private', 'keep [ ], "quotes" and spaces'], nested: { value: [1, [2, 3]] } };
    const { container, rerender } = render(<JsonViewer data={data} />);
    const lines = () => Array.from(container.querySelectorAll('pre > div'), line => line.textContent);
    expect(lines()).toContain('  "value": [');

    rerender(<JsonViewer data={data} inlineArrays />);
    expect(container.querySelector('pre')).toHaveClass('whitespace-pre');
    expect(lines()).toContain(`  "value": [${data.value.map(item => JSON.stringify(item)).join(', ')}],`);
    expect(lines()).toContain('  "nested": {');
    expect(lines()).toContain('    "value": [1, [2, 3]]');
    expect(JSON.parse(lines().join('\n'))).toEqual(data);
  });

  it('uses sm text size by default', () => {
    const { container } = renderJsonViewer({ key: 'value' });
    expect(container.querySelector('.font-mono')).toHaveClass('text-sm');
  });
});

it('keeps the JSON viewer and copy action mounted for null when explicitly requested', () => {
  const { rerender, container } = render(<JsonViewer data={{ start: '2026-12-07' }} isNullVisibleState />);
  expect(container.querySelector('pre')).toHaveTextContent('2026-12-07');
  rerender(<JsonViewer data={null} isNullVisibleState />);
  expect(container.querySelector('pre')).toHaveTextContent(/^null$/);
  expect(screen.getByRole('button', { name: '复制' })).toBeInTheDocument();
  rerender(<JsonViewer data={{ start: '2026-12-08' }} isNullVisibleState />);
  expect(container.querySelector('pre')).toHaveTextContent('2026-12-08');
});

it('retains the default empty placeholder for null and undefined', () => {
  const { container, rerender } = render(<JsonViewer data={null} />);
  expect(container.querySelector('pre')).toBeNull();
  rerender(<JsonViewer data={undefined} isNullVisibleState />);
  expect(container.querySelector('pre')).toBeNull();
});
