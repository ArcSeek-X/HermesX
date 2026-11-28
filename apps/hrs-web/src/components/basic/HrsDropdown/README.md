# HrsDropdown 数据驱动下拉菜单

基于 HeroUI `Dropdown` 的通用操作菜单：调用方提供**触发元素**和**分区动作数据**，组件渲染完整弹层 UI。菜单只描述操作，不含业务请求或确认弹窗。

## 职责边界

| 项 | 负责方 |
| --- | --- |
| 触发器的样式、显隐策略、`aria-label`、禁用态 | 调用方 |
| 弹层定位/层级、分区、Header、Separator、动作项、配色、字号 | `HrsDropdown` |
| 菜单上方自定义区域（`menuHeaderNode`，如用户信息卡片）的内容与布局 | 调用方 |
| 业务动作实现（`actionFn`） | 调用方 |

触发元素自身即菜单触发器（组件不再包一层 `Dropdown.Trigger`，避免嵌套 button），须为可交互元素（如 `HrsButton` / HeroUI `Button` 或原生 `<button>`）。若用头像等非按钮元素作触发器，请用按钮包裹以保证键盘可访问。HeroUI 会通过 `MenuTrigger` 在该元素上注入 `aria-haspopup` / `aria-expanded`，调用方可据此保持菜单打开时入口可见（树节点的三点按钮即用了 `aria-expanded:opacity-100`）。

## 用法

```tsx
<HrsDropdown
  triggerNode={
    <HrsButton size="xs" variant="ghost" aria-label="更多操作">
      <Ellipsis size={16} aria-hidden="true" />
    </HrsButton>
  }
  menuAriaLabelMsg="更多操作"
  menuSectionsData={[
    { title: '常规操作', content: [
      { code: 'edit', label: '编辑', iconNode: <Pencil size={14} aria-hidden="true" />, actionFn: () => openEditorFn() },
      { code: 'copy', label: '复制', description: '复制到剪贴板', actionFn: () => copyFn() },
    ] },
    { title: '危险操作', content: [
      { code: 'delete', label: '删除', variant: 'danger', actionFn: () => openDeletionFn() },
    ] },
  ]}
  isDisabledState={isWritingState}
  size="sm"
/>
```

## 数据契约

- `HrsDropdownActionDef`：`code`（唯一标识）、`label`（展示与可访问名）、`actionFn`（回调），可选 `description`、`iconNode`、`variant`（default/primary/success/warning/danger）、`disabled`（单项禁用）。
- `HrsDropdownSectionDef`：`title`（有值时渲染分区 Header）、`content`（动作列表）。分区之间自动插入 `<Separator />`。
- `menuHeaderNode`：可选，渲染在 `Dropdown.Popover` 内、`Dropdown.Menu` 之前的自定义区域，常用于用户信息卡片、账号摘要等非动作内容；组件原样透传，布局与内边距由调用方控制。
- 单项禁用用 action 上的 `disabled`，整体禁用用组件 props 的 `isDisabledState`；两者叠加（任一为 true 即禁用该项）。触发器的禁用由调用方在自己的元素上处理。

菜单项内部按 HeroUI Dropdown 标准结构渲染：图标单独一列，名称与说明以 `Label` + `Description` 上下排列；说明缩进到名称文字左边缘。`TreeMenuActionDef` / `TreeMenuSectionDef` 是上述类型的兼容别名，供树组件沿用。
