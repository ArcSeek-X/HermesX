/**
 * @file TreeItemMenu.test.tsx
 * @description 使用真实Pro树验证树节点触发器的操作隔离、禁用联动与键盘关闭。
 *   菜单渲染细节（分区/配色/字号/对齐）已迁至 HrsDropdown 单测。
 * @author Lensgcx (GaoCangxiong)
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { Tree, TreeItemMenu } from '..';

/** 操作菜单不得改变checkbox或行选择。 */
it('runs a custom action without changing selection', async () => {
  const changeTreeSelectionFn = vi.fn();
  const editTreeNodeFn = vi.fn();
  render(<Tree aria-label="分组" items={[{ id: 1, label: '系统' }, { id: 2, label: '投研' }]}
    selectionMode="multiple" selectedKeys={[1]} onSelectionChange={changeTreeSelectionFn}
    nodeActionsFn={() => [{ content: [{ code: 'edit', label: '编辑', actionFn: editTreeNodeFn }] }]} />);
  fireEvent.click(screen.getByRole('button', { name: '投研 · 操作' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: '编辑' }));
  expect(editTreeNodeFn).toHaveBeenCalledOnce();
  expect(changeTreeSelectionFn).not.toHaveBeenCalled();
  expect(screen.getByRole('row', { name: '系统' })).toHaveAttribute('aria-selected', 'true');
  await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
});

/** Escape关闭菜单后焦点回到所属节点。 */
it('closes with Escape and keeps focus in the node', async () => {
  render(<Tree aria-label="分组" items={[{ id: 1, label: '系统' }]} nodeActionsFn={() => [{ content: [{ code: 'edit', label: '编辑', actionFn: vi.fn() }] }]} />);
  const treeTriggerData = screen.getByRole('button', { name: '系统 · 操作' });
  treeTriggerData.focus();
  fireEvent.keyDown(treeTriggerData, { key: 'Enter', code: 'Enter' });
  fireEvent.keyUp(treeTriggerData, { key: 'Enter', code: 'Enter' });
  fireEvent.keyDown(await screen.findByRole('menu'), { key: 'Escape', code: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
  await waitFor(() => expect(screen.getByRole('row', { name: '系统' })).toHaveFocus());
});

/** 禁用可以作用于单个菜单动作或整棵树。 */
it('disables individual actions and the entire tree', async () => {
  const editTreeNodeFn = vi.fn();
  const { unmount } = render(<TreeItemMenu treeMenuLabelMsg="操作" treeActionsData={[{ content: [
    { code: 'edit', label: '编辑', disabled: true, actionFn: editTreeNodeFn },
  ] }]} />);
  fireEvent.click(screen.getByRole('button', { name: '操作' }));
  const treeActionData = await screen.findByRole('menuitem', { name: '编辑' });
  expect(treeActionData).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(treeActionData);
  expect(editTreeNodeFn).not.toHaveBeenCalled();
  unmount();
  render(<Tree aria-label="禁用树" isDisabled items={[{ id: 1, label: '系统' }]}
    nodeActionsFn={() => [{ content: [{ code: 'edit', label: '编辑', actionFn: editTreeNodeFn }] }]} />);
  expect(screen.getByRole('button', { name: '系统 · 操作' })).toBeDisabled();
  expect(screen.getByRole('row', { name: '系统' })).toHaveAttribute('aria-disabled', 'true');
});

/** 数据引用未变化时，操作闭包与写入禁用态仍须随父组件更新。 */
it('updates action callbacks and disabled state with the same node array', async () => {
  const treeNodesData = [{ id: 0, label: '根节点', children: [{ id: 1, label: '系统' }] }];
  const editTreePreviousFn = vi.fn();
  const editTreeCurrentFn = vi.fn();
  const { rerender } = render(<Tree aria-label="分组" items={treeNodesData} defaultExpandedKeys={[0]}
    nodeActionsFn={() => [{ content: [{ code: 'edit', label: '编辑', actionFn: editTreePreviousFn }] }]} />);
  rerender(<Tree aria-label="分组" items={treeNodesData} defaultExpandedKeys={[0]} isDisabled
    nodeActionsFn={() => [{ content: [{ code: 'edit', label: '编辑', actionFn: editTreeCurrentFn }] }]} />);
  expect(screen.getByRole('button', { name: '系统 · 操作' })).toBeDisabled();
  rerender(<Tree aria-label="分组" items={treeNodesData} defaultExpandedKeys={[0]}
    nodeActionsFn={() => [{ content: [{ code: 'edit', label: '编辑', actionFn: editTreeCurrentFn }] }]} />);
  fireEvent.click(screen.getByRole('button', { name: '系统 · 操作' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: '编辑' }));
  expect(editTreePreviousFn).not.toHaveBeenCalled();
  expect(editTreeCurrentFn).toHaveBeenCalledOnce();
});
