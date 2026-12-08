# HeroUI Pro React 1.0.1 组件清单与本机版本缓存

> 核对日期：2026-11-27。来源为已下载完整包的package.json、dist/components目录及各组件index.d.ts，非公开npm安装器的文件列表。
> 统计口径：69个顶级组件目录；Root、Item、Trigger等组合子组件及样式工具不单独计数。以下分类为便于查阅的用途分组。

## 版本缓存与归档

| 版本 | 完整缓存目录 | 组件数 | 本次状态 |
| --- | --- | --- | --- |
| 1.0.0-beta.8 | ~/.heroui/cache/react/1.0.0-beta.8/ | 65 | 原有组件文件按下载前SHA256逐项恢复并核对一致 |
| 1.0.1 | ~/.heroui/cache/react/1.0.1/ | 69 | 已下载并通过文件完整性核对 |

本机的`~`为`/Users/gaocangxiong`。下载器本次清理了旧版本缓存，因此另行将两个版本保存在下载器缓存目录之外：

| 版本 | 独立归档文件 | 校验文件 |
| --- | --- | --- |
| 1.0.0-beta.8 | ~/.heroui/archives/react/heroui-pro-react-1.0.0-beta.8.tar.gz | 同目录同文件名追加.sha256 |
| 1.0.1 | ~/.heroui/archives/react/heroui-pro-react-1.0.1.tar.gz | 同目录同文件名追加.sha256 |

归档内以`package/`为顶层目录，保留组件实现、类型声明、CSS及包元数据；不包含登录凭据。后续CLI可能再次清理受管理缓存，可从对应归档恢复，不要把独立归档目录当作CLI安装目标。仅清除了不影响组件的macOS资源附属文件，beta.8原544个有效文件的SHA256保持一致。

HermesX已于2026-11-27将工程实际安装版本切换到1.0.1，package.json精确声明1.0.1，package-lock.json与node_modules中的版本一致；完整组件实现已从校验通过的缓存恢复。Pro全局样式仍按现有配置保持未启用，页面组件的实际接入另行处理。缓存中的完整包与公共npm安装器是两类内容，不能相互代替。

普通版HeroUI及样式已升级到3.2.8，tailwind-variants声明下限为4.0.2（锁定安装4.1.0）；显式补齐React Aria、React Stately和react-resizable-panels等必要依赖，并安装所需的GeoJSON类型。重新执行npm ci时，npm会获取公开安装器；完整包仍需缓存恢复或授权下载，不能仅凭锁文件版本判断已得到组件实现。

## 全部组件

统一建议使用下面的组件子路径导入：每行“子路径”前加`@heroui-pro/react/`。例如：

```tsx
import { FileTree } from '@heroui-pro/react/file-tree';
import { DataGrid } from '@heroui-pro/react/data-grid';
import { ContextMenu } from '@heroui-pro/react/context-menu';
```

图表、富文本、地图等部分组件使用额外依赖；缓存齐全不等于这些依赖已在工程中安装。具体使用时按本版本peerDependencies和组件类型核对。子路径导入也可避免从根入口访问未导出的组件。

### 图表（8个）

| 序号 | 组件 | 用途 | 子路径 | 根入口导出 |
| --- | --- | --- | --- | --- |
| 1 | AreaChart | 面积图 | `area-chart` | 否，使用子路径 |
| 2 | BarChart | 柱状图 | `bar-chart` | 否，使用子路径 |
| 3 | LineChart | 折线图 | `line-chart` | 否，使用子路径 |
| 4 | PieChart | 饼图 | `pie-chart` | 否，使用子路径 |
| 5 | RadarChart | 雷达图 | `radar-chart` | 否，使用子路径 |
| 6 | RadialChart | 径向图 | `radial-chart` | 否，使用子路径 |
| 7 | ComposedChart | 组合图表 | `composed-chart` | 否，使用子路径 |
| 8 | ChartTooltip | 图表提示内容 | `chart-tooltip` | 是 |

### 数据展示（18个）

| 序号 | 组件 | 用途 | 子路径 | 根入口导出 |
| --- | --- | --- | --- | --- |
| 9 | ActionBar | 操作工具栏 | `action-bar` | 是 |
| 10 | Agenda | 日程展示 | `agenda` | 是 |
| 11 | Carousel | 轮播 | `carousel` | 否，使用子路径 |
| 12 | DataGrid | 数据网格 | `data-grid` | 是 |
| 13 | EmptyState | 空状态 | `empty-state` | 是 |
| 14 | FileTree | 文件树 | `file-tree` | 是 |
| 15 | FloatingToc | 悬浮目录 | `floating-toc` | 是 |
| 16 | HoloCard | 视觉效果卡片 | `holo-card` | 是 |
| 17 | HoverCard | 悬停卡片 | `hover-card` | 是 |
| 18 | ItemCard | 条目卡片 | `item-card` | 是 |
| 19 | ItemCardGroup | 条目卡片组 | `item-card-group` | 是 |
| 20 | Kanban | 看板 | `kanban` | 是 |
| 21 | KPI | 指标卡 | `kpi` | 否，使用子路径 |
| 22 | KPIGroup | 指标卡组 | `kpi-group` | 是 |
| 23 | ListView | 列表视图 | `list-view` | 是 |
| 24 | Map | 地图 | `map` | 否，使用子路径 |
| 25 | Timeline | 时间线 | `timeline` | 是 |
| 26 | Widget | 信息部件 | `widget` | 是 |

### AI与对话（18个）

| 序号 | 组件 | 用途 | 子路径 | 根入口导出 |
| --- | --- | --- | --- | --- |
| 27 | ApprovalCard | 确认与审批卡片 | `approval-card` | 是 |
| 28 | ChainOfThought | 推理步骤列表 | `chain-of-thought` | 是 |
| 29 | ChatAttachment | 聊天附件 | `chat-attachment` | 是 |
| 30 | ChatConversation | 对话容器 | `chat-conversation` | 是 |
| 31 | ChatListView | 会话列表 | `chat-list-view` | 是 |
| 32 | ChatLoader | 聊天加载状态 | `chat-loader` | 是 |
| 33 | ChatMessage | 聊天消息 | `chat-message` | 是 |
| 34 | ChatMessageActions | 消息操作 | `chat-message-actions` | 是 |
| 35 | ChatSource | 消息引用来源 | `chat-source` | 是 |
| 36 | ChatTool | 工具调用展示 | `chat-tool` | 否，使用子路径 |
| 37 | CodeBlock | 代码块 | `code-block` | 否，使用子路径 |
| 38 | Loader | 加载状态 | `loader` | 是 |
| 39 | Markdown | Markdown内容 | `markdown` | 否，使用子路径 |
| 40 | ModelSelector | 模型选择器 | `model-selector` | 是 |
| 41 | PromptInput | 提示词输入 | `prompt-input` | 是 |
| 42 | PromptSuggestion | 提示词建议 | `prompt-suggestion` | 是 |
| 43 | Reasoning | 推理过程展示 | `reasoning` | 是 |
| 44 | TextShimmer | 文字流光效果 | `text-shimmer` | 是 |

### 反馈与数值（5个）

| 序号 | 组件 | 用途 | 子路径 | 根入口导出 |
| --- | --- | --- | --- | --- |
| 45 | EmojiReactionButton | 表情反馈按钮 | `emoji-reaction-button` | 是 |
| 46 | NumberValue | 数值展示 | `number-value` | 是 |
| 47 | PressableFeedback | 按压反馈 | `pressable-feedback` | 是 |
| 48 | Rating | 评分 | `rating` | 是 |
| 49 | TrendChip | 趋势标签 | `trend-chip` | 是 |

### 表单与编辑（11个）

| 序号 | 组件 | 用途 | 子路径 | 根入口导出 |
| --- | --- | --- | --- | --- |
| 50 | CellColorPicker | 单元格颜色选择 | `cell-color-picker` | 是 |
| 51 | CellSelect | 单元格选择 | `cell-select` | 是 |
| 52 | CellSlider | 单元格滑块 | `cell-slider` | 是 |
| 53 | CellSwitch | 单元格开关 | `cell-switch` | 是 |
| 54 | CheckboxButtonGroup | 复选按钮组 | `checkbox-button-group` | 是 |
| 55 | DropZone | 拖放上传区域 | `drop-zone` | 是 |
| 56 | InlineSelect | 行内选择 | `inline-select` | 是 |
| 57 | NativeSelect | 原生选择器 | `native-select` | 是 |
| 58 | NumberStepper | 数字步进输入 | `number-stepper` | 否，使用子路径 |
| 59 | RadioButtonGroup | 单选按钮组 | `radio-button-group` | 是 |
| 60 | RichTextEditor | 富文本编辑器 | `rich-text-editor` | 否，使用子路径 |

### 导航与应用布局（7个）

| 序号 | 组件 | 用途 | 子路径 | 根入口导出 |
| --- | --- | --- | --- | --- |
| 61 | AppLayout | 应用布局 | `app-layout` | 是 |
| 62 | Command | 命令面板 | `command` | 是 |
| 63 | ContextMenu | 上下文菜单 | `context-menu` | 是 |
| 64 | Navbar | 导航栏 | `navbar` | 是 |
| 65 | Segment | 分段选择 | `segment` | 是 |
| 66 | Sidebar | 侧边栏 | `sidebar` | 是 |
| 67 | Stepper | 步骤导航 | `stepper` | 是 |

### 可调整布局（1个）

| 序号 | 组件 | 用途 | 子路径 | 根入口导出 |
| --- | --- | --- | --- | --- |
| 68 | Resizable | 可调整尺寸的面板布局 | `resizable` | 否，使用子路径 |

### 弹出选择（1个）

| 序号 | 组件 | 用途 | 子路径 | 根入口导出 |
| --- | --- | --- | --- | --- |
| 69 | EmojiPicker | 表情选择器 | `emoji-picker` | 是 |

## 与本机beta.8缓存的组件目录对比

- 新增：ApprovalCard、HoloCard、Loader、ModelSelector、Reasoning。
- 移出Pro包：Sheet；1.0.1缓存没有对应Pro导入路径，不应继续沿用旧入口。

这是目录级对比，不代表其余组件API完全一致；实际升级仍需核对类型与依赖。

## 校验记录与边界

| 检查项 | 结果 |
| --- | --- |
| 包名及版本 | 两个缓存package.json均与对应版本目录一致 |
| 完整包入口 | 两版均有dist/index.js与dist/css/index.css |
| package.json声明的具体导出路径 | 无缺失；通配符导出按资源目录使用 |
| 组件JavaScript相对导入 | 无断链 |
| 归档回读 | 两版归档中的每个有效文件与对应缓存SHA256相同 |
| beta.8原有效组件文件 | 544个文件与下载前SHA256逐项一致 |
| 当前项目 | 实际完整包、package.json精确声明和package-lock.json均为1.0.1；两版缓存与归档继续保留 |
| 组件导入与渲染 | 根入口、FileTree、DataGrid、ContextMenu、ListView导入通过，ListView服务端渲染通过 |
| 必需依赖与安装文件 | 必需dependencies/peerDependencies版本范围全部满足；安装包571个缓存文件逐项比对一致，含69个顶级组件目录 |
| Web构建 | npm run build通过 |
| 页面检查 | 组织管理列表与新增弹窗、数据字典分组树/列表/字典值抽屉/新增弹窗检查通过，无浏览器运行错误；业务请求使用本机system接口，未接入正式登录流程 |
| 全量测试 | npm test -- --maxWorkers=4：1536通过、5失败；其中ReviewPage用例串行重跑通过，其余4项分别涉及原生title治理、菜单页数断言、股票索引转换断言及空态文字重复 |
| 新旧版本对照 | 使用升级前HeroUI/样式3.2.6与tailwind-variants 3.3.1做隔离对照，以上4项均复现；新旧依赖下5项串行定向检查结果一致，均为4失败、1通过 |
| 代码检查 | npm run lint未通过：54个错误、7个警告；位于现有源码，本次未修改业务源码或lint规则，相关检查工具版本未变 |
| 1.0.1页面接入 | 已升级依赖并重启开发服务；尚未把现有页面改写为Pro组件或启用Pro全局CSS |

本机升级前备份位于`local/heroui-pro-upgrade/20261127_114426/`（Git忽略）：包含原package.json、package-lock.json、完整beta.8包及原依赖版本记录。回退时先核对并保留升级后的其他改动，再恢复原依赖声明与锁文件、重新安装原依赖，将备份的完整beta.8包恢复到前端node_modules中的对应位置，最后重启开发服务。只回退package.json中的版本号不会恢复完整组件实现。

归档SHA256：

| 文件 | SHA256 |
| --- | --- |
| heroui-pro-react-1.0.0-beta.8.tar.gz | `0c092c77ae98198108e7ce6850c631140f660188b1ca9d16718cdb618a412045` |
| heroui-pro-react-1.0.1.tar.gz | `8fa72b34365fc62737bdd44dead175be58241612c4c61165b227b0b31b5964cb` |

本专题暂无英文对应文档。
