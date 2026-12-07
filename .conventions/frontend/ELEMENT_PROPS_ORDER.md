# <a id="top"></a>JSX 属性顺序规范

> **方案简述**：本规范统一 `apps/hrs-web` 中 JSX 属性的书写顺序。规则按语义分组，不按字母排序；样式靠前、数据与配置居中、可访问性随后、事件回调统一放到末尾、`...props` 最后。目标是让新增、审查和批量修改组件调用时拥有一致的结构，降低漏传、误覆盖和阅读成本。
>
> **方案作者**：Lensgcx (GaoCangxiong) - ArcSeek-X
>
> **更新时间**：2026-12-07

> 适用范围：`apps/hrs-web/src/**/*.{tsx,jsx}` 中的组件使用处。
>
> 本规范对**新增 JSX 和实质性整理**生效；存量代码不做单独批量改写，触及相关代码时按本规范收敛。

## <a id="toc"></a>方案目录

- [方案概览](#top)
- [1. 总则](#sec1)
- [2. 标准顺序](#sec2)
- [3. 分组细则](#sec3)
  - [3.1 key / ref](#sec3-1)
  - [3.2 样式](#sec3-2)
  - [3.3 身份与数据](#sec3-3)
  - [3.4 展示配置](#sec3-4)
  - [3.5 状态与能力](#sec3-5)
  - [3.6 业务约束](#sec3-6)
  - [3.7 可访问性](#sec3-7)
  - [3.8 对应回调](#sec3-8)
  - [3.9 展开属性与 children](#sec3-9)
- [4. 示例](#sec4)
  - [4.1 正例](#sec4-1)
  - [4.2 反例](#sec4-2)
- [5. 边界与例外](#sec5)
- [6. 验证与守护](#sec6)
- [7. 版本改动记录](#sec7)

## <a id="sec1"></a>1. 总则

1. JSX 属性按**语义分组**排列，不按字母序排列。
2. 事件回调统一放在属性列表**靠后位置**，不紧跟 `value` 等状态字段。
3. `key` 与 `ref` 属于 React 保留属性，始终排在最前。
4. `...props` 放在所有显式属性之后；`children` 写在标签内容位置。
5. 同一分组内的属性按「必填 → 常用 → 可选」排列；多个回调按业务操作顺序或对应字段出现顺序排列。
6. 属性超过 4 个时必须多行书写；属性较多时可用空行分隔分组，但同一项目内应保持一致。
7. 不启用 `react/jsx-sort-props` 的字母序规则；顺序一致性通过本规范与 PR review 保证。

## <a id="sec2"></a>2. 标准顺序

| 顺序 | 分组 | 典型属性 | 说明 |
| ---: | --- | --- | --- |
| 1 | `key` / `ref` | `key`、`ref` | React 保留属性，必须最先 |
| 2 | 样式 | `className`、`style`、`data-*` | 外观与 DOM 标记，先于业务属性 |
| 3 | 身份与数据 | `id`、`name`、`value`、`defaultValue`、`options`、`checked` | 标识组件、承载核心数据 |
| 4 | 展示配置 | `placeholder`、`size`、`variant` | 控制展示形态，不改变数据 |
| 5 | 状态与能力 | `isDisabled`、`readOnly`、`isLoading` | 控制交互可用性与加载态 |
| 6 | 业务约束 | `min`、`max`、`step`、`maxLength`、`formatOptions` | 限定输入或业务范围 |
| 7 | 可访问性 | `aria-label`、`aria-labelledby`、`role` | 辅助技术支持，集中书写 |
| 8 | 对应回调 | `onChange`、`onSelect` 等 | 事件统一靠后，避免打断数据阅读 |
| 9 | 展开属性 | `...props` | 最后展开，显式属性先声明 |
| 10 | 内容 | `children` | 写在标签内容位置，不属于属性列表 |

## <a id="sec3"></a>3. 分组细则

### <a id="sec3-1"></a>3.1 key / ref

- `key` 用于列表渲染时组件身份，必须第一。
- `ref` 用于获取实例或 DOM 节点，紧随 `key`。
- 二者都不参与业务语义，不与 `id` 混放。

### <a id="sec3-2"></a>3.2 样式

- `className` 使用项目 `cn()` 合并结果时仍写在样式组。
- `style` 用于动态样式；有 CSS 变量时也归入本组。
- `data-*` 多为样式或测试标记，统一归入样式组，不散落到可访问性组。

### <a id="sec3-3"></a>3.3 身份与数据

- `id` / `name` 表示组件身份与表单提交名，放在数据之前。
- `value` / `defaultValue` / `checked` 是组件核心受控或非受控数据。
- 同一组件多个数据字段时，按字段在业务中的主次排列。

### <a id="sec3-4"></a>3.4 展示配置

- `placeholder`、`size`、`variant`、`label`、`title` 等只影响展示形态的属性放本组。
- 不在本组写事件回调；回调统一到分组 8。

### <a id="sec3-5"></a>3.5 状态与能力

- `isDisabled`、`disabled`、`readOnly`、`isLoading` 等控制交互状态。
- 项目优先使用 HeroUI 的 `isDisabled` 命名；原生元素使用 `disabled`。

### <a id="sec3-6"></a>3.6 业务约束

- 数值范围：`min`、`max`、`step`。
- 文本范围：`maxLength`、`minLength`、`pattern`。
- 格式化：`formatOptions`、`precision` 等业务配置。

### <a id="sec3-7"></a>3.7 可访问性

- `aria-label`、`aria-labelledby`、`aria-describedby`、`role`、`tabIndex` 统一放本组。
- 组件已有可见 `fieldLabel` 时，优先用 `aria-labelledby` 关联标签，而不是重复写可见文案。

### <a id="sec3-8"></a>3.8 对应回调

- `onChange`、`onSelect`、`onClick`、`onBlur` 等事件统一放在可访问性之后。
- 多个回调按业务发生顺序排列；如 `onFocus` → `onChange` → `onBlur`。
- 回调逻辑较长时应提取为具名函数，避免因内联函数过长破坏属性结构。

### <a id="sec3-9"></a>3.9 展开属性与 children

- 组件使用处：`...props` 放最后，表示补充属性不打断显式属性顺序。
- 组件封装处：若沿用 `COMPONENTS.md` 的模板，保持 `{...props}` 在前、显式 `className` 在后的既有约定；该模板属于组件定义，不属于本规范的「使用处」排序。
- `children` 写在开闭标签之间，不参与属性排序。

## <a id="sec4"></a>4. 示例

### <a id="sec4-1"></a>4.1 正例

```tsx
<NumberField
  name={fieldName}
  value={typeof valueData === 'number' ? valueData : Number.NaN}
  placeholder={placeholder}
  size={size}
  isDisabled={isControlDisabledState}
  minValue={conditionData.min}
  maxValue={conditionData.max}
  step={conditionData.step}
  hideControls={conditionData.hideControls}
  vertical={conditionData.vertical}
  formatOptions={conditionData.formatOptions}
  aria-label={labelIdCode ? undefined : fieldName}
  aria-labelledby={labelIdCode}
  onChange={searchValueData => onChangeFn(Number.isNaN(searchValueData) ? '' : searchValueData)}
/>
```

带样式、展开属性和 `children` 的完整形态：

```tsx
<HrsButton
  ref={buttonRef}
  className="w-full"
  data-testid="submit-search"
  id="search-submit"
  name="searchSubmit"
  size="sm"
  variant="primary"
  isLoading={isSubmittingState}
  aria-label="查询"
  onClick={submitFormFn}
  {...restProps}
>
  查询
</HrsButton>
```

### <a id="sec4-2"></a>4.2 反例

```tsx
<NumberField
  onChange={searchValueData => onChangeFn(Number.isNaN(searchValueData) ? '' : searchValueData)}
  name={fieldName}
  aria-label={labelIdCode ? undefined : fieldName}
  value={typeof valueData === 'number' ? valueData : Number.NaN}
  placeholder={placeholder}
  minValue={conditionData.min}
  isDisabled={isControlDisabledState}
  size={size}
  aria-labelledby={labelIdCode}
  step={conditionData.step}
/>
```

问题：

- 事件回调夹在最前，打断数据阅读。
- `aria-*` 被拆散在两组位置。
- 数据、展示配置、状态、约束交叉出现，难以快速核对。

## <a id="sec5"></a>5. 边界与例外

| 场景 | 处理方式 |
| --- | --- |
| 只有 2–3 个属性 | 可单行书写，但仍遵守相对顺序 |
| 属性来自解构对象且顺序固定 | 以本规范为准重新排列，不沿用对象解构顺序 |
| 动态属性名 | 按该属性所属语义分组，不按字符串排序 |
| 第三方组件特有属性 | 归入最接近的分组；事件仍统一靠后 |
| 旧代码批量替换 | 只对本次触及的 JSX 调整顺序，不做无业务收益的全仓格式化 |
| 自动格式化工具 | 不允许因格式化改变本规范定义的语义分组 |

## <a id="sec6"></a>6. 验证与守护

```mermaid
flowchart LR
  A["新增/整理 JSX"] --> B["按语义分组排列属性"]
  B --> C["事件回调统一靠后"]
  C --> D["...props 最后 / children 放标签内容"]
  D --> E["PR review"]
  E --> F["eslint / vitest / build"]
```

| 检查项 | 当前保障 | 说明 |
| --- | --- | --- |
| 属性分组顺序 | PR review | 项目未配置 `react/jsx-sort-props`，不做字母序校验 |
| 事件回调靠后 | PR review | 重点检查 `onChange` / `onClick` 是否夹在数据或配置中 |
| 可访问性集中 | PR review | 检查 `aria-*` 是否散落 |
| 类型与行为正确 | `tsc -b` / `npm run build` | 顺序调整不得改变属性值和透传关系 |
| 格式化稳定性 | 人工确认 | Prettier 不负责语义分组，格式化后需复核 |

评审约定：检查新增或改写的 JSX 是否符合第 2 节顺序；若不符合，优先按第 4 节示例调整，再执行 lint / build。

## <a id="sec7"></a>7. 版本改动记录

| 版本 | 更新时间 | 更新内容 |
| --- | --- | --- |
| V1.0 | `2026-12-07` | 首次定稿：确立语义分组顺序，明确事件回调靠后、`...props` 最后、`children` 独立处理，补充正反例与评审约定。 |
