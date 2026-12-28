# Tailwind 落地细则

## 目录

1. 默认策略：少命名
2. 类序约定
3. 何时提炼语义类
4. Tailwind v4 配置与样式分层
5. 变体管理：cva + tailwind-merge
6. 状态、响应式、暗色前缀
7. 第三方组件样式覆盖
8. 禁止事项

---

本文默认使用 Tailwind v4，若依赖和锁文件确认项目仍使用 v3，沿用该项目已有的构建入口与配置。

## 1. 默认策略：少命名

Tailwind 项目里**最好的命名是不命名**。优先级：

1. 直接写工具类（一次性样式）
2. 抽成 React 子组件（结构重复）
3. `cva` 定义变体（同组件多外观）
4. 最后才是 `@layer components` 语义类（跨组件、非 React 场景复用）

**不要**给每个 div 都起一个语义类再用 `@apply` 组装 —— 那等于把 Tailwind 用成传统 CSS，丢掉 JIT 和一致性。

---

## 2. 类序约定

统一顺序，交给 `prettier-plugin-tailwindcss` 自动排序，人工评审不再讨论顺序：

```
布局(position/display/flex/grid) → 尺寸(w/h) → 间距(m/p/space/gap)
→ 排版(font/text/leading/tracking) → 视觉(bg/border/rounded/shadow/opacity)
→ 交互(transition/cursor) → 状态(hover/focus/active/disabled)
→ 响应式(sm:/md:/lg:) → 暗色(dark:)
```

类名排序只影响源码可读性。覆盖关系按第 4 节的层叠层和实际生成的 CSS 判断。

---

## 3. 何时提炼语义类

常规样式优先 Tailwind。结构重复优先复用组件；跨页面共享同一领域的外观和状态时，再提炼到 `src/style/classify/<领域>.scss`。页面或组件私有的复杂选择器放在相邻的 CSS Module。重复次数只用于提示检查。

下面的 `@apply` 示例适用于经过 Tailwind 处理且已定义对应工具类的 CSS。独立编译的 SCSS 使用原生声明与主题变量，见[领域样式](style-guide.md#领域样式)。

提炼后写法：

```css
@layer components {
  .btn-primary {
    @apply inline-flex items-center rounded-lg bg-brand-600 px-4 text-white;

    @variant hover {
      @apply bg-brand-700;
    }
  }
}
```

命名仍走 kebab-case + 语义（`组件-部位`、`组件--变体`），禁止 `.primary`、`.red`、`.mt10` 这类无块前缀的名字。

---

## 4. Tailwind v4 配置与样式分层

### 加载根配置

按[目录与加载顺序](style-guide.md#目录与加载顺序)使用 `src/style/index.css` 作为统一入口。加载 Tailwind 和 `palette.css` 后，通过 `@config "../../tailwind.config.js"` 引入应用根配置。下方 CSS 示例写在 `@config` 之后。

根配置的 `theme.extend` 覆盖[七项默认配置](style-guide.md#七项默认配置)：`colors`、`borderColor`、`backgroundColor`、`boxShadow`、`borderRadius`、`fontSize`、`animation`。自定义动画配套 `keyframes`。纯 CSS 项目可省去 `@config`，按[主题参数](style-guide.md#主题参数)提供等价映射。每个设计值选一处维护，避免同名映射互相覆盖。

### 选择样式层

| 需求 | 写法 | 示例 |
|---|---|---|
| 将设计值映射到工具类 | 顶层 `@theme`，引用可切换主题的 CSS 变量时用 `@theme inline` | `--color-primary` 生成 `bg-primary` 等颜色工具类 |
| 跨组件共享的默认外观 | `@layer components`，允许调用方用工具类覆盖 | `.card-header` 默认右对齐，调用方可用 `justify-start` 覆盖 |
| 可与断点、状态组合的单一能力 | 顶层 `@utility` | `md:render-deferred` 从中等屏幕起启用延迟渲染 |

以下示例放在由 Tailwind 处理的入口 CSS 中。品牌色供第 3 节的按钮使用，已有同名配置时复用项目值。

```css
@theme {
  --color-brand-600: oklch(0.55 0.18 250);
  --color-brand-700: oklch(0.47 0.17 250);
}

@layer components {
  .card-header {
    display: flex;
    justify-content: flex-end;
  }
}

@utility render-deferred {
  content-visibility: auto;
}
```

在 JSX 中用 `className="card-header justify-start"` 验证组件默认值可被覆盖，用 `className="md:render-deferred"` 验证断点变体。v4 默认层顺序为 `theme → base → components → utilities`。普通未分层声明优先于分层声明，覆盖异常时检查浏览器计算样式。

---

## 5. 变体管理：cva + tailwind-merge

```ts
const alertVariants = cva('flex gap-3 rounded-lg p-4 text-sm', {
  variants: {
    tone: {
      info: 'bg-info-50 text-info-700',
      success: 'bg-success-50 text-success-700',
      danger: 'bg-danger-50 text-danger-700',
    },
    bordered: { true: 'border border-current/20', false: '' },
  },
  compoundVariants: [
    { tone: 'danger', bordered: true, class: 'border-danger-300' },
  ],
  defaultVariants: { tone: 'info', bordered: false },
})
```

规则：
- variants key 用 camelCase（`tone`、`size`、`isBordered` 风格统一选一种，**推荐布尔用 `bordered` 而非 `isBordered`**，避免与 CSS 状态类前缀混淆）
- 枚举值用小写单词（`primary`、`ghost`、`danger`），不用 `type1`、`red`
- 外部传入的 `className` 必须最后合并：`cn(alertVariants({ tone }), className)`

推荐统一使用 `cn()`，内部由 `clsx` 组合条件类，再由 `tailwind-merge` 合并可识别的冲突工具类。优先复用项目已有实现。新建工具时按项目 Tailwind 版本选择兼容的 `tailwind-merge`。

```ts
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
```

固定类名直接写 `className`。条件组合和调用方覆盖统一用 `cn()`，如 `cn('px-2 text-sm', busy && 'opacity-60', className)`。传入 `px-4` 时保留 `px-4`，`hover:px-2` 等其他状态独立处理。`tailwind-merge` 只处理已识别的工具类冲突，自定义类、模块类和内联样式仍由浏览器层叠决定。

---

## 6. 状态、响应式、暗色前缀

| 场景 | 用法 | 备注 |
|---|---|---|
| 悬停/焦点 | `hover:` `focus-visible:` | 用 `focus-visible` 而非 `focus`，避免鼠标点击出焦点环 |
| 原生禁用 | `disabled:opacity-50` | 按钮设置 `disabled={busy}`，由浏览器处理禁用行为 |
| 保留焦点的禁用操作 | `aria-disabled:opacity-50` | `aria-disabled` 只声明语义，需同时拦截鼠标、键盘及默认激活行为 |
| 展开与切换 | `aria-expanded:`、`aria-pressed:` | 绑定控件实际状态，保持内容可见性和交互一致 |
| 视觉状态 | `data-[state=open]:`、`data-[loading=true]:` | 布尔值显式比较，`data-loading="false"` 也会匹配属性存在选择器 |
| 子元素联动 | `group` / `group-hover:` `group-data-[state=open]:` | 父级加 `group`，子级加 `group-*` |
| 兄弟联动 | `peer` / `peer-checked:` | 表单场景 |
| 响应式 | `sm: md: lg:` 移动优先 | 只在断点处覆盖，不要重复写全量 |
| 暗色 | `dark:` | 用 CSS 变量切换，不写双份颜色 |
| 任意值 | `w-[137px]` | 仅兜底，出现 ≥3 次说明设计 token 缺项，应补 `@theme` |

---

## 7. 第三方组件样式覆盖

1. **确认可用接口**。先查项目已有封装、当前依赖版本的类型声明和文档。确认组件是否接收 `className`、它作用于哪个节点，以及能否单独设置内部区域的样式。
2. **按影响范围选择入口**。单个实例优先用公开属性或局部 CSS 变量。同类组件共享外观时复用项目封装。全站调整优先使用项目已有的主题配置。
3. **检查实际渲染位置**。浮层可能通过 Portal 挂载到其他容器。确认目标节点能匹配局部选择器并继承主题变量，必要时使用组件公开的浮层样式接口。
4. **覆盖失效时检查计算样式**。依次核对类名是否透传、状态是否匹配、层叠层、选择器优先级、源码顺序和内联声明。调整 JSX 中类名的排列无法改变样式表的声明顺序。
5. **限制兜底覆盖的范围**。优先使用公开且稳定的选择器，避开生成类名和内部 DOM 层级。仅当公开接口和常规层叠均无法满足需求时才允许 `!important`，在声明旁注明原因，并验证其他实例和交互状态。

---

## 8. 禁止事项

- 动态拼接类名：`bg-${color}-500`、`` `text-${size}` `` → JIT 静态扫描不到，用完整映射表
- `@apply` 写全站布局（等于回到手写 CSS，丧失原子化收益）
- 在 JSX 里写 `<style>` 标签或内联 `<style jsx>`
- 用 `space-x-*` 处理 RTL 布局（用 `gap`）
- 用 `!` 修饰符（如 `mt-0!`）掩盖层叠冲突
- 同一元素上同时出现 `w-full w-1/2` 这类互斥类（靠 `tailwind-merge` 兜底，但源码应清理）
