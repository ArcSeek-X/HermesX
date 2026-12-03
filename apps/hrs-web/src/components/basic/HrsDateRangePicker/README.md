# HrsDateRangePicker 日期范围选择器组件文档说明

## 1. 组件介绍

基于 HeroUI DateRangePicker / RangeCalendar 封装，提供日期范围、年份和两端时间选择。与 HrsDatePicker 共用尺寸、主题色及焦点样式。内部使用 HeroUI DateValue；对外绑定值由 valueFormat 决定，显示格式由 format 独立决定。

| 项目 | 说明 |
| --- | --- |
| 组件名称 | `HrsDateRangePicker` |
| 创作人 | `Lensgcx (GaoCangxiong)` |
| 首次实现日期 | 2026-11-30 |
| 文档更新日期 | 2026-12-01 |
| 默认绑定类型 | `{ start: string; end: string } \| null`，默认 `yyyy-MM-dd` 日期字符串 |
| 显示与绑定时区 | 浏览器本地时区；timestamp 表示实际时刻，格式字符串表示该时区下的日期时间 |
| 职责边界 | 不请求接口、不持久化、不生成 filterList；业务存储与时区约定由调用方处理 |

## 2. 输入参数

### 2.1 format 与 valueFormat

| 参数 | 类型 | 未指定时 | 作用 |
| --- | --- | --- | --- |
| `format` | `string` | HeroUI 按项目语言显示分段输入 | 自定义两端输入框的文字格式，不改变回调类型 |
| `valueFormat` | `string` | `yyyy-MM-dd` | 自定义 value、defaultValue 和 onChange 两端值的格式 |

| valueFormat | 绑定端点类型 | 例子 |
| --- | --- | --- |
| 不传 | `string` | `2026-12-07`，等同于 `valueFormat="yyyy-MM-dd"` |
| `yyyy-MM-dd` | `string` | `2026-12-07` |
| `yyyy-MM-dd HH:mm:ss` | `string` | `2026-12-07 06:30:00` |
| `timestamp` | `number` | 原生 Date.getTime() 的毫秒数，不是秒数 |

范围始终为 `{ start, end }`，清除返回 null。未传 valueFormat 时，value/defaultValue 和 onChange 均使用 yyyy-MM-dd 字符串。value/defaultValue 必须匹配绑定格式；不接受原生 Date、隐式 ISO 字符串或 DateValue 混用。

### 2.2 格式标记

| 标记 | 含义 | 示例 | 可用位置 |
| --- | --- | --- | --- |
| `yyyy` | 四位年 | 2026 | format / valueFormat |
| `M` / `MM` | 月，不补零 / 补零 | 1 / 01 | 两者 |
| `d` / `dd` | 日，不补零 / 补零 | 2 / 02 | 两者 |
| `H` / `HH` | 24 小时，不补零 / 补零 | 3 / 03 | 两者 |
| `h` / `hh` | 12 小时，不补零 / 补零，必须配合 A/a | 3 / 03 | format |
| `m` / `mm` | 分钟，不补零 / 补零 | 4 / 04 | 两者 |
| `s` / `ss` | 秒，不补零 / 补零 | 5 / 05 | 两者 |
| `A` / `a` | 大写 / 小写 AM/PM | AM / am | 仅 format |
| `timestamp` | 毫秒时间戳 | Date.getTime() | 仅 valueFormat |
| `[MM]`、`[A]` 等 | 方括号内原样输出，不按标记解析 | MM、A | 两者 |
| `W` / `WW` | 周序号 | — | 只属于周选择器；本日期范围组件不支持 |

格式标记区分大小写：月份使用 M，分钟使用 m。绑定格式不支持 A/a，因此绑定小时应使用 H/HH。英文普通文本须用方括号包裹，例如 `yyyy-MM-dd[T]HH:mm:ss`；中文及常规标点可直接作为分隔符。非法配置会抛出明确错误，不静默使用其他格式。

granularity 只能使用 day / hour / minute / second，不能传入 yyyy-MM-dd 等格式模板。小时制、隐藏时区、前导零仍控制界面显示，不修改绑定格式。

```tsx
<HrsDateRangePicker granularity="day" valueFormat="yyyy-MM-dd" />
<HrsDateRangePicker granularity="minute" valueFormat="yyyy-MM-dd HH:mm" />
```

### 2.3 常用属性

| 参数 | 类型 | 默认值 / 说明 |
| --- | --- | --- |
| `value` | `HrsDateRangePickerValue<T> \| null` | 受控值，T 由 valueFormat 决定 |
| `defaultValue` | 同上 | 非受控初始值，仅初始化时使用 |
| `size` | `xs \| sm \| md \| lg` | sm |
| `width` | `string` | w-80，Tailwind 类名，例如 w-full 或 w-[34rem] |
| `className` | 根属性对应类型 | 外层宽度容器的附加样式 |
| `label` / `description` | `ReactNode` | 上方标题 / 下方说明 |
| `clearable` | `boolean` | true；有完整范围且非禁用/只读时显示 |
| `clearLabel` / `calendarLabel` | `string` | 清除按钮默认 `日期范围选择控件清除按钮`，日历默认 `日期范围选择控件日历` |
| `startTimeLabel` / `endTimeLabel` | `string` | 弹层两端时间标题，默认跟随项目语言 |
| `isDisabled` / `isReadOnly` | `boolean` | 禁用 / 只读，均隐藏清除入口 |
| `minValue` / `maxValue` | HeroUI `DateValue` | 输入校验与 RangeCalendar 显式共用上下限 |
| `isDateUnavailable` | HeroUI 日期判定函数 | 不可用日期，例如休市日 |
| `granularity` | `day \| hour \| minute \| second` | 优先使用显式参数；否则按 format 推导，format 未指定时为 day |
| `hourCycle` | `12 \| 24` | 24；控制原生分段输入及弹层时间字段 |
| `hideTimeZone` | `boolean` | false；控制原生输入/时间字段的时区显示 |
| `shouldForceLeadingZeros` | `boolean` | false；控制原生分段输入/时间字段补零 |
| `startName` / `endName` | `string` | 原生表单字段名；使用绑定格式提交；默认 yyyy-MM-dd，timestamp 提交毫秒数文本 |
| `isOpen` / `defaultOpen` | `boolean` | 弹层受控 / 初始展开状态 |
| `isRequired` / `isInvalid` | `boolean` | HeroUI 必填 / 无效状态 |
| `aria-label` / `aria-labelledby` | `string` | 无可见标题时推荐提供，无设置时使用本地化默认名称 |

其他 HeroUI 根属性透传，children 由封装内部组合。日期约束、placeholderValue 等底层参数仍使用 HeroUI DateValue，不随 valueFormat 改变类型。自定义 format 的文本按标记显示，12/24 小时及补零由格式标记决定；hourCycle 等属性继续作用于原生分段输入和时间弹层。

| 尺寸 | 高度 | 输入字号类 | 圆角 |
| --- | --- | --- | --- |
| xs | 28px | !text-xs | rounded-sm |
| sm（默认） | 32px | !text-xs | rounded-sm |
| md | 36px | !text-xs | rounded-md |
| lg | 40px | !text-sm | rounded-md |

日期范围输入区与 `HrsDatePicker` 共用外框样式。默认使用 1px 边框和透明背景。可用且未聚焦时，悬停会改变背景、边框和阴影。聚焦或打开日历时，外框使用当前主题的主色。

## 3. 输出参数与事件

| 输出 | 类型 | 说明 |
| --- | --- | --- |
| `onChange` | `(rangeValueData: HrsDateRangePickerValue<T> \| null) => void` | 完整范围变化、清除或非受控绑定格式切换时通知；T 随 valueFormat 推导 |
| `onOpenChange` | `(isRangeOpenState: boolean) => void` | 展开/收起通知 |
| `datetimeFormat` | `(dateData: Date, formatMsg?: string) => string \| number` | 可复用转换方法，默认格式为 yyyy-MM-dd HH:mm:ss；timestamp 返回 number |

指定 format 时，文本在失焦或 Enter 时提交；Escape 放弃草稿。非法日期（例如 2 月 31 日）保留为无效草稿，不覆盖绑定值。日历或外部 value 更新后立即回显。只输入一端时不会回传不完整范围。

仅改变 format 不会触发 onChange。非受控模式改变 valueFormat 时，组件保留内部完整日期时间，按新格式重新触发 onChange；清空状态仍回传 null，不需要重新选择。受控模式须由调用方同时更新格式和匹配的 value，组件不会猜测旧值格式或主动回传外部更新。输出格式缺少的部分不会进入绑定值，重新解析时缺失年月日使用 1970-01-01，缺失时分秒使用 00:00:00。日期范围通常应包含完整年月日；手动编辑显示文本时，未显示的部分沿用当前端点。

所有格式字符串按浏览器本地时区解释，不含时区名称。需要保存实际时刻时，可使用 timestamp，或由接口层按业务约定转换 UTC；不要把不带时区的本地文本直接当成 UTC。

## 4. 使用示例

### 4.1 默认绑定 yyyy-MM-dd 字符串

```tsx
import { useState } from 'react';
import { HrsDateRangePicker, type HrsDateRangePickerValue } from '@components/basic/HrsDateRangePicker';

export function ReportDateRange() {
  const [reportRangeData, setReportRangeFn] = useState<HrsDateRangePickerValue | null>({
    start: '2026-12-07', end: '2026-12-10',
  });
  return <HrsDateRangePicker label="报告日期" value={reportRangeData} onChange={setReportRangeFn} />;
}
```

### 4.2 显示格式与绑定格式不同

```tsx
import { useState } from 'react';
import { HrsDateRangePicker, type HrsDateRangePickerValue } from '@components/basic/HrsDateRangePicker';

export function StringDateRange() {
  const [reportRangeData, setReportRangeFn] = useState<HrsDateRangePickerValue<string> | null>({
    start: '2026-12-07', end: '2026-12-10',
  });
  return <HrsDateRangePicker label="报告日期" format="yyyy年M月d日" valueFormat="yyyy-MM-dd"
    value={reportRangeData} onChange={setReportRangeFn} />;
}
```

输入框显示 `2026年12月7日`，对应 start 绑定值为 `"2026-12-07"`。

### 4.3 时间戳绑定

```tsx
import { useState } from 'react';
import { HrsDateRangePicker, type HrsDateRangePickerValue } from '@components/basic/HrsDateRangePicker';

export function TimestampDateRange() {
  const [reportRangeData, setReportRangeFn] = useState<HrsDateRangePickerValue<number> | null>({
    start: new Date(2026, 11, 7).getTime(), end: new Date(2026, 11, 10).getTime(),
  });
  return <HrsDateRangePicker label="报告时间" format="yyyy-MM-dd HH:mm:ss" valueFormat="timestamp"
    value={reportRangeData} onChange={setReportRangeFn} width="w-full" />;
}
```

### 4.4 转换方法单独使用

```tsx
import { datetimeFormat } from '@components/basic/HrsDateRangePicker';

const reportDateData = new Date(2026, 11, 7, 15, 4, 5);
datetimeFormat(reportDateData); // '2026-12-07 15:04:05'
datetimeFormat(reportDateData, 'yyyy-MM-dd'); // '2026-12-07'
datetimeFormat(reportDateData, 'h:mm A'); // '3:04 PM'
datetimeFormat(reportDateData, 'yyyy-[MM]-dd'); // '2026-MM-07'
datetimeFormat(reportDateData, 'timestamp'); // 与 reportDateData.getTime() 一致
```

## 5. 文件、类型与 Demo

| 文件 / 类型 | 职责 |
| --- | --- |
| HrsDateRangePicker.tsx | HeroUI 组合、内部范围、对外格式边界及表单提交 |
| types.ts | 泛型 Props、端点绑定类型和范围类型 |
| utils/rangeValue.ts | 格式字符串 / 毫秒数与 HeroUI DateValue 范围的双向转换 |
| index.ts | 导出组件、公开类型与 datetimeFormat |
| ../HrsDatePicker/FormattedInput.tsx | 与单日组件共用的格式化文本草稿、解析、提交与错误状态 |
| ../HrsDatePicker/utils/datetimeFormat.ts | 共用的格式标记、字面量、严格解析及输入粒度推导 |
| ../HrsDatePicker/utils/dateValue.ts | 共用的单值转换与默认绑定格式 |
| ../HrsDatePicker/datePickerStyles.ts | 与单日组件共用的尺寸及交互样式 |
| __tests__/ | 格式标记、绑定回填、文本编辑、真实日历/时间、表单及清除测试 |
| HrsDateRangePickerValue<T> | start/end 容器，T 默认 string，时间戳使用 number |
| HrsDateRangePickerProps<F> | 根据格式字面量 F 推导绑定类型 |
| HrsDateRangeBindingValue<F> | 格式对应的端点类型 |

Demo：[日期范围选择器](http://localhost:1022/docs/component/dateRangePicker)，源码为 `apps/hrs-web/src/pages/DocsPage/Components/Docs_dateRangePicker.tsx`。基础案例未传 valueFormat，展示默认 yyyy-MM-dd 字符串绑定；“日期与时间范围”默认 day / yyyy-MM-dd，以 defaultValue 维护选择；切换粒度时映射为 day→yyyy-MM-dd、hour→yyyy-MM-dd HH、minute→yyyy-MM-dd HH:mm、second→yyyy-MM-dd HH:mm:ss，onChange 立即刷新右侧 JSON，内部时间不丢失。另有字符串绑定和时间戳绑定案例，各输出区均与对应 onChange 及清除同步。所有输出区始终保留 JsonViewer，并启用 isNullVisibleState：清除后继续显示可复制的 null。“日期与时间范围”在视口达到 768px 时左右排列，较窄时上下排列。示例状态只保存在当前页面内存中。

公共绑定使用格式字符串 / 时间戳；默认 yyyy-MM-dd。调用方应按绑定格式传值，底层日期约束仍保留 DateValue 约定。
