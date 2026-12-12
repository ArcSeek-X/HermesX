import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { HrsSelect } from '..';

it('renders empty-state content outside the option list and keeps it interactive', async () => {
  const onChange = vi.fn();
  const onRetry = vi.fn();
  render(
    <HrsSelect
      label="市场"
      options={[]}
      placeholder="没有可用数据"
      onChange={onChange}
      emptyContent={(
        <span>
          加载失败
          <button type="button" onClick={onRetry}>重试</button>
        </span>
      )}
    />,
  );

  const trigger = screen.getByRole('button', { name: /市场/ });
  fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 });
  fireEvent.pointerUp(trigger, { pointerType: 'mouse', button: 0 });
  fireEvent.click(trigger);

  // 空态内容由 renderEmptyState 渲染，不占用可选中选项
  expect(await screen.findByText('加载失败')).toBeInTheDocument();
  expect(screen.queryAllByRole('listbox')).toHaveLength(1);

  fireEvent.click(screen.getByRole('button', { name: '重试' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
  expect(onChange).not.toHaveBeenCalled();
});

it('keeps the placeholder as empty-state content when emptyContent is absent', async () => {
  const onChange = vi.fn();
  render(<HrsSelect label="市场" options={[]} placeholder="没有可用数据" onChange={onChange} />);

  const trigger = screen.getByRole('button', { name: /市场/ });
  fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 });
  fireEvent.pointerUp(trigger, { pointerType: 'mouse', button: 0 });
  fireEvent.click(trigger);

  // 触发器自身也显示 placeholder，弹层内应再出现一处空态文案
  await screen.findAllByText('没有可用数据').then(nodes => expect(nodes.length).toBeGreaterThan(1));
  expect(onChange).not.toHaveBeenCalled();
});

it('opens again after closing an empty-state popover', async () => {
  render(<HrsSelect label="市场" options={[]} placeholder="没有可用数据" />);

  const trigger = screen.getByRole('button', { name: /市场/ });
  const open = async () => {
    fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 });
    fireEvent.pointerUp(trigger, { pointerType: 'mouse', button: 0 });
    fireEvent.click(trigger);
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'));
  };

  await open();
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
  await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));

  // allowsEmptyCollection 让空集合也能重复展开
  await open();
});
