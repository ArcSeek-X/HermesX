# <a id="top"></a>组件 Demo 页面规范与清单

> **用途**：统一 HermesX Web 组件 Demo 页面的编写方式，并提供可按侧边栏查阅的页面、路由和示例内容清单。
>
> **适用范围**：`apps/hrs-web` 中「开发调试」下通过 `/docs/component/*` 访问的独立组件 Demo。组件 API 以源码为准，综合联调页 `/codeTest` 在本范围之外。

## <a id="toc"></a>目录

- [1. 页面编写规范](#sec1)
- [2. 菜单、路由与文案](#sec2)
- [3. 当前组件 Demo](#sec3)
  - [3.1 基础](#sec3-1)
  - [3.2 表单](#sec3-2)
  - [3.3 数据展示](#sec3-3)
  - [3.4 导航](#sec3-4)
  - [3.5 布局](#sec3-5)
  - [3.6 浮层](#sec3-6)
- [4. 验证](#sec4)

## <a id="sec1"></a>1. 页面编写规范

| 项目 | 约定 |
| --- | --- |
| 文件 | 页面放在 `apps/hrs-web/src/pages/DocsPage/Components/`，沿用 `Docs_<组件标识>.tsx` 命名，并提供默认导出供路由加载。 |
| 页面结构 | 用 `AppPage` 作为容器。页头提供一级标题和简短简介，正文按演示场景分组。 |
| 示例区块 | 复用 [`DocsSection`](../../apps/hrs-web/src/pages/DocsPage/DocsSection.tsx)。标题写明场景，说明用于补充必要的操作步骤、参数或预期结果。 |
| 示例范围 | 先展示基础用法，再按组件能力补充尺寸、样式、受控或非受控用法、禁用、校验、空态等场景。复用项目组件与公开 API。 |
| 交互与数据 | 在页面内管理演示状态，按需回显选中值、事件结果或提交载荷。纯展示场景用本地样例，演示真实业务选项时复用现有读取入口，避免写入业务数据。 |

## <a id="sec2"></a>2. 菜单、路由与文案

- 在 [`MENU_MANIFEST`](../../apps/hrs-web/src/router/manifest.ts) 的 `developmentMode` 中选择对应分组，新增 `menuType: 'page'` 节点，沿用现有页面的登录策略。`menuCode` 在清单内唯一，`menuSort` 决定同级显示顺序。
- `menuRoutePath` 使用 `/docs/component/<页面标识>`，`menuPagePath` 使用 `pages/DocsPage/Components/Docs_<组件标识>`。静态模式下，菜单与动态路由共用这份清单，路由按页面路径懒加载。
- `menuName` 和 `menuDescription` 分别引用 `layout.nav.development.docsXxx.title` 与 `.description`。在 `apps/hrs-web/src/i18n/` 下对应的三语 `nav-*` 分片同步维护键值，页面标题复用菜单标题键。

## <a id="sec3"></a>3. 当前组件 Demo

以下按「开发调试」侧边栏的分组及组内顺序排列。菜单名称使用简体中文，点击页面名可查看源码。

### <a id="sec3-1"></a>3.1 基础

| 菜单与页面源码 | 路由 | 已有示例 |
| --- | --- | --- |
| [按钮](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_button.tsx) | `/docs/component/button` | 主操作与语义样式、尺寸、加载、禁用、发光及点击计数。 |

### <a id="sec3-2"></a>3.2 表单

| 菜单与页面源码 | 路由 | 已有示例 |
| --- | --- | --- |
| [输入框](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_input.tsx) | `/docs/component/input` | 尺寸、受控回显、输入类型、只读与禁用、字数限制、回车搜索、清除按钮与前置图标。 |
| [文本域](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_textArea.tsx) | `/docs/component/textArea` | 受控输入、字数回显、尺寸、行数及拖拽高度、禁用与只读、提交内容回显。 |
| [选择器](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_select.tsx) | `/docs/component/select` | 单选、分组选项、多选标签折叠、尺寸、必填校验、禁用、自定义选项及空态重试。 |
| [复选框](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_checkbox.tsx) | `/docs/component/checkbox` | 受控与非受控复选组、独立复选框、尺寸、禁用、半选、必填校验、排列方向及勾选数量限制。 |
| [单选框](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_radio.tsx) | `/docs/component/radio` | 受控与非受控单选组、横向排列、单项禁用、尺寸及必填提示。 |
| [数字输入框](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_numberField.tsx) | `/docs/component/numberField` | 尺寸、步进按钮布局、货币格式、范围与步长、受控确认与重置、禁用与只读、购物车数量表单。 |
| [日期选择器](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_datePicker.tsx) | `/docs/component/datePicker` | 受控日期与清除、尺寸、时间粒度、小时制、显示与绑定格式、范围限制、禁用与只读、标签说明。 |
| [日期范围选择器](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_dateRangePicker.tsx) | `/docs/component/dateRangePicker` | 受控起止日期与清除、尺寸、时间粒度与时区显示、显示与绑定格式、范围限制、禁用与只读、非受控初值。 |
| [开关](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_hrsSwitch.tsx) | `/docs/component/hrsSwitch` | 受控布尔值、自定义开关值与 JSON 回显、非受控初值、校验、尺寸、禁用及滑块图标。 |
| [国家市场选择](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_countryMarketSelect.tsx) | `/docs/component/countryMarketSelect` | 基于系统国家字典展示单选、多选折叠、尺寸、选中 ID 回显、拼音分组与平铺。 |
| [字典选择器](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_dictSelect.tsx) | `/docs/component/dictSelect` | 按字典编码加载、回显历史值、停用与缺失提示、失败重试、多选、尺寸、禁用及提交字典值。 |
| [基础树选择器](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_basicTreeSelect.tsx) | `/docs/component/basicTreeSelect` | 本地多层节点搜索、受控单选、多选及初始值、树结构与选中结果的 JSON 回显、单选与多选的父子关联、尺寸及禁用；`value` 传节点主键数组，`onChange` 依次返回节点主键、本次新增节点和全部选中节点。 |
| [组织选择器](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_orgTreeSelect.tsx) | `/docs/component/orgTreeSelect` | 单选、多选与初始值、选中 ID 与不含子节点的组织快照回显、父子关联的单选与多选对照、尺寸、禁用及表单字段校验；`onChange` 依次返回组织主键、本次新增组织、全部选中节点和 `nodeCascade`。 |
| [字典分组树选择器](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_dictCategoryTreeSelect.tsx) | `/docs/component/dictCategoryTreeSelect` | 多级分组搜索、受控单选与表单提交、非受控初始值、尺寸、禁用与空树；`onChange` 依次返回分组主键、本次新增分组和全部选中分组。 |
| [选人组件](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_userChoise.tsx) | `/docs/component/userChoise` | 在弹窗中按组织与条件筛选，演示单选、跨页多选，以及用户主键、本次操作行和选中表格行三份 JSON 结果。 |
| [公共筛选器](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_searchConditions.tsx) | `/docs/component/searchConditions` | 以股票分析报告筛选为例展示多个控件联动、尺寸与禁用，以及配置、实时条件和查询请求的 JSON。 |

### <a id="sec3-3"></a>3.3 数据展示

| 菜单与页面源码 | 路由 | 已有示例 |
| --- | --- | --- |
| [标签芯片](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_chip.tsx) | `/docs/component/chip` | 样式、配色、尺寸、圆角、关闭与禁用，以及图标和筛选标签组合。 |
| [表格](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_table.tsx) | `/docs/component/table` | 行列渲染、排序、单选与多选、全选、操作列、空态与加载态、分页及组织树形行。 |
| [树形组件](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_tree.tsx) | `/docs/component/tree` | 嵌套节点、节点操作菜单、多选拖放、同级排序与调整父级、尺寸、勾选框与点击行单选。 |
| [下拉菜单](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_dropdown.tsx) | `/docs/component/dropdown` | 动作菜单、分区、语义配色、单项与整体禁用、尺寸、自定义触发器和顶部内容。 |

### <a id="sec3-4"></a>3.4 导航

| 菜单与页面源码 | 路由 | 已有示例 |
| --- | --- | --- |
| [侧边栏](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_sideBar.tsx) | `/docs/component/sideBar` | 旧版的列表、图标轨道与折叠态，以及当前版的折叠菜单、分组菜单、三态宽度与方角或圆角主题。 |
| [标签页](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_tabNav.tsx) | `/docs/component/tabNav` | 样式、受控切换、图标、禁用项、右侧插槽、尺寸及组合效果。 |

### <a id="sec3-5"></a>3.5 布局

| 菜单与页面源码 | 路由 | 已有示例 |
| --- | --- | --- |
| [分割线](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_separator.tsx) | `/docs/component/separator` | 水平样式、两端渐隐、垂直分割及弹窗标题与正文分隔。 |
| [动画卡片](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_animCard.tsx) | `/docs/component/animCard` | 错位入场、浅灰与渐变边框、渐变角度、主题背景及组合效果。 |
| [快讯卡片](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_newsCard.tsx) | `/docs/component/newsCard` | 普通与重要快讯混排、重要标记、长正文截断与展开。 |
| [列表卡片](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_listCard.tsx) | `/docs/component/listCard` | 图标、标题、描述与计数、选中高亮、编辑与删除操作，以及分类导航组合。 |
| [用户身份卡](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_userIdentityCard.tsx) | `/docs/component/userIdentityCard` | 单元格和默认头像、8 张可独立关闭的小卡片与入场动画重播、详细卡片占位。 |
| [空状态](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_emptyState.tsx) | `/docs/component/empty-state` | 文本与卡片形态、强调色、图标、描述及操作按钮。 |

### <a id="sec3-6"></a>3.6 浮层

| 菜单与页面源码 | 路由 | 已有示例 |
| --- | --- | --- |
| [抽屉](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_drawer.tsx) | `/docs/component/drawer` | 声明式用法、滑出方向、尺寸、遮罩、拖拽关闭手柄、隐藏关闭按钮及页脚插槽。 |
| [轻提示](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_toast.tsx) | `/docs/component/toast` | 样式、浮层位置、自动关闭时长、原文展开、操作插槽及关闭单条或全部提示。 |
| [内联轻提示](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_inlineToast.tsx) | `/docs/component/inline-toast` | 样式、标题与描述组合、详情展开、重试等操作按钮、关闭及重置。 |
| [模态框](../../apps/hrs-web/src/pages/DocsPage/Components/Docs_modal.tsx) | `/docs/component/modal` | 声明式用法、尺寸、弹出位置、遮罩与关闭行为、内外滚动及 `Modal.Freedom` 自由插槽。 |

## <a id="sec4"></a>4. 验证

- 登录后切换到「开发调试」，检查菜单分组、顺序和路由跳转。切换简体中文、繁体中文和英文，核对页面菜单名称与标题。
- 操作受影响的示例，核对状态回显、表单校验、浮层关闭或数据读取等与示例说明一致。新增或调整 Demo 时同步更新本清单。
- 修改 Demo 源码、菜单或文案后，在 `apps/hrs-web/` 执行 `npm run lint` 和 `npm run build`。涉及菜单注册时运行 `npx vitest run src/router/__tests__/manifest.test.ts`。
