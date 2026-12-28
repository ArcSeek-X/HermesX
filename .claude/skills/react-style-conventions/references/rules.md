# 规则条文与正反例

## 目录

1. 命名形态：字符集与分隔符
2. 语义词表（部位词 / 状态词 / 禁用词）
3. BEM 完整语法
4. 嵌套与层级上限
5. 反模式清单（错误 → 问题 → 改法）
6. 可校验正则
7. 存量代码重构手法

---

## 1. 命名形态：字符集与分隔符

全局自定义类名使用小写字母、数字和连字符。BEM 用 `__` 分隔元素、`--` 分隔修饰符。CSS Modules 的文件名和局部类名分别遵循下表。

| 名称 | 规则 | 依据 |
|---|---|---|
| kebab-case | 全局自定义类、领域样式文件名、data 属性、CSS Modules 默认推荐文件名 | 如 `form.scss`、`user-card.module.scss` |
| camelCase | CSS Modules 局部类及导出引用、JS/TS 变量、cva variants key | 可直接点访问，模块文件名也可沿用 `homeWorkspace.module.scss` |
| PascalCase | 组件名、CSS-in-JS 样式组件、与组件同名的模块文件 | 如 `SidebarNav.tsx`、`SidebarNav.module.scss` |
| snake_case | 禁用 | 与 BEM 的 `__` 视觉冲突 |
| UPPER_CASE | 仅 CSS 变量历史写法，新代码用 `--kebab` | — |

**禁止出现的形态**：`userCard`（全局 CSS 里）、`UserCard`（类名）、`user-card_avatar`（混用 `_` 与 `-`）、`user--card`（`--` 只用于修饰符）、`u-c`（缩写不可读）。

---

## 2. 语义词表

统一词表能避免「同一个东西三种叫法」，这是评审里最常见的噪音来源。

**部位词（元素名优先从此表取）**
`root`、`header`、`body`、`footer`、`content`、`sidebar`、`aside`、`main`、`title`、`subtitle`、`desc`、`meta`、`avatar`、`icon`、`thumb`、`media`、`badge`、`tag`、`label`、`value`、`field`、`control`、`actions`、`toolbar`、`list`、`item`、`cell`、`row`、`col`、`group`、`divider`、`overlay`、`mask`、`panel`、`section`、`empty`、`placeholder`、`skeleton`

**状态与交互语义**

同一状态从一个数据源派生，样式直接匹配已有语义。`is` 表示宿主当前的状态，`has` 表示宿主具有某项内容或条件。

| 场景 | 行为与语义 | 样式选择器 |
|---|---|---|
| 原生按钮禁用 | 设置 `disabled`，保留原生禁用行为 | `.btn:disabled` |
| 保留焦点的禁用操作 | 使用 `aria-disabled="true"`，在统一激活入口拦截点击、键盘激活和默认操作；涉及表单时也检查提交入口 | `.btn[aria-disabled="true"]` |
| 键盘焦点、按下、勾选 | 复用浏览器原生状态，保留可见焦点 | `:focus-visible`、`:active`、`:checked` |
| 展开、切换按钮、当前页 | 按控件语义设置 `aria-expanded`、`aria-pressed`、`aria-current="page"`，同步实际内容和行为 | `[aria-expanded="true"]`、`[aria-pressed="true"]`、`[aria-current="page"]` |
| 纯视觉状态 | 多值优先 `data-state`，布尔类按作用域命名并限定宿主 | `.panel[data-state="closing"]`、`.panel.is-dragging`、`.form-field.has-error` |

全局自定义状态用 `is-*` / `has-*`，CSS Modules 用 `isDragging` / `hasError`。已有原生或 ARIA 状态时直接匹配，避免再维护同义类。仅为视觉效果设置的属性用 `data-*`。

**修饰符词（`--` 后）**
尺寸 `--sm/--md/--lg`、语气 `--primary/--secondary/--ghost/--danger/--success/--warning`、密度 `--compact/--comfortable`、位置 `--top/--bottom/--left/--right`、方向 `--horizontal/--vertical`

**禁用词**：颜色（`red/blue/green/gray`）、数值（`mt20/w100/h-full-2`）、用位置代替职责的裸类（`.left`、`.right`、`.center`、`.fl`，表达组件方位的 `.tooltip--left` 可用）、序号（`box1/item2`）、无信息缩写（`wrap/inner/outer/con`，除非项目已约定）、拼音（`yonghu`）、中文拼音缩写（`yhxx`）。

> 例外：设计系统里的语义色名（`--color-brand`、`--color-danger`）本身是语义档位，不是具体颜色，允许使用。

---

## 3. BEM 完整语法

```
.block                 组件根
.block__element        属于该块的元素
.block--modifier       块的变体
.block__element--modifier  元素的变体
```

- **块**：独立可复用的组件，命名对齐组件名。`UserCard` → `.user-card`。
- **元素**：不独立存在，**不带块前缀就无法理解**。写 `__avatar` 而不是 `__user-card-avatar`。
- **修饰符**：表示设计变体，与基础类共存。原生按钮通过 `disabled` 禁用，用 `.btn:disabled` 设置外观。
  ```html
  <button type="button" class="btn btn--primary btn--lg" disabled>保存</button>
  <!-- 不要只写 class="btn--primary" -->
  ```
- **mix 组合**（跨块复用）：`<div class="card user-card">`，第二块负责覆盖差异，避免写 `.card .user-card` 这类后代选择器。
- **禁止元素套元素**：`.card__header__title` → 改为 `.card__title`，或把 header 抽成 `.card-header` 新块。

---

## 4. 嵌套与层级上限

| 指标 | 上限 | 超限处理 |
|---|---|---|
| SCSS 嵌套层数 | 3 层（含 `&`） | 拆块或改 BEM 平铺 |
| BEM 深度 | 块 + 1 级元素 + 1 级修饰符 | 抽子组件 |
| 单个元素同时使用的手写 BEM 类名数 | 最多 6 个，Tailwind 工具类不计入 | 检查重复或互斥的修饰符，必要时提取组件变体 |
| 常规选择器特异度 | 0,2,0 以内，唯一关键节点的单独 ID 选择器例外 | 去掉 `.a .b .c` 链式 |

**关键节点的 ID 例外**：应用挂载点、全站页头、页脚、主导航和主菜单等在当前文档中唯一、职责稳定的节点，可用 `#app`、`#root`、`#header`、`#footer`、`#nav`、`#menu` 直接设置自身样式。ID 完全可选。使用 `.app-header` 或 `#header` 都符合规范，评审时无需为已有类补加 ID。已有 `#root` 可直接保留。页面有多个导航或菜单时，只有唯一的主节点适用此例外。内部元素单独用类，例如 `.menu-item`，避免 `#menu .menu-item` 把高权重带给子项。

---

## 5. 反模式清单

| 反模式 | 问题 | 改法 |
|---|---|---|
| `.red-btn` | 换主题即失效 | `.btn--danger` |
| `.mt-20` / `.w100` | 与样式实现耦合 | 用布局类 `.stack` 或直接工具类 |
| `.active` | 与业务状态撞名，无法判断作用于谁 | `.tab[aria-selected="true"]`（选中的标签页）或 `.btn:active`（按下期间） |
| `.container1/.container2` | 无语义，无法维护 | `.page-container`、`.list-container` |
| `.card__header__title` | 层级过深、绑定 DOM 结构 | `.card__title` |
| `.btn.primary` | 修饰符没用 `--`，易与其他块冲突 | `.btn--primary` |
| `#main-form .input` | 特异度过高、复用受限 | 组件根 class 限定作用域 |
| `div > span {}` | 全局污染 | 类名作用域 |
| `querySelector('.js-submit')` 与样式类混用 | 改样式破坏逻辑 | `data-action="submit"` |
| `className={'bg-' + color + '-500'}` | Tailwind JIT 扫不到，生产环境丢样式 | 映射对象 `{ red: 'bg-red-500' }` |
| `style={{ marginTop: 12 }}` 普遍使用 | 绕过 design token | 用 `--space-*` 或工具类 |
| `.box-shadow` 描述外观 | 语义错位 | `.card--elevated` |

---

## 6. 可校验正则

```text
# kebab-case + BEM（全局 CSS 推荐）
^[a-z][a-z0-9]*(-[a-z0-9]+)*(__[a-z0-9]+(-[a-z0-9]+)*)?(--[a-z0-9]+(-[a-z0-9]+)*)?$

# CSS Modules（camelCase 类名）
^[a-z][a-zA-Z0-9]*$

# 状态类
^(is|has)-[a-z][a-z0-9]*(-[a-z0-9]+)*$

# CSS 变量
^--[a-z][a-z0-9]*(-[a-z0-9]+)*$

# data 属性名
^data-[a-z][a-z0-9]*(-[a-z0-9]+)*$
```

---

## 7. 存量代码重构手法

不要一次性全量重命名，按以下顺序渐进：

1. **冻结**：新代码先按新规范写，禁止新增违规类名（CI 卡新增文件）。
2. **加别名过渡**：新类名与旧类名同时挂载，CSS 里 `@extend`/合并选择器，保证视觉零变化。
   ```scss
   .user-card, .uc-wrap { … }
   ```
3. **codemod 批量替换**：`npx jscodeshift -t rename-class.js src`，或用 `grep -rl 'uc-wrap' src | xargs sed -i 's/uc-wrap/user-card/g'`，每批 ≤1 个模块，改完跑视觉回归。
4. **删别名**：确认贡献者分支合并后再删除旧类名。
5. **兜底**：老文件加入 stylelint `ignoreFiles`，逐批移出白名单。
