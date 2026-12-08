/**
 * @file Tree.test.tsx
 * @description 使用真实Pro FileTree验证递归数据、受控更新、选择、展开及禁用，不mock树组件。
 * @author Lensgcx (GaoCangxiong)
 */
import { createRef, useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Selection } from 'react-aria-components';
import { expect, it, vi } from 'vitest';
import { Tree, type TreeNodeDef } from '..';

/** 基础节点：保留数字id，覆盖不同类型标识与三级层级。 */
const treeNodesData: TreeNodeDef[] = [
  { id: 1, label: '系统', icon: 'Folder', expandedIcon: 'FolderOpen', children: [
    { id: 2, label: '组织', icon: 'Users', children: [{ id: 3, label: '研发', icon: 'FileText' }] },
  ] },
  { id: 4, label: '停用', isDisabled: true, children: [{ id: 5, label: '停用下级' }] },
];

/** 展开与选择独立，原生ref保留。 */
it('renders recursive data and expands without selecting the parent', async () => {
  const changeTreeSelectionFn = vi.fn();
  const treeElementRefData = createRef<HTMLDivElement>();
  render(<Tree aria-label="分组" items={treeNodesData} selectionMode="single" showCheckboxes={false}
    ref={treeElementRefData} onSelectionChange={changeTreeSelectionFn} />);
  expect(treeElementRefData.current).toHaveAttribute('data-slot', 'file-tree');
  expect(screen.queryByText('组织')).not.toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button')[0]);
  expect(await screen.findByText('组织')).toBeInTheDocument();
  expect(changeTreeSelectionFn).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('组织'));
  await waitFor(() => expect(changeTreeSelectionFn).toHaveBeenCalledOnce());
  expect([...changeTreeSelectionFn.mock.calls[0][0]]).toEqual([2]);
});

/** checkbox使用原生集合选择，不默认级联选中父子。 */
it('supports multiple checkboxes and single selection', async () => {
  /** 调用方维护选中集合，使测试覆盖真实受控路径。 */
  function ControlledTree() {
    const [treeSelectedIdsData, setTreeSelectedIdsFn] = useState<Selection>(new Set());
    return <Tree aria-label="多选" items={treeNodesData} selectionMode="multiple" selectedKeys={treeSelectedIdsData}
      onSelectionChange={setTreeSelectedIdsFn} defaultExpandedKeys={[1, 2, 4]} />;
  }
  const { unmount } = render(<ControlledTree />);
  fireEvent.click(screen.getByRole('row', { name: '系统' }).querySelector('input')!);
  fireEvent.click(screen.getByRole('row', { name: '研发' }).querySelector('input')!);
  await waitFor(() => expect(screen.getByRole('row', { name: '系统' })).toHaveAttribute('aria-selected', 'true'));
  expect(screen.getByRole('row', { name: '研发' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('row', { name: '组织' })).toHaveAttribute('aria-selected', 'false');
  expect(screen.getByRole('row', { name: '停用下级' })).toHaveAttribute('aria-disabled', 'true');
  unmount();
  const changeTreeSelectionFn = vi.fn();
  render(<Tree aria-label="单选" items={treeNodesData} selectionMode="single" defaultExpandedKeys={[1]} onSelectionChange={changeTreeSelectionFn} />);
  fireEvent.click(screen.getByRole('row', { name: '组织' }).querySelector('input')!);
  await waitFor(() => expect([...changeTreeSelectionFn.mock.calls.at(-1)![0]]).toEqual([2]));
});

/** 受控展开经回调更新，键盘向右展开；图标按名称解析而非业务硬编码。 */
it('preserves keyboard expansion, icons, sizes and empty state', async () => {
  const changeTreeExpandedFn = vi.fn();
  const { rerender } = render(<Tree aria-label="受控" items={treeNodesData} size="lg" expandedKeys={[]} onExpandedChange={changeTreeExpandedFn} />);
  const treeRootRowData = screen.getByRole('row', { name: '系统' });
  treeRootRowData.focus();
  fireEvent.keyDown(treeRootRowData, { key: 'ArrowRight', code: 'ArrowRight' });
  await waitFor(() => expect(changeTreeExpandedFn).toHaveBeenCalledWith(new Set([1])));
  expect(screen.getByRole('treegrid')).toHaveClass('file-tree--lg');
  expect(treeRootRowData.querySelector('.lucide-folder')).toBeInTheDocument();
  rerender(<Tree aria-label="受控" items={treeNodesData} expandedKeys={[1]} />);
  expect(screen.getByRole('row', { name: '系统' }).querySelector('.lucide-folder-open')).toBeInTheDocument();
  rerender(<Tree aria-label="空" items={[]} renderEmptyState={() => '没有分组'} />);
  expect(await screen.findByText('没有分组')).toBeInTheDocument();
});

/** 用新数据更新受控树，不残留内部初始副本；禁用与自定义图标独立于数据更新。 */
it('reflects new arrays, custom icons and inherited disabled keys', () => {
  /** 业务方可注册自己的图标。 */
  function CustomTreeIcon() { return <svg data-testid="tree-custom-icon" aria-hidden />; }
  const { rerender } = render(<Tree aria-label="动态" items={treeNodesData} defaultExpandedKeys={[1]} disabledKeys={[1]}
    iconComponentsData={{ FolderOpen: CustomTreeIcon }} />);
  expect(screen.getByRole('row', { name: '组织' })).toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByTestId('tree-custom-icon')).toBeInTheDocument();
  rerender(<Tree aria-label="动态" items={[{ id: 'new', label: '新增分组', icon: 'unknown' }]} className={() => 'p-8'} />);
  expect(screen.queryByText('组织')).not.toBeInTheDocument();
  expect(screen.getByText('新增分组')).toBeInTheDocument();
  expect(screen.getByRole('treegrid')).toHaveClass('p-8');
});
