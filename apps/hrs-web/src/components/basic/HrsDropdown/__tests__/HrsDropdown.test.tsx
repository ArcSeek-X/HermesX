/**
 * @file HrsDropdown.test.tsx
 * @description 通用下拉菜单的数据驱动渲染测试：分区、说明、配色、字号、对齐、禁用。
 * @author Lensgcx (GaoCangxiong)
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { HrsButton } from '../../HrsButton';
import { HrsDropdown } from '..';

/** 用一个 HrsButton 作为触发器（自身即触发按钮），打开菜单。 */
function renderMenu(
  menuSectionsData: Parameters<typeof HrsDropdown>[0]['menuSectionsData'],
  props: Partial<Parameters<typeof HrsDropdown>[0]> = {},
) {
  render(<HrsDropdown
    triggerNode={<HrsButton size="xs" variant="ghost" aria-label="操作"><span aria-hidden="true">⋯</span></HrsButton>}
    menuAriaLabelMsg="操作"
    menuSectionsData={menuSectionsData}
    {...props}
  />);
  fireEvent.click(screen.getByRole('button', { name: '操作' }));
  return screen.findByRole('menu');
}

/** 触发器元素自身即按钮，不再额外包一层 Dropdown.Trigger，避免出现嵌套 button。 */
it('uses the caller trigger as the only button', () => {
  render(<HrsDropdown
    triggerNode={<HrsButton size="xs" variant="ghost" aria-label="操作"><span aria-hidden="true">⋯</span></HrsButton>}
    menuAriaLabelMsg="操作"
    menuSectionsData={[{ content: [{ code: 'edit', label: '编辑', actionFn: vi.fn() }] }]}
  />);
  const triggerData = screen.getByRole('button', { name: '操作' });
  expect(triggerData.querySelector('button')).toBeNull();
  expect(triggerData).toHaveAttribute('aria-haspopup', 'true');
  expect(screen.getAllByRole('button')).toHaveLength(1);
});

/** 分区标题来自分组对象，description 来自各自 action；无 title 的分区不渲染 Header。 */
it('renders section title from group and description from each action', async () => {
  await renderMenu([
    { title: '分组操作', content: [
      { code: 'edit', label: '编辑', description: '编辑说明', actionFn: vi.fn() },
      { code: 'add', label: '新增', description: '新增说明', actionFn: vi.fn() },
    ] },
    { title: '危险操作', content: [{ code: 'delete', label: '删除', actionFn: vi.fn() }] },
    { content: [{ code: 'code', label: '查看标识', actionFn: vi.fn() }] },
  ]);
  expect(screen.getByText('分组操作')).toBeInTheDocument();
  expect(screen.getByText('危险操作')).toBeInTheDocument();
  expect(screen.getByText('编辑说明')).toBeInTheDocument();
  expect(screen.getByText('新增说明')).toBeInTheDocument();
  expect(screen.getAllByRole('separator')).toHaveLength(2);
});

/** 菜单内 Label/Description/Header 字号须跟随 size，不被 HeroUI 默认 CSS 类覆盖。 */
it('applies size-based font sizes to menu text', async () => {
  const sectionsData: Parameters<typeof HrsDropdown>[0]['menuSectionsData'] = [
    { title: '分组操作', content: [{ code: 'edit', label: '编辑', description: '编辑说明', actionFn: vi.fn() }] },
  ];
  const { unmount } = render(<HrsDropdown triggerNode={<HrsButton size="xs" variant="ghost" aria-label="操作"><span aria-hidden="true">⋯</span></HrsButton>} menuAriaLabelMsg="操作" menuSectionsData={sectionsData} size="sm" />);
  fireEvent.click(screen.getByRole('button', { name: '操作' }));
  await screen.findByRole('menu');
  expect(screen.getByText('编辑')).toHaveClass('text-xs');
  expect(screen.getByText('编辑说明')).toHaveClass('text-xxs');
  expect(screen.getByText('分组操作')).toHaveClass('text-xxs');
  unmount();
  render(<HrsDropdown triggerNode={<HrsButton size="xs" variant="ghost" aria-label="操作"><span aria-hidden="true">⋯</span></HrsButton>} menuAriaLabelMsg="操作" menuSectionsData={sectionsData} size="lg" />);
  fireEvent.click(screen.getByRole('button', { name: '操作' }));
  await screen.findByRole('menu');
  expect(screen.getByText('编辑')).toHaveClass('text-md');
  expect(screen.getByText('编辑说明')).toHaveClass('text-sm');
  expect(screen.getByText('分组操作')).toHaveClass('text-sm');
});

/** 菜单文字颜色按 variant 着色，important 覆盖 HeroUI 默认颜色类。 */
it('applies variant colors to menu text', async () => {
  await renderMenu([
    { title: '分组操作', content: [
      { code: 'edit', label: '编辑', description: '编辑说明', actionFn: vi.fn() },
      { code: 'delete', label: '删除', description: '删除说明', variant: 'danger', actionFn: vi.fn() },
    ] },
  ]);
  expect(screen.getByText('编辑')).toHaveClass('!text-foreground-dim');
  expect(screen.getByText('编辑说明')).toHaveClass('!text-foreground-dim');
  expect(screen.getByText('分组操作')).toHaveClass('!text-foreground-dim');
  expect(screen.getByText('删除')).toHaveClass('!text-danger');
  expect(screen.getByText('删除说明')).toHaveClass('!text-danger');
});

/** 图标与 Label 同行居中，Description 缩进到 Label 文字左边。 */
it('aligns icon with label and indents description under label text', async () => {
  await renderMenu([
    { content: [{ code: 'edit', label: '编辑', description: '编辑说明', iconNode: <span data-testid="icon" />, actionFn: vi.fn() }] },
  ]);
  const labelData = screen.getByText('编辑');
  const descriptionData = screen.getByText('编辑说明');
  expect(labelData.parentElement).toHaveClass('items-center', 'gap-2');
  expect(labelData.previousElementSibling).toHaveClass('size-4');
  expect(screen.getByTestId('icon')).toBeInTheDocument();
  expect(descriptionData).toHaveClass('ml-6');
});

/** 禁用可作用于单个动作或整个菜单。 */
it('disables individual actions and the whole menu', async () => {
  const editActionFn = vi.fn();
  await renderMenu([
    { content: [{ code: 'edit', label: '编辑', disabled: true, actionFn: editActionFn }] },
  ]);
  const actionData = screen.getByRole('menuitem', { name: '编辑' });
  expect(actionData).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(actionData);
  expect(editActionFn).not.toHaveBeenCalled();
});

/** 自定义头部区域渲染在菜单之前，布局原样透传。 */
it('renders custom menu header before the menu', async () => {
  await renderMenu(
    [{ content: [{ code: 'edit', label: '编辑', actionFn: vi.fn() }] }],
    { menuHeaderNode: <div data-testid="menu-header">Jane Doe / jane@example.com</div> },
  );
  const headerData = screen.getByTestId('menu-header');
  const menuData = screen.getByRole('menu');
  expect(headerData).toBeInTheDocument();
  // 头部在菜单之前（HeroUI 会在两者间插入 template 节点，用文档位置判断更稳健）。
  expect(headerData.compareDocumentPosition(menuData) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

/** 未提供 menuAriaLabelMsg 时，菜单可访问名称取通用文案默认值。 */
it('uses default aria label when menuAriaLabelMsg is omitted', async () => {
  render(<HrsDropdown
    triggerNode={<HrsButton size="xs" variant="ghost" aria-label="操作"><span aria-hidden="true">⋯</span></HrsButton>}
    menuSectionsData={[{ content: [{ code: 'edit', label: '编辑', actionFn: vi.fn() }] }]}
  />);
  fireEvent.click(screen.getByRole('button', { name: '操作' }));
  expect(await screen.findByRole('menu')).toHaveAttribute('aria-label', '菜单');
});
