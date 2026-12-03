# HrsCheckbox 复选框组件文档说明

## 1. 组件介绍

`HrsCheckbox` 基于 HeroUI v3 Checkbox 封装，用于布尔开关、勾选确认和多项条件选择。组件根据 `multiple` 与 `options` 渲染单个勾选框或多选组，统一方形控件、主色勾选态、尺寸及说明文案。

| 项目 | 说明 |
| --- | --- |
| 组件名称 | `HrsCheckbox` |
| 创作人 | `Lensgcx (GaoCangxiong)`，以源码作者注释为准 |
| 创建时间 | 2026-09-08，当前文件沿重命名追溯的最早 Git 创建记录 |
| 文档编写日期 | 2026-12-01 |
| 实现文件 / 导出入口 | `HrsCheckbox.tsx` / `index.ts` |
| 底层结构 | HeroUI Checkbox → Content → Control → Indicator |
| 主要能力 | 单框布尔状态、多选数组、受控/非受控、数量限制、四档尺寸、横竖排列、选项级状态及样式定制 |
| 职责边界 | 管理选择与事件，不请求接口、不持久化、不生成 filterList，不提供树形父子联动 |

## 2. 模式与取值规则

| 模式 | 进入条件 | 受控值 | 非受控初始值 | onChange 输出 |
| --- | --- | --- | --- | --- |
| 单个勾选框 | 未传 options、options 为空，或 multiple=false | `isSelected: boolean` | `defaultSelected: boolean` | `boolean` |
| 多选组 | multiple=true（默认）且 options 非空 | `value: string[]` | `defaultValue: string[]`，未传时取选项 defaultSelected=true 的值 | `string[]`，按 options 顺序输出 |

单个勾选框不是 Radio：`multiple=false` 不会把 options 渲染成单选列表，而是只渲染一个 Checkbox。`options=[]` 同样会回到单框模式；需要“空分组”时由调用方决定是否渲染组件。

单框的 `value: string` 只是原生表单提交值，不代表选中状态；不要用 `value=true` 控制勾选。

## 3. 输入参数

### 3.1 状态与内容

| 参数 | 类型 | 默认值 / 作用 |
| --- | --- | --- |
| `options` | `HrsCheckboxOptionDef[]` | 可选；非空并开启 multiple 时渲染多选组 |
| `multiple` | `boolean` | `true`，与 options 一起决定模式 |
| `value` | `string[] \| string` | 多选组的受控数组；单框的原生表单字符串值 |
| `defaultValue` | `string[]` | 多选组非受控初始值，优先于选项 defaultSelected，包括空数组 |
| `onChange` | `(value: string[] \| boolean) => void` | 可选；回参随单框/多选组模式变化 |
| `isSelected` | `boolean` | 单框受控选中态；多选组选中态由 value/内部集合决定 |
| `defaultSelected` | `boolean` | 单框非受控初始选中态 |
| `label` | `ReactNode` | 单框显示文案；多选组使用每项 option.label |
| `children` | `ReactNode` | 单框自定义内容，优先于 label |
| `description` | `ReactNode` | 单框辅助说明；多选组请在选项中配置 |
| `errorMessage` | `ReactNode` | 错误内容，仅在校验失败时显示：单框渲染在 Checkbox 内，多选组在 `isInvalid` 时渲染在组容器下方且优先于 option.errorMessage |
| `indicator` | `ReactNode` | 自定义指示器，覆盖默认勾选/半选内容；选项级值优先 |
| `size` | `xs \| sm \| md \| lg` | `md`，缩放控件、图标及文案 |
| `orientation` | `horizontal \| vertical` | `horizontal`；只影响多选组排列 |
| `min` / `max` | `number` | 多选组数量下限/上限；未设置则不限制 |
| `isDisabled` | `boolean` | 组件级禁用，单框直接透传；多选组受选项级优先级影响 |
| `isReadOnly` | `boolean` | 只读，允许显示当前选择但不改值 |
| `isIndeterminate` | `boolean` | 半选视觉状态；不会自动计算父子关系或选中集合 |
| `isRequired` / `isInvalid` | `boolean` | 底层必填 / 无效状态；不是多选组“至少选一项”的整体校验器 |
| `name` | `string` | 原生表单字段名；组内默认共用，各选项可以覆盖 |
| `aria-label` / `aria-labelledby` | `string` | 无可见名称时使用；组件级属性在多选组中会传给每个选项 |

其他 HeroUI Checkbox 根属性，如 `id`、`autoFocus`、`validate`、焦点事件等透传。需要分组名称时推荐外部使用 fieldset/legend，选项自身通过 label 命名，避免给每个选项覆盖成同一个 aria-label。

### 3.2 多选组 options

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `value` | `string`，必填 | 唯一选项值；输出仍为字符串，不转换数字、不拼接逗号 |
| `label` | `ReactNode`，必填 | 选项文案 |
| `defaultSelected` | `boolean` | 未传 value/defaultValue 时的初始选择依据 |
| `disabled` / `isDisabled` | `boolean` | 禁用别名 / HeroUI 原生属性 |
| `readOnly` / `isReadOnly` | `boolean` | 只读别名 / 原生属性 |
| `indeterminate` / `isIndeterminate` | `boolean` | 半选别名 / 原生属性 |
| `required` / `isRequired` | `boolean` | 必填别名 / 原生属性 |
| `invalid` / `isInvalid` | `boolean` | 无效别名 / 原生属性 |
| `description` / `errorMessage` | `ReactNode` | 选项说明 / 错误内容；错误优先 |
| `indicator` | `ReactNode` | 选项专用指示器，优先于组件级 indicator |
| `className` | `string` | 选项根样式，合并在组件级 className 之后 |
| `onChange` | `(isOptionSelectedState: boolean) => void` | 选项变化的附加通知，不是整个数组 |
| 其他根属性 | 对应 HeroUI Checkbox 属性 | 可按选项覆盖 name、id、校验及焦点属性等 |

状态字段使用 `选项 isXxx ?? 选项别名 ?? 组件级 isXxx`。显式 false 同样有效，例如某个选项的 isDisabled=false 可以覆盖组件级禁用；min/max 导致的锁定仍会生效。业务需要整体不可操作时，应避免选项级反向覆盖。

不要在 option 上另传 isSelected；组内选中态由组件统一维护。

### 3.3 样式参数与尺寸

| 参数 | 生效位置 |
| --- | --- |
| `className` | 单框根节点；组模式下是每个 Checkbox 根节点 |
| `containerClassName` | 仅多选组的外层 div |
| `contentClassName` | 勾选框与文案的 Content 区域 |
| `controlClassName` | 方形勾选控件 Control |
| `indicatorClassName` | 勾选/半选图标容器 |
| `labelClassName` | 组件生成的文案 span；自定义 children 内容自行控制样式 |

| `size` | 方框边长 | 指示器边长 | 文案字号类 |
| --- | --- | --- | --- |
| `xs` | 12px（size-3） | 8px（size-2） | `text-[11px]` |
| `sm` | 14px（size-3.5） | 10px（size-2.5） | `text-xs` |
| `md`（默认） | 16px（size-4） | 12px（size-3） | `text-sm` |
| `lg` | 20px（size-5） | 14px（size-3.5） | `text-base` |

像素值按默认 spacing 换算，字号以项目主题实际配置为准。控件使用小圆角，选中底色使用 primary；默认勾选/半选图标使用白色。横排允许换行，纵排为 flex-col。

## 4. 输出参数与事件

| 输出 / 事件 | 类型 | 触发行为 |
| --- | --- | --- |
| 单框 `onChange` | 实际回参 `boolean` | 勾选或取消时回传当前选中态 |
| 多选组 `onChange` | 实际回参 `string[]` | 变更后回传完整集合，按 options 配置顺序排列 |
| 选项级 `onChange` | `boolean` | 同一选项变化后附加通知，可用于局部副作用 |
| 其他原生事件 | HeroUI 对应事件类型 | 焦点等事件按透传属性使用 |

公共类型中的 onChange 为 `(value: string[] | boolean) => void`，调用方应按模式做类型收窄。初始渲染不主动回传默认值；受控模式必须由页面更新 value/isSelected 才能完成回显。组件没有自定义实例方法、独立 reset 回调或接口响应包裹。

### 数量限制的边界

- 达到 max 后，未选项锁定；达到 min 后，已选项锁定，不能取消。
- min 不会自动勾选初始空集合，max 不会自动裁剪调用方传入的超量值。
- isRequired 在组内作用于单个 Checkbox；“至少选一项”等分组校验由页面处理，不能简单以组件级 isRequired 替代。
- options 或受控值变化时不自动清理失效值；调用方应保持 options.value 唯一，并同步维护合法集合。

## 5. 使用示例

### 5.1 单框受控布尔值

```tsx
import { useState } from 'react';
import { HrsCheckbox } from '@components/basic/HrsCheckbox';

export function ArchivedReportFilter() {
  const [isArchivedIncludedState, setArchivedIncludedFn] = useState(false);

  return (
    <HrsCheckbox label="包含已归档报告" isSelected={isArchivedIncludedState}
      onChange={reportNextValueData => {
        if (typeof reportNextValueData === 'boolean') setArchivedIncludedFn(reportNextValueData);
      }} />
  );
}
```

### 5.2 多选组受控数组与数量限制

```tsx
import { useState } from 'react';
import { HrsCheckbox, type HrsCheckboxOptionDef } from '@components/basic/HrsCheckbox';

const analysisOptionsData: HrsCheckboxOptionDef[] = [
  { value: 'technical', label: '技术面' },
  { value: 'fundamental', label: '基本面' },
  { value: 'news', label: '消息面' },
];

export function AnalysisDimensionFields() {
  const [analysisDimensionsData, setAnalysisDimensionsFn] = useState<string[]>(['technical']);

  return (
    <fieldset>
      <legend className="mb-2 text-xs">分析维度（选择 1–2 项）</legend>
      <HrsCheckbox name="analysisDimensions" size="sm" min={1} max={2}
        value={analysisDimensionsData} options={analysisOptionsData}
        onChange={analysisNextValuesData => {
          if (Array.isArray(analysisNextValuesData)) setAnalysisDimensionsFn(analysisNextValuesData);
        }} />
    </fieldset>
  );
}
```

### 5.3 非受控初始值、纵向排列与选项说明

```tsx
import { HrsCheckbox } from '@components/basic/HrsCheckbox';

export function ReportNotificationChannels() {
  return (
    <HrsCheckbox orientation="vertical" defaultValue={['email']}
      options={[
        { value: 'email', label: '邮件通知', description: '使用账户绑定的邮箱' },
        { value: 'web', label: '站内通知', defaultSelected: true },
        { value: 'sms', label: '短信通知', disabled: true },
      ]} />
  );
}
```

这里 defaultValue 优先，初始只选择 email；若希望同时选择 web，应将其加入 defaultValue，而不是依赖 option.defaultSelected 合并。

### 5.4 半选、错误状态和无文字控件

```tsx
import { HrsCheckbox } from '@components/basic/HrsCheckbox';

export function CheckboxStatusExamples() {
  return (
    <div className="flex flex-col gap-3">
      <HrsCheckbox label="部分报告已选择" isIndeterminate isReadOnly />
      <HrsCheckbox label="确认报告内容" isInvalid errorMessage="请先确认报告内容" />
      <HrsCheckbox aria-label="选择当前报告" size="sm" />
    </div>
  );
}
```

半选只表达视觉状态，不负责全选或子项联动；自定义 indicator 也不改变实际选中值。

## 6. 文件、类型与 Demo

| 文件 / 公开类型 | 作用 |
| --- | --- |
| `HrsCheckbox.tsx` | 双模式状态管理、选项渲染、数量限制和事件通知 |
| `styleConfig.ts` | 基础样式、控件/图标/文案尺寸及排列方向 |
| `index.ts` | 导出组件与公开类型 |
| `HrsCheckboxProps` | 组件完整参数 |
| `HrsCheckboxOptionDef` | 多选组选项数据 |
| `HrsCheckboxSize` / `HrsCheckboxOrientation` | 尺寸与排列方向联合类型 |

Demo：[复选框](http://localhost:1022/docs/component/checkbox)。页面文件为 `apps/hrs-web/src/pages/DocsPage/Components/Docs_checkbox.tsx`，展示受控/非受控组、单框、尺寸、状态、排列和数量限制。
