# 项目样式指南

## 目录与加载顺序

以下以 React 应用根目录为起点。多包仓库选包含该应用 `package.json` 的目录。按项目实际接入方式取用，示例中的可选文件按需建立。

入口先加载框架基础样式和主题映射，再加载全站基线与领域样式。所有 CSS `@import` 放在普通规则和 `@config` 前。已有工程先核对构建插件如何处理导入以及最终的层叠层顺序。

```css
/* src/style/index.css，Tailwind v4 默认入口 */
@import "tailwindcss";
@import "./palette.css";
@config "../../tailwind.config.js";
```

若现有构建链支持在 CSS 入口引入 SCSS，可沿用该入口。新接入时可由 `main.tsx` 在 `index.css` 之后依次导入 `./style/global.scss`、`./style/classify/index.scss`，由 Sass 独立编译。两条路径选一，避免重复输出。v4 的 `@theme`、`@utility` 等指令保留在 Tailwind 处理的 CSS 中。模块文件仅由所属组件导入。

## 主题参数

### 1. 在 palette.css 定义值

先查现有语义。按用途定义背景、前景、边框、主色及配对文字色。颜色随主题变化，圆角和间距等稳定值可由 `:root` 继承。下面统一用空格分隔的 HSL 分量，完整颜色值如 `oklch(...)` 则直接用 `var(...)`，同一变量在所有主题中保持相同值类型。

```css
/* src/style/palette.css */
:root {
  color-scheme: light;
  --background: 210 40% 98%;
  --foreground: 222 47% 11%;
  --border: 215 16% 47%;
  --primary: 224 76% 43%;
  --primary-foreground: 0 0% 100%;
  --border-subtle: 214 32% 89%;
  --surface: 0 0% 100%;
  --card-shadow: 0 2px 8px hsl(222 47% 11% / 0.1);
  --card-radius: 0.75rem;
}

.dark {
  color-scheme: dark;
  --background: 222 47% 11%;
  --foreground: 210 40% 98%;
  --border: 215 20% 65%;
  --border-subtle: 217 24% 28%;
  --surface: 217 33% 17%;
  --card-shadow: 0 2px 8px hsl(0 0% 0% / 0.35);
  --primary: 213 94% 78%;
  --primary-foreground: 222 47% 11%;
}

[data-theme="forest"] {
  --primary: 158 80% 24%;
  --primary-foreground: 0 0% 100%;
}

.dark[data-theme="forest"] {
  --primary: 156 65% 70%;
  --primary-foreground: 160 60% 10%;
}
```

示例将亮暗模式和品牌属性放在同一节点，如 `<html class="dark" data-theme="forest">`。沿用现有主题管理器的选择器。若 `data-theme` 已表示明暗模式，品牌可用 `data-brand`。局部主题只影响其子树，挂到外部的浮层需检查继承。新增品牌只覆盖有差异的值，同时检查文字与底色。原生控件的 `color-scheme` 与页面模式保持一致。

### 七项默认配置

新建 `tailwind.config.js` 时在 `theme.extend` 显式定义以下七组。已有主题逐项检查，合并缺失的键。以下数值为推荐起点，已有设计系统沿用其语义和尺度。

| 配置组 | 建议默认值 | 使用示例 |
|---|---|---|
| `colors` | 背景、前景、边框、主色与主色上的文字，复用 `palette.css` | `bg-background`、`text-foreground`、`bg-primary/90`、`text-primary-foreground` |
| `borderColor` | `subtle` 用于卡片分隔，交互控件复用对比度更高的 `border` | `border border-subtle`、`border-border` |
| `backgroundColor` | `surface` 用于浮起的卡片与面板 | `bg-surface` |
| `boxShadow` | `card` 默认向下 2px、模糊 8px，透明度随主题变化 | `shadow-card` |
| `borderRadius` | `card` 默认 `0.75rem` | `rounded-card` |
| `fontSize` | `body` 正文 `1rem/1.5`，`caption` 辅助文字 `0.875rem/1.5` | `text-body`、`text-caption` |
| `animation` | `fade-in` 淡入 `160ms ease-out`，配套同名 `keyframes` | `motion-safe:animate-fade-in` |

通用色只在 `colors` 声明一次。专用于边框或表面的值分别放入 `borderColor`、`backgroundColor`，避免同名键定义不同色值。边框颜色需配合边框宽度。减少动态效果时，内容在无动画的默认状态即可见。

### 2. 映射到 Tailwind

#### 默认方案：v4 入口加载根配置

在应用根目录的 `tailwind.config.js` 合并 `theme.extend`，通过[入口 CSS](#目录与加载顺序) 的 `@config` 加载。路径相对于声明所在的 CSS 文件。保留已有扫描路径、插件和预设。示例使用 ESM，CommonJS 项目沿用 `module.exports`。`darkMode: 'class'` 让 `dark:` 跟随 `.dark`，`bg-primary/90` 由 v4 处理透明度。

```js
export default {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        border: 'hsl(var(--border))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
      },
      borderColor: { subtle: 'hsl(var(--border-subtle))' },
      backgroundColor: { surface: 'hsl(var(--surface))' },
      boxShadow: { card: 'var(--card-shadow)' },
      borderRadius: { card: 'var(--card-radius)' },
      fontSize: {
        body: ['1rem', { lineHeight: '1.5' }],
        caption: ['0.875rem', { lineHeight: '1.5' }],
      },
      animation: { 'fade-in': 'fade-in 160ms ease-out' },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
      },
      spacing: { gutter: '1.5rem' },
    },
  },
}
```

`DEFAULT` 对应 `bg-primary`，`foreground` 对应 `text-primary-foreground`。`borderRadius.card` 生成 `rounded-card`，`spacing.gutter` 可用于 `gap-gutter`。断点按已有布局需求配置在 `theme.extend.screens`，与现有断点统一单位。只为实际复用的设计值扩展配置。

#### 可选方案：v4 纯 CSS 映射

已有纯 CSS 配置的项目沿用 `src/style/index.css`，保留前两条 `@import`，省去 `@config`。将下例写在导入之后，或放进 `src/style/hsl-inline.css` 并在入口用 `@import "./hsl-inline.css";` 引入一次。只在需要 `dark:` 跟随 `.dark` 且尚未配置时加入 `@custom-variant`。

```css
@custom-variant dark (&:where(.dark, .dark *));

@theme inline {
  --color-background: hsl(var(--background));
  --color-foreground: hsl(var(--foreground));
  --color-border: hsl(var(--border));
  --color-primary: hsl(var(--primary));
  --color-primary-foreground: hsl(var(--primary-foreground));
  --shadow-card: var(--card-shadow);
  --radius-card: var(--card-radius);
  --text-body: 1rem;
  --text-body--line-height: 1.5;
  --text-caption: 0.875rem;
  --text-caption--line-height: 1.5;
  --spacing-gutter: 1.5rem;
  --animate-fade-in: fade-in 160ms ease-out;
}

@keyframes fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

@utility border-subtle {
  border-color: hsl(var(--border-subtle));
}

@utility bg-surface {
  background-color: hsl(var(--surface));
}
```

纯 CSS 示例用 `@utility` 限定两个专用颜色的适用属性。原始参数与映射变量分别命名，避免 CSS 变量自引用。JS 和 CSS 两种方案选一维护同名映射。验收时用下例检查七组工具类、浅深主题下的表面与阴影、字号对应的行高，以及减少动态效果时的可见性。

```tsx
<article className="rounded-card border border-subtle bg-surface p-4 text-body text-foreground shadow-card motion-safe:animate-fade-in">
  <h2>订单详情</h2>
  <p className="text-caption">最后更新于今天</p>
</article>
```

### 3. 消费参数

```tsx
<button className="bg-primary px-3 py-2 text-primary-foreground hover:bg-primary/90">
  保存
</button>
```

切换主题时复用同一组工具类。SCSS 直接用 `color: hsl(var(--foreground))`，透明度用 `hsl(var(--primary) / 0.5)`。只有布局或交互等规则随模式变化时才额外写 `dark:`。运行时连续数值可通过行内 `style` 设置局部变量，离散变体使用完整工具类映射。

## 领域样式

1. 找出共享规则的使用者和职责。多个页面的表单校验归 `form.scss`，滚动区归 `scroll.scss`，卡片归 `card.scss`。仅订单详情页使用的布局放在 `order-detail.module.scss`。
2. 查找现有领域和类名。新增领域使用简短的 kebab-case 文件名，例如 `data-table.scss`。在 `classify/index.scss` 中注册一次，应用入口只加载聚合文件。
3. 新建 Sass 聚合入口可用下列写法。`@use` 放在其他样式规则之前。已有 `@import` 聚合入口按当前方式接入，检查构建器是否实际执行 Sass。

```scss
// src/style/classify/index.scss
@use './scroll';
@use './form';
@use './card';
```

4. 每个文件只管理本领域。可覆盖的共享外观放在 `@layer components`，显式使用领域前缀，按需用 `:where()` 降低优先级。`@layer base` 留给全站基础默认值。核对层顺序，普通的未分层规则会优先于分层规则。

```scss
// src/style/classify/form.scss
@layer components {
  :where(.form-field) {
    border: 1px solid hsl(var(--border));
    background: hsl(var(--background));
    color: hsl(var(--foreground));

    &:focus-visible {
      outline: 2px solid hsl(var(--primary));
      outline-offset: 2px;
    }

    &[aria-invalid='true'] {
      border-style: dashed;
    }

    &:disabled {
      cursor: not-allowed;
      opacity: 0.6;
    }
  }
}
```

5. 保持选择器扁平，嵌套优先用于状态和伪元素。避免裸 `.field`、`input {}`、页面路径和依赖 DOM 层级的选择器。主题值从 `palette.css` 取。检查焦点、无效、禁用等组合状态，错误同时提供文字提示。

```tsx
<input className="form-field w-full px-3 py-2" aria-invalid={invalid} />
```

页面私有选择器可与工具类共存，例如 `className={styles.timelineTrack}` 配合 `.timelineTrack::before` 绘制单页连接线。私有类通过模块导入访问，禁止从全局聚合入口加载。若多个业务模块开始共享同一交互规则，再评估提取到领域文件。

## 验收清单

### 静态检查与构建

- [ ] 查 `package.json` 的 scripts、锁文件、lint 配置和 CI。按实际包管理器执行已有命令。例如 npm 工程先用 `npm run` 列出脚本，再按改动运行 `npm run lint`、相关测试和 `npm run build`。仓库有更严格要求时按仓库执行。
- [ ] 有 Stylelint 时运行项目样式脚本，分别匹配全局 kebab-case/BEM 和模块 camelCase，SCSS 使用对应解析器。检查命名、选择器、嵌套和 `!important`。ESLint 只覆盖其配置匹配的文件。缺少样式检查时逐项人工核对，明确记录缺口。
- [ ] 从应用入口追踪导入，确认领域文件只加载一次，模块导出与 JSX 对齐，主题参数在默认主题有值，状态类和 Tailwind 类名可静态发现。检查 diff 中的裸色值、全局泄漏及相同属性冲突。
- [ ] 在生产构建或预览中确认所用工具类确实生成。检查浏览器计算样式，尤其是 `bg-primary/90`、焦点轮廓、主题变量和层叠顺序。构建成功仍需确认实际样式生效。

### 页面验收

| 场景 | 通过条件 |
|---|---|
| 主题切换 | 浅色、深色、已支持的品牌组合均切换正确，正文、边框和浮层无丢色，切回后恢复 |
| 尺寸与内容 | 窄屏、宽屏、关键断点两侧和长文本下无意外横向滚动、遮挡或裁切 |
| 交互与可访问性 | 键盘 Tab 焦点可见，悬停、按下、选中、错误、禁用与加载按实际支持状态验证，动画检查减少动态效果偏好 |
| 禁用与恢复 | 禁用时点击、Enter、空格均无法触发操作，涉及表单时检查提交入口。`aria-disabled` 按设计保留焦点，解除后可正常操作且只触发一次 |
| 状态同步 | 展开与收起时核对 `aria-expanded` 和内容可见性，切换按钮核对 `aria-pressed`，视觉效果与实际状态同步 |
| 影响范围 | 全局规则验证至少两个不同使用场景及一个未应用该类的对照元素，局部模块验证同名元素互不影响 |

记录命令及结果、页面路径、视口、主题、交互状态和发现的问题。UI 改动保留同条件截图，前后对比优先。无法截图时说明原因，提供计算样式或可复现步骤，并标明待验证场景。验收截图按项目要求存放。
