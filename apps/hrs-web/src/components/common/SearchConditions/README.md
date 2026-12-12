# SearchConditions 公共筛选器

`SearchConditions` 根据 `conditionsData` 数组渲染表单，内部维护筛选草稿，对外输出可用于接口 `filterList` 的条件数组。控件顺序与配置数组一致，`comparison` 由组件推导。

组件负责控件渲染、查询/重置、实时条件通知及首行折叠布局。接口请求、分页、分组范围和查询结果由调用页面或业务 Hook 负责；组件不请求接口，不持久化草稿。

## 1. 快速使用

```tsx
import { useState } from 'react';
import {
  SearchConditions,
  type SearchConditionDef,
  type SearchFilterDef,
} from '@components/common/SearchConditions';

const dictSearchConditionsData: SearchConditionDef[] = [
  {
    fieldName: 'dictTypeName',
    fieldLabel: '名称',
    placeholder: '请输入分类名称',
    formType: 'text',
    maxLength: 100,
  },
  {
    fieldName: 'status',
    fieldLabel: '状态',
    placeholder: '请选择状态',
    formType: 'select',
    option: [
      { value: '', label: '全部状态' },
      { value: 1, label: '启用' },
      { value: 0, label: '停用' },
    ],
  },
];

export function DictSearchExample() {
  const [dictRequestData, setDictRequestFn] = useState({
    pageNum: 1,
    pageSize: 20,
    filterList: [] as SearchFilterDef[],
  });

  return (
    <>
      <SearchConditions
        conditionsData={dictSearchConditionsData}
        onQueryFn={dictFiltersData => setDictRequestFn(dictPreviousData => ({
          ...dictPreviousData,
          pageNum: 1,
          filterList: dictFiltersData,
        }))}
      />
      <pre>{JSON.stringify(dictRequestData, null, 2)}</pre>
    </>
  );
}
```

示例仅展示如何组合请求参数；实际请求应接入页面已有 API 或 Hook。无需在页面再次转换筛选器输出。

## 2. 组件 Props

| 属性 | 类型 | 必填 / 默认值 | 作用 |
| --- | --- | --- | --- |
| `conditionsData` | `SearchConditionDef[]` | 必填 | 配置字段、控件类型及渲染顺序 |
| `onQueryFn` | `(searchFiltersData: SearchFilterDef[]) => void` | 必填 | 查询或表单回车提交当前条件；重置时提交 `[]` |
| `onChangeFn` | `(searchFiltersData: SearchFilterDef[]) => void` | 可选 | 控件变化时同步标准条件；重置时通知 `[]` |
| `isDisabledState` | `boolean` | `false` | 禁用全部控件、更多/收起、查询及重置；不清空已有草稿 |
| `size` | `"xs" \| "sm" \| "md" \| "lg"` | `sm` | 同时设置筛选控件和操作按钮的尺寸，切换时保留筛选值 |
| `queryLabel` | `string` | 公共多语言查询文案 | 查询按钮文案 |
| `resetLabel` | `string` | 公共多语言重置文案 | 重置按钮文案 |
| `className` | `string` | 可选 | 表单根节点的附加样式 |

当前没有外部受控值、默认值、展开状态或命令式重置方法等公共参数。初始草稿为空；查询回调也没有内置请求中状态或防重复提交逻辑。

## 3. 筛选项配置

### 3.1 通用字段

| 字段 | 类型 | 必填 / 默认值 | 说明 |
| --- | --- | --- | --- |
| `fieldName` | `string` | 必填 | 接口允许的字段名，同一实例内唯一；连接控件、草稿和输出条件 |
| `formType` | 下表中的字符串枚举 | 必填 | 决定渲染的控件和比较方式 |
| `fieldLabel` | `string` | 可选 | 显示在控件上方的标题；未配置或空字符串时不渲染、不保留标题空位 |
| `placeholder` | `string` | 可选 | 独立的控件占位文案；未配置时显式传空字符串 |
| `disabled` | `boolean` | `false` | 禁用当前条件，生成 `filterList` 时排除该条件 |
| `width` | `number` | 输入/选择类 `200`；checkbox/radio 按内容宽度 | 单项宽度，单位 px；布局同时受容器最大宽度约束 |

`fieldLabel` 与 `placeholder` 互不回退。`fieldName` 应遵循目标接口 DTO 的约定，组件不会自动转换 camelCase / snake_case。

### 3.2 控件类型与专用配置

| `formType` | 底层控件 | 自动 `comparison` | 输出 `fieldValue` | 专用配置 |
| --- | --- | --- | --- | --- |
| `text` | `HrsInput` | `LIKE` | 去除首尾空格的字符串 | `maxLength?: number` |
| `textarea` | `HrsTextArea` | `LIKE` | 去除首尾空白的字符串 | `maxLength?: number`，固定显示一行 |
| `numberField` | `HrsNumberField` | `EQUAL` | 数字；空输入不生成条件 | `min`、`max`、`step`、`hideControls`、`vertical`、`formatOptions` |
| `datetime` | `HrsDatePicker` | `EQUAL` | `yyyy-MM-dd` 字符串 | `min?: string`、`max?: string`，使用 `yyyy-MM-dd` 格式 |
| `datetimeRange` | `HrsDateRangePicker` | `EQUAL` | `{ start, end }`，端点均为 `yyyy-MM-dd` 字符串 | `min?: string`、`max?: string`；建议 `width` 设为 320 |
| `select`，单选 | `HrsSelect` | `EQUAL` | 选项原始值，字符串或数字 | 必填 `option`；`selectionMode` 默认 `single` |
| `select`，多选 | `HrsSelect` | `IN` | 选项原始值数组 | 必填 `option`；`selectionMode: "multiple"` |
| `checkbox`，不传 `option` | `HrsCheckbox` | `EQUAL` | `true` / `false` | 无专用配置；初始未操作不输出 |
| `checkbox`，传入 `option` | `HrsCheckbox` 多选组 | `IN` | 选项原始值数组 | 必填 `option`；可选 `min` / `max` 限制勾选数量 |
| `radio` | `HrsRadio` 单选组 | `EQUAL` | 选项原始值，字符串或数字 | 必填 `option`；固定横向排列，尺寸随筛选器设置 |
| `switch` | `HrsSwitch` | `EQUAL` | 自定义值或 `true` / `false` | 可选 `label` / `activeValue` / `inactiveValue` / `value`；未操作不输出 |
| `countryMarketSelect`，单选 | `CountryMarketSelect` | `EQUAL` | 单个 `countryMarketId` 字符串 | 必填 `option`；`selectionMode` 默认 `single`；可选 `groupBy` |
| `countryMarketSelect`，多选 | `CountryMarketSelect` | `IN` | `countryMarketId` 字符串数组 | 必填 `option`；`selectionMode: "multiple"`；可选 `groupBy` |
| `organizationSelectTree`，单选 | `OrgTreeSelect` | `EQUAL` | 组织主键，数字 | 无需 `option`；`selectionMode` 默认 `single` |
| `organizationSelectTree`，多选 | `OrgTreeSelect` | `IN` | 组织主键数组 | 无需 `option`；`selectionMode: "multiple"` |
| `stockSearch` | `StockSearch` | `EQUAL` | 候选股票的显示代码，如 `600519`，或手工输入的字符串 | 无专用配置 |

股票搜索支持按名称或代码找候选。选中候选后，输入框显示股票名称和规范代码，筛选条件使用股票的显示代码。股票框内的回车用于确认候选，点击查询提交整组条件。清空股票框或重置表单后，股票字段从 `filterList` 移除。

数字输入统一使用 `numberField`，当前不支持 `formType: "number"`。checkbox 与 checkbox 多选组使用同一 `formType`，通过是否传入 `option` 区分；即使传入空数组，也保持多选组语义，不生成布尔勾选框。`switch` 默认与布尔复选框一致：打开输出 `true`，关闭输出 `false`；配置 `activeValue` / `inactiveValue` 后输出对应的业务值（支持字符串、数字、布尔），`value` 只控制初始选中态，未操作时仍不进入 `filterList`。`switch` 的 `label` 显示在开关右侧，与上方 `fieldLabel` 可同时出现。

`datetime` / `datetimeRange` 使用基础层的日期选择器，绑定值固定为 `yyyy-MM-dd` 字符串，筛选器不暴露 `format` / `valueFormat` 配置；清除后控件回传空，字段不再进入 `filterList`。两类日期控件填满外层单项宽度，`datetimeRange` 因含起止两个输入建议配置 `width: 320`。

| 限制参数 | 类型 / 映射 | 使用边界 |
| --- | --- | --- |
| NumberField `min` / `max` / `step` | `number`；上下限分别映射为 `minValue` / `maxValue` | 复用底层数字控件能力 |
| NumberField `hideControls` / `vertical` | `boolean` | 控制步进按钮隐藏或纵向布局 |
| NumberField `formatOptions` | `Intl.NumberFormatOptions` | 数字格式化配置 |
| datetime / datetimeRange `min` / `max` | `string`，`yyyy-MM-dd` | 解析为日期控件的 `minValue` / `maxValue`；格式非法会在渲染时抛错 |
| checkbox 组 `min` / `max` | `number` | 限制取消/新增勾选，不等同于查询表单必填校验 |
| 国家/市场 `groupBy` | `"A-Z"` 或 `"flattening"`，底层默认 `"A-Z"` | 按名称拼音首字母分组或平铺 |

普通下拉、国家/市场下拉不提供数量上下限参数。只传类型定义中支持的配置，组件不会将任意 JSON 属性透传为控件 Props。

`organizationSelectTree` 沿用 `OrgTreeSelect` 的组织树弹层，**不需要也不接受 `option`**：组织数据由组件通过组织接口自行加载。单选的 `fieldValue` 是数字主键，多选是数字主键数组；控件宽度由筛选器单项容器控制，组件内部按 `fullWidth` 铺满。

### 3.3 普通选项与国家/市场选项

select、radio、checkbox 多选组使用 `SearchOptionDef`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `value` | `string \| number` | 原始业务值；空字符串可表示“不限” |
| `label` | `string` | 选项显示文案，与上方标题 `fieldLabel` 含义不同 |
| `isDisabled` | `boolean`，可选 | 禁用该选项 |

同一组选项的 `value` 字符串化后必须唯一。例如数字 `1` 与字符串 `"1"` 不应同时存在；数字 `0` 和字符串 `"001"` 可以保留各自类型。普通多选按选项配置顺序还原输出值。

国家/市场选项沿用 `CountryMarketOptionDef`，由调用方提供，不在筛选器内请求：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `countryMarketId` | `string` | 唯一标识，也是选择后的输出值，例如 `cn` / `us` |
| `countryMarketName` | `string` | 显示名称 |
| `currency` | `string` | 货币代码，例如 `CNY` |
| `currencyName` | `string` | 货币名称，例如人民币 |
| `flagUri` | `string` | 国旗图片地址；空字符串时不渲染国旗 |

## 4. 输入 JSON 与输出 filterList

下面是可序列化的配置数据；组件实际接收其中的 `conditionsData` 数组，回调函数由 TSX 调用方传入。

```json
{
  "conditionsData": [
    {
      "fieldName": "analysisScore",
      "fieldLabel": "分析评分",
      "placeholder": "请输入分析评分",
      "formType": "numberField",
      "min": 0,
      "max": 100,
      "step": 1
    },
    {
      "fieldName": "countryMarketIds",
      "fieldLabel": "关注国家/市场",
      "placeholder": "请选择关注国家/市场",
      "formType": "countryMarketSelect",
      "selectionMode": "multiple",
      "groupBy": "A-Z",
      "option": [
        { "countryMarketId": "cn", "countryMarketName": "中国", "currency": "CNY", "currencyName": "人民币", "flagUri": "" },
        { "countryMarketId": "us", "countryMarketName": "美国", "currency": "USD", "currencyName": "美元", "flagUri": "" }
      ]
    },
    {
      "fieldName": "includeArchived",
      "fieldLabel": "包含已归档报告",
      "formType": "checkbox"
    },
    {
      "fieldName": "securityTypes",
      "fieldLabel": "证券类型",
      "formType": "checkbox",
      "max": 2,
      "option": [
        { "value": "stock", "label": "股票" },
        { "value": "etf", "label": "ETF" }
      ]
    }
  ]
}
```

输入评分 `0`、选择中国和美国、勾选后再取消“包含已归档报告”、选择股票和 ETF，输出示例：

```json
[
  { "fieldName": "analysisScore", "comparison": "EQUAL", "fieldValue": 0 },
  { "fieldName": "countryMarketIds", "comparison": "IN", "fieldValue": ["cn", "us"] },
  { "fieldName": "includeArchived", "comparison": "EQUAL", "fieldValue": false },
  { "fieldName": "securityTypes", "comparison": "IN", "fieldValue": ["stock", "etf"] }
]
```

组件只输出这个数组，不包裹 `filterList` 或分页参数。每个条件仅包含 `fieldName`、`comparison`、`fieldValue`，不携带标题、控件类型或选项配置。

| 值或状态 | 输出规则 |
| --- | --- |
| 未操作的字段（`undefined`） | 不输出 |
| 空字符串、纯空白字符串、空数组 | 不输出 |
| 字符串 | 转换时去除首尾空格 |
| datetimeRange 的 `{ start, end }` | 原样作为 `fieldValue` 输出，不做 JSON 字符串化 |
| 数字 `0`、布尔值 `false` | 保留，不作为空值排除 |
| 初始未操作的布尔 checkbox | 不输出；勾选后再取消则明确输出 `false` |
| 多选 | 保留数组及选项值类型，不拼接为逗号字符串 |
| 字段配置 `disabled: true` | 不输出该字段；禁用本身不会清空内部旧值 |
| 配置数组中已移除的字段 | 后续生成条件时不输出该字段 |

输出顺序与配置数组一致。接口仍需校验字段白名单、操作符和值类型；公共组件支持 `IN`、布尔值，不代表每个业务接口都支持。

## 5. 回调与页面分工

| 操作 | `onChangeFn` | `onQueryFn` | 草稿 / 页面行为 |
| --- | --- | --- | --- |
| 初次渲染 | 不触发 | 不触发 | 草稿为空；页面自行决定是否首次加载表格 |
| 输入、选择或清空控件 | 当前有效条件 | 不触发 | 更新内部草稿；没有内置 debounce |
| 点击查询或触发表单回车提交 | 不额外触发 | 当前有效条件 | 页面可重置页码并请求表格 |
| 点击重置 | `[]` | `[]` | 清空草稿；页面决定保留哪些外部范围条件 |
| 点击更多/收起 | 不触发 | 不触发 | 只切换布局，不清空草稿 |
| 整体禁用 | 不因禁用自动触发 | 阻止提交 | 禁用全部交互，保留草稿 |

`onChangeFn` 与 `onQueryFn` 使用同一个转换函数。若页面只需要点击查询后请求数据，只在 `onQueryFn` 接请求逻辑；同时在两个回调中请求会导致重复加载。仅替换配置或切换禁用属性，不会自动发送条件变化通知。

分组树选择、分页与业务范围条件不属于表单草稿。例如字典页面的 `dictCategoryCode` 可以由页面与 `filterList` 一同组合到请求中，无需放入筛选器配置。

## 6. 标题、宽度与展开交互

### 标题与占位文字

每个筛选项使用 HeroUI `TextField + Label`，标题在上、控件在下；通过 `aria-labelledby` 显式关联可见标题。没有标题时用 `fieldName` 提供可访问名称，不将它显示为标题或占位文案。

checkbox/radio 不重复渲染字段标题，选项 `label` 仍显示在选项旁。未配置 `placeholder` 时不使用 `fieldLabel`，也不启用底层控件默认占位文案；重置后恢复显式配置的占位文案。

### 宽度与折叠

| 项目 | 当前行为 |
| --- | --- |
| 默认控件宽度 | text、select、countryMarketSelect、organizationSelectTree、numberField、datetime 均为 `200px`；datetimeRange 建议配置 320px |
| checkbox/radio | 默认按内容宽度排布；可用 `width` 指定 px 宽度 |
| 排列方式 | 根据实际容器宽度与控件尺寸换行，不使用固定列数 |
| 初始状态 | 只展示首行；按钮位于右侧，首行存在标题时向下对齐控件 |
| 更多/收起 | 有后续行时显示，使用 `150ms` 高度过渡；启用减少动态效果偏好时立即切换 |
| 可完整放入首行 | 更多入口不可见且不参与键盘焦点，仍保留布局宽度 |
| 折叠后的条件 | 不卸载、不清空，查询时仍包含已填写值 |
| 隐藏区域 | 外层 `div` 使用 `inert` 和 `aria-hidden`，隔离隐藏控件的交互及无障碍树 |
| 布局测量 | 读取首行节点的位置和高度，展开高度取容器滚动高度。配置、控件尺寸或容器尺寸变化时重新测量 |

宽度、测量标记及隐藏属性放在 `TextField` 外的筛选项 `div` 上，避免 HeroUI 将相关 ARIA 属性转发到内部输入框。组件没有“默认全部展开”配置。

## 7. 目录与文件职责

下列路径均相对于 `src/components/common/SearchConditions/`。

| 路径 / 文件 | 职责 |
| --- | --- |
| `SearchConditions.tsx` | 公共组件入口；管理草稿、回调、查询/重置、展开状态及右侧按钮 |
| `SearchConditionControl.tsx` | 单项宽度与隐藏容器；使用 TextField/Label 布局标题，按 formType 渲染项目控件并还原选择值 |
| `hooks/useSearchConditionsLayout.ts` | 测量首行数量、折叠/展开高度，监听尺寸变化并清理观察器 |
| `types.ts` | 定义 Props、控件配置联合类型、普通选项、筛选条件及值类型 |
| `utils/searchConditionUtils.ts` | 纯函数：推导 comparison、生成 filterList、还原普通单选/多选的原始业务值 |
| `index.ts` | 导出 SearchConditions 及公共类型：SearchConditionsProps、SearchConditionDef、SearchOptionDef、SearchFilterDef、SearchValueDef、SearchDateRangeValueDef |
| `__tests__/SearchConditions.test.tsx` | 使用真实控件验证输出类型、禁用、上下限、重置、占位文字、可选标题及折叠行为 |
| `__tests__/SearchConditionsDate.test.tsx` | 验证 datetime / datetimeRange 的字符串与 `{start,end}` 输出、清除、禁用及日期上下限 |
| `README.md` | 使用入口、配置契约、输出规则和实现边界说明 |

## 8. 完整 Demo 与使用边界

Demo 地址：[SearchConditions 组件示例](http://localhost:1022/docs/component/searchConditions)。包含股票分析报告检索与 `formType: radio` 独立案例，每个案例同时展示输入 JSON、实时筛选 JSON 和提交请求 JSON。

| 文件（相对于 `apps/hrs-web/`） | 内容 |
| --- | --- |
| `src/pages/DocsPage/Components/Docs_searchConditions.tsx` | 示例页面读取系统国家字典；分析报告查询只展示请求 JSON |
| `src/pages/DocsPage/Components/Docs_searchConditions.data.ts` | 两个案例的集中配置源，同时驱动控件渲染与输入 JSON 展示 |
| `src/pages/DocsPage/Components/__tests__/Docs_searchConditions.test.tsx` | 验证示例字段、实时条件与提交条件的联动 |

主案例顺序：股票代码 → 分析评分 → 分析日期（datetime）→ 报告时间（datetime）→ 报告日期范围（datetimeRange，320px）→ 报告状态 → 分析维度 → 主要国家/市场 → 关注国家/市场 → 负责组织（organizationSelectTree 单选）→ 归属部门（organizationSelectTree 多选）→ 证券类型（checkbox 多选组）→ 报告来源（radio）。radio 独立案例包含两组条件：报告来源为字符串 value（含全部与禁用项），报告状态为数字 value（含 0）。checkbox 与 radio 放在主案例末尾属于 Demo 的配置顺序，公共组件不会自动重排。

当前不支持原生 `number`、页面指定 `comparison`、自定义控件渲染或任意控件属性透传。输入字段统一为 `formType`、`fieldLabel`、`disabled`、`option`，不使用旧的 `controlType`、字段 `label` / `isDisabled`、`optionsData` 或 `checkboxGroup`。选项自身的文案字段仍叫 `label`；外层整体禁用属性仍叫 `isDisabledState`，底层控件的原生属性名称保持各自约定。
