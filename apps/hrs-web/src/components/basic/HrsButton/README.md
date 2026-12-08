# HrsButton 按钮组件文档说明

## 1. 组件介绍

`HrsButton` 是基于 HeroUI `Button` 封装的项目通用按钮，用于查询、保存、新增、删除、弹窗确认及表格行内操作等场景。组件统一按钮外观、尺寸、焦点样式、加载态和禁用态，业务页面通过参数配置使用，无需重复编写按钮样式。

| 项目 | 说明 |
| --- | --- |
| 组件名称 | `HrsButton` |
| 创作人 | `Lensgcx (GaoCangxiong)`，以源码作者注释为准 |
| 创建时间 | 当前文件沿重命名追溯的最早 Git 记录为 **2026-08-08**，作为仓库可核实的创建时间依据 |
| 本文档编写日期 | 2026-11-30 |
| 技术基础 | React、TypeScript、HeroUI Button、Tailwind CSS |
| 实现文件 | `src/components/basic/HrsButton/HrsButton.tsx` |
| 导出入口 | `src/components/basic/HrsButton/index.ts` |
| 主要能力 | 18 种视觉变体、6 档尺寸、加载提示、禁用控制、发光效果及 DOM ref |
| 职责边界 | 呈现按钮并通知操作；不请求接口、不判断权限、不内置删除确认、不自动管理异步状态 |

本文路径以 `apps/hrs-web/` 为基准。组件实际默认值以函数参数为准：`variant="primary"`、`size="sm"`、`type="button"`。

```tsx
import { HrsButton, type HrsButtonVariant } from '@components/basic/HrsButton';
```

## 2. 输入参数

### 2.1 项目封装参数

| 参数 | 类型 | 必填 / 默认值 | 说明 |
| --- | --- | --- | --- |
| `children` | `React.ReactNode` | 可选 | 正常状态下的按钮内容，可包含文字和图标；加载时被加载图标及加载文案替换 |
| `variant` | `HrsButtonVariant` | `primary` | 视觉风格，见变体表 |
| `size` | `xxs \| xs \| sm \| md \| lg \| xl` | `sm` | 控制高度、水平内边距、字号和字重，见尺寸表 |
| `isLoading` | `boolean` | `false` | 显示旋转图标与加载文案，同时禁用按钮并设置 HeroUI pending 态 |
| `loadingText` | `string` | 公共翻译 `common.processing` | 加载文案，仅加载时显示；传空字符串时不显示加载文字 |
| `isDisabled` | `boolean` | 未设置 | 禁用按钮；实际禁用条件为 `isDisabled \|\| isLoading` |
| `glow` | `boolean` | `false` | 附加青色发光样式，效果依赖项目主题样式 |
| `className` | `string` | 空字符串 | 追加样式，经项目 `cn` 合并，可用于宽度、图标按钮间距等调整 |
| `type` | `button \| submit \| reset` | `button` | 普通操作、表单提交或表单重置；放入表单也不会默认提交 |
| `onClick` | `React.MouseEventHandler<HTMLButtonElement>` | 可选 | 用户操作的回调；内部桥接为 HeroUI `onPress`，事件参数限制见第 3 节 |
| `ref` | `React.Ref<HTMLButtonElement>` | 可选 | 通过 `forwardRef` 访问按钮 DOM，例如主动聚焦 |

禁用统一使用 `isDisabled`。类型继承的原生 `disabled` 不参与组件显式的 `isDisabled || isLoading` 合并，不作为本文示例的禁用入口。

### 2.2 常用原生属性

组件类型继承 `React.ButtonHTMLAttributes<HTMLButtonElement>`，未被封装层处理的属性向 HeroUI 按钮传递。下表列出常用属性，不代表组件提供完整的 HeroUI Button Props。

| 参数 | 类型 | 用途 |
| --- | --- | --- |
| `id` | `string` | DOM 标识 |
| `name` | `string` | 表单按钮名称 |
| `value` | `string \| number \| readonly string[]` | 原生表单按钮值，不是组件回传的业务数据 |
| `title` | `string` | 原生悬停提示 |
| `aria-label` | `string` | 无可见文字的图标按钮必须提供可理解的名称 |
| `aria-expanded` | `boolean` 或对应字符串 | 调用方声明折叠/展开状态 |
| `aria-controls` | `string` | 关联由按钮控制的区域 |
| `form` | `string` | 关联指定 ID 的表单 |
| `style` | `React.CSSProperties` | 必要时传行内样式；常规布局优先使用 `className` |
| `onFocus` / `onBlur` | React 焦点事件回调 | 监听焦点进入/离开；本组件不重写这两个回调 |

当前没有独立的 `icon`、`iconOnly`、`href`、`onConfirm`、`onSuccess` 等参数。图标作为 `children` 传入；异步请求与确认流程由页面处理。`onPress`、`isPending` 由内部处理，不作为对外使用入口。

### 2.3 视觉变体

| `variant` | 视觉含义 / 建议场景 |
| --- | --- |
| `primary` | 主色渐变，查询、保存、新增等主要操作 |
| `primary-soft` | 淡主色背景与边框，较轻的主要操作 |
| `secondary` | 透明背景、主色文字与边框，次要操作 |
| `outline` | 透明背景与前景文字；当前样式未显式添加边框，不应仅凭名称认为必有描边 |
| `ghost` | 无边框透明背景，轻量操作、表格图标操作 |
| `gradient` | 青色到紫色渐变，强调操作 |
| `danger` | 危险色实心背景，删除等破坏性操作 |
| `danger-soft` | 淡危险色背景与边框，轻量危险操作 |
| `success` | 成功色实心背景 |
| `success-soft` | 淡成功色背景与边框 |
| `warning` | 警告色实心背景 |
| `warning-soft` | 淡警告色背景与边框 |
| `settings-primary` | 设置面板主操作，使用项目设置按钮样式 |
| `settings-secondary` | 设置面板次操作，使用项目设置按钮样式 |
| `action-primary` | 首页 AI 操作风格，使用 `--home-action-ai-*` 主题变量 |
| `action-secondary` | 首页报告操作风格，使用 `--home-action-report-*` 主题变量 |
| `home-action-ai` | 与 `action-primary` 使用同一组外观样式 |
| `home-action-report` | 与 `action-secondary` 使用同一组外观样式 |

这些变体是外观约定，不代表业务行为。例如 `danger` 不会自动弹出删除确认，`success` 不会自动显示成功 Toast。

### 2.4 尺寸

以下为组件 Tailwind 尺寸定义，px 按项目默认根字号 16px 换算。所有档位均使用 `rounded-sm`，未指定固定宽度。

| `size` | 高度 | 左右内边距各 | 字号 | 字重 | 建议使用位置 |
| --- | --- | --- | --- | --- | --- |
| `xxs` | 24px（`h-6`） | 6px（`px-1.5`） | 12px（`text-xs`） | medium | 紧凑表格图标操作 |
| `xs` | 28px（`h-7`） | 8px（`px-2`） | 12px（`text-xs`） | medium | 小型工具栏 |
| `sm`（默认） | 32px（`h-8`） | 12px（`px-3`） | 12px（`text-xs`） | medium | 常规筛选器、表格操作 |
| `md` | 36px（`h-9`） | 16px（`px-4`） | 14px（`text-sm`） | medium | 表单或弹窗操作 |
| `lg` | 40px（`h-10`） | 20px（`px-5`） | 14px（`text-sm`） | semibold | 较醒目的操作入口 |
| `xl` | 48px（`h-12`） | 24px（`px-6`） | 14px（`text-sm`） | bold | 大尺寸行动按钮 |

字号和字重在实现中使用 Tailwind important 类。需要调整时注意普通 `text-*` / `font-*` 类不一定覆盖已有 important 类。

## 3. 输出参数、回调与可访问方法

按钮没有数据返回体，也不返回 `resultCode`、`resultMsg`、`resultData`。这些属于业务接口契约。

| 输出 / 方法 | 类型 | 触发时机 / 用途 | 使用边界 |
| --- | --- | --- | --- |
| `onClick` | 类型声明为 `(event: React.MouseEvent<HTMLButtonElement>) => void` | 用户通过底层 press 交互激活按钮时执行调用方逻辑 | 当前实现传入的是空对象的类型断言，并非真实 MouseEvent；请使用无参数业务回调，不读取 `target`、`currentTarget` 或调用事件方法 |
| `ref.current` | `HTMLButtonElement \| null` | 挂载后访问 DOM；卸载后为 null | 属于 DOM 引用，不是自定义按钮实例 |
| `ref.current?.focus()` | 原生 DOM 方法 | 将键盘焦点移至按钮 | 按钮需已挂载且可聚焦；不要用 ref 绕过加载或禁用控制 |
| 所继承的其他事件回调 | 对应原生属性类型 | 例如 `onFocus` / `onBlur` | 由底层 HeroUI 处理和传递，本组件不生成额外业务参数 |

组件自动设置 `data-variant` 供样式与调试识别；加载时设置 `aria-busy=true`，非加载时移除。它们是组件输出的 DOM 状态，不是业务事件。

异步函数执行后，按钮不会自动进入加载态，也不会消费其返回结果。调用方应维护 `isLoading`，处理成功、失败与 Toast，并在 `finally` 中恢复状态。

## 4. 使用示例

### 4.1 普通按钮、禁用和发光

```tsx
import { HrsButton } from '@components/basic/HrsButton';

export function OrganizationActions() {
  return (
    <div className="flex items-center gap-2">
      <HrsButton onClick={() => console.info('查询组织')}>查询</HrsButton>
      <HrsButton variant="secondary" isDisabled>暂无可导出数据</HrsButton>
      <HrsButton variant="gradient" size="md" glow>开始分析</HrsButton>
    </div>
  );
}
```

示例中的日志只代表业务回调位置，实际页面应替换为自己的查询方法。

### 4.2 图标按钮与表格行内操作

```tsx
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { HrsButton } from '@components/basic/HrsButton';

interface OrganizationRowActionsProps {
  organizationId: number;
  onCreateFn: () => void;
  onEditFn: (organizationId: number) => void;
  onDeleteFn: (organizationId: number) => void;
}

export function OrganizationRowActions({
  organizationId, onCreateFn, onEditFn, onDeleteFn,
}: OrganizationRowActionsProps) {
  return (
    <div className="flex items-center justify-center gap-1">
      <HrsButton size="xxs" variant="ghost" aria-label="新增下级组织"
        onClick={onCreateFn}>
        <Plus size={14} aria-hidden="true" />
      </HrsButton>
      <HrsButton size="xxs" variant="ghost" aria-label="编辑组织"
        onClick={() => onEditFn(organizationId)}>
        <Pencil size={14} aria-hidden="true" />
      </HrsButton>
      <HrsButton size="xxs" variant="ghost" className="text-danger"
        aria-label="删除组织" onClick={() => onDeleteFn(organizationId)}>
        <Trash2 size={14} aria-hidden="true" />
      </HrsButton>
    </div>
  );
}
```

业务 ID 通过闭包或明确的回调参数传递，不依赖点击事件对象。删除确认由 `onDeleteFn` 的调用方实现。

### 4.3 异步保存与加载态

```tsx
import { useState } from 'react';
import { HrsButton } from '@components/basic/HrsButton';

interface SaveOrganizationButtonProps {
  onSaveFn: () => Promise<void>;
  onSaveErrorFn: (organizationErrorData: unknown) => void;
}

export function SaveOrganizationButton({ onSaveFn, onSaveErrorFn }: SaveOrganizationButtonProps) {
  const [isOrganizationSavingState, setOrganizationSavingFn] = useState(false);

  async function saveOrganizationFn() {
    setOrganizationSavingFn(true);
    try {
      await onSaveFn();
    } catch (organizationErrorData) {
      onSaveErrorFn(organizationErrorData);
    } finally {
      setOrganizationSavingFn(false);
    }
  }

  return (
    <HrsButton isLoading={isOrganizationSavingState} loadingText="正在保存组织"
      onClick={() => { void saveOrganizationFn(); }}>
      保存组织
    </HrsButton>
  );
}
```

加载过程中正常内容被替换，按钮宽度可能随加载文案变化；必要时用 `className="min-w-28"` 设置最小宽度。接口仍需按业务要求处理重复请求，按钮加载态不替代后端约束。

### 4.4 表单提交与重置

```tsx
import type { FormEvent } from 'react';
import { HrsButton } from '@components/basic/HrsButton';

interface OrganizationFormActionsProps {
  onSubmitOrganizationFn: () => void;
}

export function OrganizationFormActions({ onSubmitOrganizationFn }: OrganizationFormActionsProps) {
  function submitOrganizationFormFn(organizationEventData: FormEvent<HTMLFormElement>) {
    organizationEventData.preventDefault();
    onSubmitOrganizationFn();
  }

  return (
    <form onSubmit={submitOrganizationFormFn} className="flex items-center gap-2">
      <HrsButton type="submit">提交组织</HrsButton>
      <HrsButton type="reset" variant="secondary">重置表单</HrsButton>
    </form>
  );
}
```

需要阻止表单默认提交时，在表单的真实 `onSubmit` 事件中调用 `preventDefault()`，不要在当前按钮的 `onClick` 参数上调用。原生 reset 不会自动清空 React 受控值，受控表单应在自己的 `onReset` 中同步状态。

### 4.5 通过 ref 聚焦按钮

```tsx
import { useRef } from 'react';
import { HrsButton } from '@components/basic/HrsButton';

export function OrganizationFocusExample() {
  const organizationSaveButtonRefData = useRef<HTMLButtonElement>(null);

  return (
    <div className="flex items-center gap-2">
      <HrsButton variant="secondary"
        onClick={() => organizationSaveButtonRefData.current?.focus()}>
        聚焦保存按钮
      </HrsButton>
      <HrsButton ref={organizationSaveButtonRefData}>保存组织</HrsButton>
    </div>
  );
}
```

## 5. 文件与类型入口

| 文件 / 类型 | 作用 |
| --- | --- |
| `HrsButton.tsx` | 组件实现、视觉变体类型、样式配置与 press 事件桥接 |
| `index.ts` | 导出组件及公开的 `HrsButtonVariant` 类型 |
| `README.md` | 当前使用说明 |
| `HrsButtonVariant` | 可直接导入的视觉变体联合类型 |
| `React.ComponentProps<typeof HrsButton>` | 需要复用完整组件参数时使用；实现中的 `ButtonProps` 接口未单独导出 |

项目现有 Demo 路由为 `/docs/component/button`，页面文件为 `src/pages/DocsPage/Components/Docs_button.tsx`。本说明以当前实现为准：源码头部或旧 Demo 中出现的“13 种变体、5 档尺寸、默认 md”等描述不代表当前参数默认值。
