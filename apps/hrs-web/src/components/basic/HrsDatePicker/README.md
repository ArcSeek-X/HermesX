# HrsDatePicker 日期选择器组件文档说明

## 1. 组件介绍

`HrsDatePicker` 基于 HeroUI DatePicker 封装，用于选择单个日期或日期时间，例如交易日期、报告日期和任务执行时间。组件组合分段输入、日历弹层、年份选择及可选 TimeField，统一尺寸、主题色、焦点和清除交互；`format` 控制输入框显示文本，`valueFormat` 控制对外绑定类型，两者相互独立。

| 项目 | 说明 |
| --- | --- |
| 组件名称 | `HrsDatePicker` |
| 创作人 | `Lensgcx (GaoCangxiong)`，以源码作者注释为准 |
| 创建时间 | 2026-11-30，当前文件最早 Git 创建记录 |
| 文档更新日期 | 2026-12-01 |
| 实现文件 | `HrsDatePicker.tsx` |
| 导出入口 | `index.ts`，也可通过 `@components` 引入 |
| 底层组件 | HeroUI DatePicker、DateField、Calendar、TimeField、Label、Description |
| 主要能力 | 受控/非受控、四档尺寸、清除、标签说明、年份选择、日期时间编辑、显示/绑定格式分离及项目语言适配 |
| 职责边界 | 处理输入与选择，不请求接口、不持久化；字符串/时间戳转换在组件边界完成 |

## 2. 输入参数

### 2.1 封装参数与常用根属性

| 参数 | 类型 | 默认值 / 必填 | 作用 |
| --- | --- | --- | --- |
| `value` | `string \| number \| null` | 可选 | 受控值；类型须与 `valueFormat` 匹配，传入后由调用方回写变化 |
| `defaultValue` | `string \| number \| null` | 可选 | 非受控初始值，仅在挂载时读取；类型须与 `valueFormat` 匹配 |
| `onChange` | `(dateValueData: string \| number \| null) => void` | 可选 | 值变化通知；清除回传 null，非受控切换绑定格式时重新回传当前值 |
| `format` | `string` | 可选 | 输入显示格式（如 `yyyy年M月d日`）；未指定时保留 HeroUI 按语言排版的年月日分段输入 |
| `valueFormat` | `string` | `'yyyy-MM-dd'` | 对外绑定格式；`timestamp` 输出毫秒数，其余格式输出格式化字符串 |
| `name` | `string` | 可选 | 原生表单字段名；由组件自渲染隐藏 input 按 `valueFormat` 提交，覆盖 HeroUI 默认提交 |
| `size` | `xs \| sm \| md \| lg` | `sm` | 高度、圆角和输入字号 |
| `width` | `string` | `w-50` | 最外层 Tailwind 宽度类，例如 `w-full`、`w-72` |
| `className` | 根属性对应类型，常规传字符串 | 可选 | 合并到最外层布局容器 |
| `label` | `ReactNode` | 可选 | 输入框上方标题；字符串同时作为格式化输入的无障碍名称 |
| `description` | `ReactNode` | 可选 | 输入框下方说明 |
| `clearable` | `boolean` | `true` | 有值且非禁用/只读时提供清除入口 |
| `clearLabel` | `string` | `清除日期` | 清除按钮的无障碍名称 |
| `calendarLabel` | `string` | `选择日期` | 弹层日历的无障碍名称 |
| `timeLabel` | `string` | `时间` | 弹层时间字段标题及无障碍名称 |
| `granularity` | `day \| hour \| minute \| second` | 由 `format` 推导，未提供时为 `day` | 显式指定 hour/minute/second 时在弹层展示 TimeField |
| `hourCycle` | `12 \| 24` | `24` | 小时制 |
| `hideTimeZone` | `boolean` | `false` | 隐藏时区显示，不删除值本身的时区 |
| `shouldForceLeadingZeros` | `boolean` | `false` | 日期和时间段强制补零 |
| `isDisabled` | `boolean` | 底层默认 false | 禁用交互并隐藏清除入口 |
| `isReadOnly` | `boolean` | 底层默认 false | 只读并隐藏清除入口 |
| `minValue` / `maxValue` | `DateValue` | 可选 | 透传至 DatePicker 根组件的日期约束；日历边界见第 5 节 |
| `isDateUnavailable` | `(dateValueData: DateValue) => boolean` | 可选 | 由底层判断不可用日期，例如休市日 |
| `placeholderValue` | `DateValue` | 可选 | 空值时的输入占位基准日期，不是选中值或文本 placeholder |
| `isOpen` / `defaultOpen` | `boolean` | 可选 | 弹层受控状态 / 初始状态 |
| `isRequired` / `isInvalid` | `boolean` | 可选 | 底层必填 / 无效状态 |
| `aria-label` / `aria-labelledby` | `string` | 无可见标题时建议显式提供 | 字段的无障碍名称 |

其余 HeroUI DatePicker 根参数经 `...props` 透传；`children` 由封装内部组装，不对外开放。不提供独立的字符串 `placeholder` 或自定义日历渲染插槽；传 `format` 时输入框的 `placeholder` 为该格式串。

### 2.2 尺寸与显示

| `size` | 高度 | 输入字号类（最新共享配置） | 圆角 |
| --- | --- | --- | --- |
| `xs` | 28px（h-7） | `!text-xs` | `rounded-sm` |
| `sm`（默认） | 32px（h-8） | `!text-xs` | `rounded-sm` |
| `md` | 36px（h-9） | `!text-xs` | `rounded-md` |
| `lg` | 40px（h-10） | `!text-sm` | `rounded-md` |

字号实际像素值由主题及底层样式决定。尺寸、分段焦点、日历触发按钮和年份选项样式与 HrsDateRangePicker 共用 `datePickerStyles.ts`。日期的悬停、今日和选中背景使用 28px 小圆，保留完整日期单元格点击区域。

日期输入区默认使用 1px 边框和透明背景。可用且未聚焦时，悬停会改变背景、边框和阴影。聚焦或打开日历时，外框使用当前主题的主色。日期选择器与日期范围选择器共用这套规则。

### 2.3 格式标记

`format` 与 `valueFormat` 共用标记集，方括号 `[...]` 内为字面量：`yyyy` 四位年、`M`/`MM` 月、`d`/`dd` 日、`H`/`HH` 24 小时、`h`/`hh` 12 小时（必须搭配 `A`/`a`）、`m`/`mm` 分、`s`/`ss` 秒。`A`/`a` 仅用于显示格式；`timestamp` 仅用于绑定格式；`W`/`WW` 周标记不支持。显示格式与绑定格式分开解析，输出字符串严格按 `valueFormat` 生成。

## 3. 输出参数与事件

| 输出 / 事件 | 类型 | 说明 |
| --- | --- | --- |
| `onChange` | `(dateValueData: string \| number \| null) => void` | 选择或编辑日期后按 `valueFormat` 回传；清除回传 null |
| `onOpenChange` | `(isDateOpenState: boolean) => void` | 弹层展开/关闭通知，透传底层能力 |
| 其他根事件 | HeroUI DatePicker 对应类型 | 例如焦点事件，按继承的根属性使用；没有额外业务返回体 |

默认 `valueFormat="yyyy-MM-dd"` 输出本地日期字符串；`valueFormat="timestamp"` 输出毫秒数；其它格式输出对应格式化字符串。组件内部始终持有 HeroUI `DateValue`，`format` 只影响输入框显示，不改变绑定值。

受控清空用 `null`；`undefined` 表示未提供 value，采用非受控模式，不要用它清空受控字段。组件不接收 HeroUI `DateValue` 作为公共绑定值；传带时间的默认值时必须同时声明包含时间部分的 `valueFormat`，否则会按默认 `yyyy-MM-dd` 严格解析并抛错。

HrsDateRangePicker 使用同一套 `format` / `valueFormat` 语义与格式工具，但绑定值带 `start` / `end` 结构；两者端点类型一致、容器类型不同，不能混用。

## 4. 使用示例

### 4.1 受控日期与清除

```tsx
import { useState } from 'react';
import { HrsDatePicker } from '@components/basic/HrsDatePicker';

export function ReportDateField() {
  const [reportDateData, setReportDateFn] = useState<string | null>('2026-12-01');

  return (
    <HrsDatePicker label="报告日期" description="选择报告使用的交易日"
      value={reportDateData} onChange={setReportDateFn} />
  );
}
```

清除按钮通常在鼠标移入组件或按钮获得键盘焦点时显示。受控模式下，调用方需要将回传的 null 写回 value。

### 4.2 非受控、尺寸及禁用

```tsx
import { HrsDatePicker } from '@components/basic/HrsDatePicker';

export function ResearchDateExamples() {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <HrsDatePicker label="研究日期" size="md" width="w-72" defaultValue="2026-12-01" />
      <HrsDatePicker aria-label="禁用日期" isDisabled defaultValue="2026-12-01" />
      <HrsDatePicker label="只读日期" isReadOnly defaultValue="2026-12-01" />
      <HrsDatePicker label="不可清除日期" clearable={false} defaultValue="2026-12-01" />
    </div>
  );
}
```

### 4.3 显示格式与绑定格式

```tsx
import { useState } from 'react';
import { HrsDatePicker } from '@components/basic/HrsDatePicker';

export function FormattedDateField() {
  const [reportDateData, setReportDateFn] = useState<string | null>('2026-12-01');

  return (
    <HrsDatePicker label="报告日期" format="yyyy年M月d日" valueFormat="yyyy-MM-dd"
      value={reportDateData} onChange={setReportDateFn} />
  );
}
```

输入框显示 `2026年12月1日`，`onChange` 回传 `2026-12-01`。文本修改后按 Enter 或移出输入框提交；非法文本保留草稿并标记 `aria-invalid`，不产生错误绑定值。

### 4.4 日期时间与时间戳

```tsx
import { useState } from 'react';
import { parseDate } from '@internationalized/date';
import { HrsDatePicker } from '@components/basic/HrsDatePicker';

export function TaskExecutionTime() {
  const [taskExecutionTimeData, setTaskExecutionTimeFn] = useState<number | null>(
    () => new Date(2026, 11, 1, 9, 30).getTime());

  return (
    <HrsDatePicker label="执行时间" width="w-96" format="yyyy-MM-dd HH:mm"
      valueFormat="timestamp" granularity="minute" hourCycle={24}
      minValue={parseDate('2026-01-01')} hideTimeZone shouldForceLeadingZeros
      value={taskExecutionTimeData} onChange={setTaskExecutionTimeFn} />
  );
}
```

`format` 中含时间 token 时会自动推导 `granularity`，也可用 `granularity` 显式覆盖。`getLocalTimeZone()` 等 DateValue 工具仅用于 `minValue` / `maxValue` / `placeholderValue` 等底层约束，不用于绑定值。

## 5. 当前行为边界

- 输入 locale 跟随项目语言，映射为 zh-CN / zh-TW / en-US；自定义 clearLabel、calendarLabel、timeLabel 的默认文案仍为中文，缺少任何名称时的字段兜底为本地化「日期 / Date」，需要时由调用方覆盖。
- `width` 是 Tailwind 类名，应使用 `w-72` 或 `w-[300px]`，不是裸字符串 `"300"`。
- 当前 minValue/maxValue 透传给根组件，但未显式传给内部 Calendar；底层 Calendar 自带默认上下限，不能将根参数视为弹层已经严格禁选的保证。业务服务端应独立校验，严格弹层约束需另行完善实现。
- 不内置接口校验错误文案渲染或业务 Toast；description 是说明文本，不能替代错误状态处理。
- 非受控模式下切换 `valueFormat` 会立即用同一份内部日期按新格式重新调用 `onChange`，调用方需按新的绑定类型处理回传值。

## 6. 文件、类型与 Demo

| 文件 / 公开类型 | 作用 |
| --- | --- |
| `HrsDatePicker.tsx` | 分段输入、单日日历、年份与可选时间字段组合；管理非受控值与绑定格式边界 |
| `FormattedInput.tsx` | 与范围组件共用的格式化文本草稿、解析、提交与错误状态 |
| `utils/datetimeFormat.ts` | 共用的格式标记、字面量、严格解析及输入粒度推导 |
| `utils/dateValue.ts` | 共用的单值转换、默认绑定格式与 HeroUI 边界解析 |
| `datePickerStyles.ts` | 与范围组件共用的尺寸、分段焦点、触发按钮及年份样式 |
| `index.ts` | 导出组件与 HrsDatePickerProps、HrsDatePickerSize、HrsDateBindingValue |
| `__tests__/HrsDatePicker.test.tsx` | 输入、清除、禁用、尺寸和时间字段测试 |
| `__tests__/HrsDatePickerSelection.test.tsx` | 日历回显及年份选择测试 |
| `__tests__/HrsDatePickerFormat.test.tsx` | 显示/绑定格式、表单提交与无效文本测试 |
| `HrsDatePickerProps<F>` / `HrsDateBindingValue<F>` | 根据格式字面量 F 推导绑定类型的公开类型 |
| `HrsDatePickerSize` | 四档尺寸公开类型 |

Demo：[日期选择器](http://localhost:1022/docs/component/datePicker)。页面文件为 `apps/hrs-web/src/pages/DocsPage/Components/Docs_datePicker.tsx`，覆盖基础用法、尺寸、时间格式、显示/绑定格式、范围约束参数、禁用/只读及标签说明。示例默认值不等于组件默认值；组件实际默认绑定格式为 `yyyy-MM-dd`，默认小时制为 24。
