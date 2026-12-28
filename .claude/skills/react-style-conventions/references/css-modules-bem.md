# CSS Modules / BEM / SCSS / CSS-in-JS

## 目录

1. 方案选择判定
2. CSS Modules 约定
3. BEM 约定
4. SCSS 嵌套约定
5. CSS-in-JS 约定
6. 文件与目录结构
7. 与 Tailwind 共存

---

## 1. 方案选择判定

新项目选型优先推荐 Tailwind CSS。已有项目按目标模块的约定选择，混用时先确认各方案的职责。

| 信号 | 方案 | 理由 |
|---|---|---|
| 已有 `*.module.css/scss` | CSS Modules | 与现状一致，局部作用域已解决冲突 |
| 全局单一 `index.css` 且类名有语义 | BEM | 唯一命名空间，需要靠 BEM 防冲突 |
| 已用 `styled-components`/`emotion` | CSS-in-JS | 不迁移，新增沿用 |
| 新项目、无历史包袱 | Tailwind（必要时 + CSS Modules 处理复杂动画/伪元素） | 原子类 + 少量局部样式 |

---

## 2. CSS Modules 约定

**文件名**：新模块默认推荐 kebab-case，放在所属组件或页面附近。沿用所在目录的命名习惯时，组件可用 PascalCase（`SidebarNav.module.scss`），页面可用 camelCase（`homeWorkspace.module.scss`）。已有文件可保留原名。

```
components/UserCard/
├── UserCard.tsx
├── user-card.module.scss
└── index.ts
```

**类名**：模块内用 camelCase，可直接点访问。

```scss
// user-card.module.scss
.root { display: flex; }
.avatarLarge { width: 64px; border-radius: var(--radius-avatar); }
.title { font-weight: 600; }
```

```tsx
<div className={styles.root}>
  <img className={styles.avatarLarge} alt="" />
  <h3 className={styles.title}>{title}</h3>
</div>
```

**规则**
1. 需要给整个组件设置样式或限定作用域时，默认推荐 `.root`，也可沿用 `.workspace` 等已有语义根类。只给局部部位写样式时可直接使用 `.navThumb`、`.menuItem`，无需额外添加 `.root` 或包裹节点。
2. 优先通过公开接口为目标节点设置局部类。能指定部位属性时，可自行传入 `data-part="dialog-body"`，并用模块根类限定范围：
   ```scss
   .root [data-part='dialog-body'] { padding: 0; }
   ```
   该选择器要求目标节点位于 `.root` 内。通过 Portal 挂载到外部时，直接给浮层传模块类或把作用域移到实际容器。只有匹配公开的全局类时才用局部限定的 `:global()`。
3. `composes` 只用于复用本模块内原子类，禁止 `composes: x from global`（跨模块耦合）。
4. 优先匹配原生状态和符合控件语义的 ARIA 属性。模块内布尔状态类用 `.root.isDragging`、`.root.hasError`。纯视觉的多值状态使用 `data-state`，例如：
   ```tsx
   <div className={styles.root} data-state={open ? 'open' : 'closed'} />
   ```
   ```scss
   .root[data-state='open'] { max-height: 480px; }
   ```
5. 模块作用域已隔离，部位可用 `.title`、`.body` 等短名。一个页面有多个独立区域时，按职责分别命名，例如 `.workspace` 和 `.dialogScope`。
6. 禁止在 CSS Modules 里写元素选择器 `div {}`、`h3 {}`，会污染全局。

---

## 3. BEM 约定

**块**：组件名 kebab-case，`.user-card`、`.order-list`。
**元素**：`__` + 部位词，`.user-card__avatar`。
**修饰符**：`--` + 变体词，必须与基础类共存。

```html
<article class="user-card user-card--compact is-selected">
  <div class="user-card__header">
    <img class="user-card__avatar user-card__avatar--large" alt="" />
    <h3 class="user-card__title">…</h3>
  </div>
  <div class="user-card__actions">…</div>
</article>
```

**规则**
1. 元素名不带块前缀重复：`__avatar` 而非 `__user-card-avatar`。
2. 元素不跨块引用：`.user-card__title` 不能出现在 `.order-list` 内部，需复用时抽 `.title` 独立块并 mix。
3. 修饰符不单独使用。
4. 修饰符描述设计变体（`--compact`）。运行时优先匹配原生或 ARIA 状态。自定义全局状态用 `is-*` 表示当前状态、`has-*` 表示具有某项条件，例如 `.user-card.is-dragging`、`.user-card.has-error`。
5. mix 组合代替后代选择器：`<div class="card user-card">`。
6. 禁止 `.block [class*="__title"]` 这类属性选择器做样式。

---

## 4. SCSS 嵌套约定

```scss
.user-card {
  padding: var(--space-gutter);

  // 元素：用 &__ 简写，编译后是 .user-card__header，平铺不嵌套
  &__header { display: flex; }

  // 修饰符
  &--compact { padding: 8px; }

  // 状态
  &.is-selected { border-color: var(--color-brand-primary); }

  // 伪类
  &:hover { background: var(--color-surface-hover); }
}
```

- 嵌套 ≤3 层，超过就拆块。
- 禁止 `& &`、`&&`、`& + &` 这类可读性差的写法。
- 禁止用后代选择器 `.user-card .title`，改用 BEM 或 mix。
- 变量：组件内私有变量用 `--local-*`，不要覆盖全局 token。
- `@mixin` / `@include` 命名 camelCase（`@mixin truncateLines`），放 `src/style/_mixins.scss`（按需建立）。
- `@use` 代替 `@import`（Dart Sass 已弃用 `@import`）。

---

## 5. CSS-in-JS 约定

**stylelint 不覆盖此路径，靠 ESLint 与评审约束。**

```tsx
// ✅ PascalCase + Styled 前缀；变体用 props 计算，命名语义化
const StyledCard = styled.div<{ $compact?: boolean }>`
  padding: ${({ $compact }) => ($compact ? '8px' : '16px')};
  border-radius: var(--radius-card);
`

const S = {
  Header: styled.header`display: flex; gap: 8px;`,
  Avatar: styled.img`width: 64px;`,
}

// ✅ 组件内使用
<StyledCard $compact>
  <S.Header>…</S.Header>
</StyledCard>
```

- 组件名 PascalCase，前缀 `Styled` 或命名空间对象 `S.*`，二选一并全项目统一。
- transient props 用 `$` 前缀（`$compact`），避免透传到 DOM 产生 React 警告。
- 主题 token 从 `props.theme` 取，禁止硬编码色值：`${({ theme }) => theme.color.brand}`。
- 单文件样式组件 ≤10 个，超过说明该抽 CSS Modules 或组件。
- 不为一次性覆盖新建 styled 组件，用 `css` prop 或 `className` 组合。

---

## 6. 文件与目录结构

目录和入口见[项目样式指南](style-guide.md)。共享领域规则放在 `src/style/classify/`，组件和页面私有样式就近放置，如 `UserCard.tsx` 与 `user-card.module.scss`。

---

## 7. 与 Tailwind 共存

推荐以 Tailwind 为主，已有模块可沿用原有分工。常见组合如下：

1. **Tailwind 为主 + CSS Modules 处理复杂场景**（复杂 keyframes、多伪元素、大量 `:where` 结构）：
   ```scss
   // fancy-hover.module.scss —— 只写工具类表达不了的部分
   .root { animation: shimmer 1.2s infinite; }
   ```
   ```tsx
   <div className={cn('relative overflow-hidden', styles.root)} />
   ```
2. **CSS Modules 为主 + Tailwind 处理布局**：组件内部外观保留在模块文件中，调用方用 `className` 设置外部布局，如 `className={cn(styles.root, 'col-span-2 self-start')}`。

禁止：同一元素上让两种方案同时决定同一属性（`className="flex"` 且 `styles.root { display: grid }`），冲突时以模块样式为准会导致不可预测，必须二者取一。
