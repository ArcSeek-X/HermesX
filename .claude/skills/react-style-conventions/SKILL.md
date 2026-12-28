---
name: react-style-conventions
description: React 项目样式选型、编写、评审与验收。用于新增或修改 JSX className、Tailwind 工具类、全局领域 SCSS、CSS Modules、主题色与 palette.css、tailwind.config 配置、类名与目录结构、第三方组件样式覆盖、样式 lint 和视觉回归。新项目优先推荐 Tailwind CSS，兼容既有 CSS、BEM 与 CSS-in-JS 项目。
---

# React 样式规范

## 一、选型优先级

**新项目推荐 Tailwind CSS。项目同时使用三种方案时，按 Tailwind → 全局领域 SCSS → CSS Modules 的顺序判断。** 先看目标模块的约定、已有组件、主题变量和构建入口。已有单一方案的项目沿用其约定。

| 优先级 | 适用范围 | 写在哪里 | 示例 |
|---|---|---|---|
| 1. Tailwind | 常规布局、尺寸、间距、排版、颜色、响应式与交互状态 | JSX 的 `className` | `flex min-w-0 items-center gap-2 text-foreground` |
| 2. 领域 SCSS | 跨页面、跨组件共享，具有统一语义和状态规则 | `src/style/classify/<领域>.scss` | 表单焦点、滚动条、卡片表面 |
| 3. CSS Modules | 只服务当前组件或页面，工具类难以清晰表达的私有样式 | 与组件或页面同目录的 `*.module.scss` 或 `*.module.css` | 单页时间轴连线、组件专属动画 |

只在一页使用的复杂样式直接选第 3 项。重复结构先看能否复用 React 组件，重复次数只提示检查。SCSS 是语法，CSS Modules 管作用域，`.module.scss` 归第 3 项。同一状态下同一属性只交给一处控制，明确设计的工具类覆盖除外。

## 二、目录和入口

涉及样式落点、主题、领域文件或验收时，先读 [项目样式指南](references/style-guide.md)。`src/style/index.css` 是 Tailwind 入口，负责引入 `palette.css` 并加载根配置。全局基线 `global.scss` 和领域聚合入口 `classify/index.scss` 按构建链引入。应用入口加载一次，私有模块由所属组件导入。已有等价目录时沿用现有路径。

## 三、主题与 Tailwind 配置

从 `package.json`、锁文件、构建插件和入口 CSS 确认版本。默认采用 Tailwind v4。`src/style/palette.css` 定义主题值，`src/style/index.css` 通过 `@config "../../tailwind.config.js"` 显式加载应用根配置，由 `theme.extend` 映射工具类。先复用语义变量，再补缺失项，按[主题示例](references/style-guide.md#主题参数)验证浅色、深色和品牌主题。

**新建或补齐 Tailwind 主题时，默认覆盖七项** `colors`、`borderColor`、`backgroundColor`、`boxShadow`、`borderRadius`、`fontSize`、`animation`。根配置统一放在 `theme.extend`，自定义动画配套 `keyframes`。v4 纯 CSS 项目按[七项默认配置](references/style-guide.md#七项默认配置)提供等价工具类。已有值优先复用，保留项目预设和默认工具类。

## 四、命名与作用域

| 对象 | 规则 | 示例 |
|---|---|---|
| Tailwind | 保留原生工具类，条件分支写完整静态字符串，多组类名推荐用 `cn()` 与 `tailwind-merge`，优先复用已有实现 | `selected ? 'bg-primary' : 'bg-background'` |
| 全局自定义类 | kebab-case，领域或组件名开头，描述职责，避免 `.blue`、`.box1`、`.left` | `.form-field`、`.scroll-area`、`.user-card` |
| BEM 项目 | `block__element--modifier`，元素层级只写一次 | `.user-card__avatar--compact` |
| 局部模块 | 文件名默认推荐 kebab-case，可沿用目录约定。需要根类时推荐 `.root`，也可只写部位类。局部类用 camelCase，JSX 与实际导出同名 | `user-card.module.scss`、`SidebarNav.module.scss`、`homeWorkspace.module.scss`、`styles.navThumb` |
| 状态 | 优先原生属性和伪类，再按控件语义使用 ARIA，纯视觉状态可用 `data-*`。限定宿主的全局状态用 `is-*`、`has-*`，模块用 `isDragging`、`hasError`，详见[交互语义](references/rules.md) | `.form-field[aria-invalid="true"]`、`.form-field.has-error` |
| 参数 | 自定义变量用 `--语义角色[-部位或变体]`，框架映射遵守对应命名空间 | `--primary`、`--primary-foreground`、`--radius-card`、`--color-primary` |

自定义类命名要求仅约束自行定义的选择器。行为和测试使用独立数据属性。常规样式优先用类。页面中唯一的关键结构节点（如 `#app`、`#root`、`#header`、`#footer`、`#nav`、`#menu`）可用类或 ID 设置自身样式，ID 完全可选。可重复的组件和内部部位使用类。避免无作用域的标签选择器和通配符。仅当第三方公开接口和常规层叠均无法满足需求时，才允许局部 `!important`，在声明旁写明原因。

## 五、领域 SCSS

先查 `classify/` 是否已有对应领域。共享表单写到 `form.scss`，共享滚动条写到 `scroll.scss`。新增领域按[领域样式示例](references/style-guide.md#领域样式)接入聚合入口，使用显式类名限定作用域，保留工具类覆盖能力。页面私有规则就近放置。

## 六、校验与验收

按[验收清单](references/style-guide.md#验收清单)检查文件归属、类名、主题映射、构建产物和真实页面。交付时说明已执行的命令、验证场景、截图或替代证据，以及未覆盖项。

## 按需参考

- [命名规则与反例](references/rules.md)
- [Tailwind 版本、变体、响应式与第三方组件覆盖](references/tailwind.md)
- [CSS Modules、BEM、SCSS 嵌套与 CSS-in-JS](references/css-modules-bem.md)
- [可选的 Stylelint、ESLint 和 Prettier 配置示例](references/tooling.md)（先核对项目版本和脚本）
