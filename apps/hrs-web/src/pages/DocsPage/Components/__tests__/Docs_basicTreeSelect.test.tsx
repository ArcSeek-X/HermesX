/**
 * @file Docs_basicTreeSelect.test.tsx
 * @description 验证基础树选择器 Demo 的搜索、选择和 JSON 回显。
 * @author Lensgcx (GaoCangxiong)
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import DocsBasicTreeSelectPage from '../Docs_basicTreeSelect';

it('搜索深层节点并在单选后关闭弹层、更新 JSON', async () => {
  render(<MemoryRouter><DocsBasicTreeSelectPage /></MemoryRouter>);

  const trigger = screen.getByRole('button', { name: '选择一个节点' });
  fireEvent.click(trigger);
  const search = await screen.findByLabelText('搜索节点名称');
  fireEvent.change(search, { target: { value: '快速开始' } });
  const result = await screen.findByRole('row', { name: '快速开始' });
  expect(screen.getByRole('row', { name: '开发指南' })).toBeInTheDocument();
  expect(screen.queryByRole('row', { name: '图标库' })).not.toBeInTheDocument();
  fireEvent.click(within(result).getByRole('checkbox'));

  await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));
  expect(trigger).toHaveTextContent('快速开始');
  const selectionJson = screen.getByRole('heading', { name: '选中结果' }).closest('section')?.querySelector('pre');
  expect(JSON.parse(selectionJson?.textContent ?? '')).toEqual({
    selectionMode: 'single',
    value: ['getting-started'],
    selectedNodes: [{ id: 'getting-started', label: '快速开始' }],
    onChange: {
      ids: ['getting-started'],
      currentNode: { id: 'getting-started', label: '快速开始' },
      selectedNodes: [{ id: 'getting-started', label: '快速开始' }],
    },
  });

  const nodesJson = screen.getByRole('heading', { name: 'nodes 下拉树的节点渲染数据结构示例' }).closest('section')?.querySelector('pre');
  expect(JSON.parse(nodesJson?.textContent ?? '')).toEqual(expect.arrayContaining([
    expect.objectContaining({
      id: 'docs',
      label: '项目文档',
      children: expect.arrayContaining([
        { id: 'guides', label: '开发指南', children: [{ id: 'getting-started', label: '快速开始' }] },
      ]),
    }),
  ]));
});

it('多选保持弹层打开，两个示例独立保存选择', async () => {
  render(<MemoryRouter><DocsBasicTreeSelectPage /></MemoryRouter>);

  const presetTrigger = screen.getByRole('button', { name: '多选带初始值' });
  expect(presetTrigger).toHaveTextContent('图标库、更新记录、快速开始');
  const trigger = screen.getByRole('button', { name: '默认多选' });
  expect(trigger).toHaveTextContent('请选择节点');
  fireEvent.click(trigger);
  for (const name of ['图标库', '页面模板']) {
    fireEvent.click(within(await screen.findByRole('row', { name })).getByRole('checkbox'));
  }

  expect(trigger).toHaveAttribute('aria-expanded', 'true');
  expect(trigger).toHaveTextContent('图标库、页面模板');
  expect(presetTrigger).toHaveTextContent('图标库、更新记录、快速开始');
  expect(screen.getByText('示例二：多选与初始值').closest('section')?.textContent).toContain('"id": "templates"');
});

it.each([
  ['父子关联单选', '父子关联多选', 'single'],
  ['父子关联多选', '父子关联单选', 'multiple'],
] as const)('%s区分显式选择与带选节点', async (label, otherLabel, selectionMode) => {
  render(<MemoryRouter><DocsBasicTreeSelectPage /></MemoryRouter>);

  const linkSwitch = screen.getByRole('switch', { name: '父子节点选择关联' });
  const panel = screen.getByRole('group', { name: label });
  const otherPanel = screen.getByRole('group', { name: otherLabel });
  const trigger = within(panel).getByRole('button', { name: label });
  const json = panel.querySelector('pre');
  expect(linkSwitch).not.toBeChecked();
  expect(Object.keys(JSON.parse(json?.textContent ?? ''))).toEqual([
    'selectionMode', 'nodeCascade', 'value', 'selectedNodes', 'onChange',
  ]);
  fireEvent.click(linkSwitch);
  fireEvent.click(trigger);
  fireEvent.click(within(await screen.findByRole('row', { name: '设计资源' })).getByRole('checkbox'));

  expect(JSON.parse(json?.textContent ?? '')).toMatchObject({
    selectionMode,
    nodeCascade: true,
    value: ['design'],
    onChange: { ids: ['design'], currentNode: { id: 'design', label: '设计资源' } },
  });
  expect(JSON.parse(otherPanel.querySelector('pre')?.textContent ?? '')).toMatchObject({ value: [] });
  if (selectionMode === 'single') {
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));
    fireEvent.click(trigger);
  } else {
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  }
  expect(within(await screen.findByRole('row', { name: '图标库' })).getByRole('checkbox')).toBeChecked();
  fireEvent.click(within(screen.getByRole('row', { name: '项目文档' })).getByRole('checkbox'));
  expect(JSON.parse(json?.textContent ?? '')).toMatchObject({
    value: selectionMode === 'single' ? ['docs'] : ['design', 'docs'],
  });

  if (selectionMode === 'multiple') fireEvent.click(trigger);
  await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));
  fireEvent.click(linkSwitch);
  expect(JSON.parse(json?.textContent ?? '')).toMatchObject({ nodeCascade: false, value: [], onChange: null });
});

it('展示四档尺寸及已选值的禁用态', async () => {
  render(<MemoryRouter><DocsBasicTreeSelectPage /></MemoryRouter>);

  for (const name of ['xs', 'sm（默认）', 'md', 'lg']) {
    expect(screen.getByRole('button', { name })).toBeEnabled();
  }
  fireEvent.click(screen.getByRole('button', { name: 'xs' }));
  fireEvent.click(await screen.findByRole('row', { name: '图标库' }));
  expect(screen.getByRole('button', { name: 'xs' })).toHaveTextContent('图标库');
  expect(screen.getByRole('button', { name: 'lg' })).not.toHaveTextContent('图标库');

  const disabledTrigger = screen.getByRole('button', { name: '已禁用' });
  expect(disabledTrigger).toBeDisabled();
  expect(disabledTrigger).toHaveTextContent('图标库');
  expect(disabledTrigger).toHaveAttribute('aria-expanded', 'false');
});
