# DictCategoryTree 字典分组树

业务树内部完成分组请求、加载、选择、根分组/下级新增、编辑、删除确认、保存和刷新。页面无需提供分组数据、CRUD方法或管理弹窗。

## 直接使用

```tsx
import { DictCategoryTree } from '@/components/common/DictCategoryTree';

<DictCategoryTree />
```

组件自己请求完整分组树。新增入口在节点菜单中，节点“…”提供新增下级、编辑、删除。

## 文件与职责

路径相对于src：

| 文件 | 职责 |
| --- | --- |
| [components/common/DictCategoryTree/dictCategoryTree.tsx](./dictCategoryTree.tsx) | 组合基础Tree、工具入口、分组编辑器、删除确认和Toast联动 |
| [hooks/useDictTree.ts](./hooks/useDictTree.ts) | 维护分组查询、详情、写入互斥、选择和刷新通知 |
| [index.ts](./index.ts) | 统一导出DictCategoryTree及公开类型，其他页面从DictCategoryTree目录导入 |
| [dictCategoryTree.types.ts](./dictCategoryTree.types.ts) | 分组节点、表单字段、弹窗入参与对外回调类型 |
| [dictCategoryEditorDialog.tsx](./dictCategoryEditorDialog.tsx) | 分组新增与编辑表单，由树内部控制 |
| [dictCategoryMessages.ts](./dictCategoryMessages.ts) | 分组业务错误码与组件文案键的映射 |
| [dictTreeSearch.ts](./dictTreeSearch.ts) | 名称、编码和拼音搜索及结果展开 |
| [__tests__/dictCategoryTree.test.tsx](./__tests__/dictCategoryTree.test.tsx) | 使用真实组件/Hook验证请求唯一性、默认展开、独立选择、写入和异步边界 |
| [hooks/pages/System/useDictManagement.ts](../../../hooks/pages/System/useDictManagement.ts) | 只负责分类/字典值业务及分组快照的消费，不请求或写入分组 |

## 对外参数

| 参数 | 默认值 | 用途 |
| --- | --- | --- |
| onDictCategoryChangeFn | 无 | 选中分组变化通知，参数为(ID,编码)；全部或失效选择为(0,空字符串)；ID用于表单，编码用于列表请求 |
| onDictTreeChangeFn | 无 | 初始查询、重试成功及提交后的通知；供分类表单获取分组选项、右侧列表刷新，可返回false表示联动刷新失败 |
| isDictDisabledState | false | 使用方另有写入或弹窗时禁用树交互；内部写入/详情加载由组件自动处理 |
| size | sm | 沿用基础树的三种尺寸 |
| className | 无 | 树滚动容器附加样式，宽度和卡片由使用方布局 |

每个组件实例拥有独立的分组请求和写入状态。页面通过公开回调接收选择和树快照。分组文案统一使用 `component.dictCategoryTree.*`，在 [简中](../../../i18n/uiText-zh/component-zh.ts)、[繁中](../../../i18n/uiText-zh-Hant/component-zh-Hant.ts)和[英文](../../../i18n/uiText-en/component-en.ts)的组件字典维护。分类、字典值继续使用各自的页面文案。组件布局使用 Tailwind 工具类，JSX 属性按项目约定排序。

## 管理页面联动

```tsx
<DictCategoryTree
  isDictDisabledState={isOtherEditorBusyState}
  onDictCategoryChangeFn={dictManagementHook.changeDictCategoryFn}
  onDictTreeChangeFn={dictManagementHook.updateDictTreeFn}
/>
```

| 数据通知字段 | 含义 |
| --- | --- |
| actionCode | loaded / created / updated / deleted；后三种均表示分组写入已经成功 |
| dictCategoriesData | 当前分组树快照，页面只读使用，不能修改它或另行发请求维持第二份来源 |
| dictCategoryId | 当前选中分组ID，0表示全部；用于新增分类预填所属分组 |
| dictCategoryCode | 当前选中分组的业务编码，空字符串表示全部；放在分类分页请求顶层，与filterList同级 |
| isSelectionChangedState | 本次操作是否清理了失效选择；关联列表由选择变化触发查询时，无需再重复刷新 |
| isFreshState | 是否成功获得最新树；false表示写入成功但树刷新失败，快照仍为上次查询结果 |

useDictManagement接收快照用于分类编辑器的“所属分组”选项。loaded通知不重复请求分类列表；分组写入后只刷新关联分类列表；选择变化由分类查询effect处理。分类/字典值自身的保存不再刷新分组树。

## 根节点与“全部”筛选

| 接口一级节点数 | 展示规则 |
| --- | --- |
| 0 | 不创建虚拟节点，管理模式保留新增分组入口 |
| 1 | 直接展示唯一真实根分组，不额外增加“全部” |
| 多于1 | 增加ID=0、名称为“全部”的虚拟根，将所有真实一级节点放在它下面 |

重复点击当前节点（含Ctrl/Command修饰键）保持当前选择，不清空分组编码、不重复通知页面或请求分类列表。选择其他节点才切换筛选；删除或失效选择仍按既有规则回到全部。

点击“全部”返回分组ID=0、分组编码为空字符串，等同于原“全部分组”按钮清除分组筛选；独立按钮已删除。虚拟根悬停显示“…”操作入口，下拉菜单仅提供“新增分组”，复用现有编辑器并以parentId=0创建真实一级分组；打开菜单和表单不改变当前选择。虚拟根自身没有编辑、删除操作，不进入数据通知、分类选项或上级候选，也不作为业务记录提交。保存后只读快照仍是服务端真实树结构。

## 数据生命周期：不做前端持久化

分组树数据、选中项和展开状态仅保留在当前组件实例的React内存状态中，不写入localStorage、sessionStorage、IndexedDB或持久化Store。刷新页面或组件卸载后重新挂载时重新请求接口，不恢复上次的数据或展开状态。

dictionaryApi请求设置skipCache=true，同时跳过项目apiClient缓存层的读取和写入。页面持有的分组快照也仅是内存状态，用于分类表单候选项，不作为本地持久化数据。后续维护继续遵守此约定。

## 内部行为约定

| 场景 | 行为 |
| --- | --- |
| 首次加载 | 自动查询一次；空数组时不挂载基础树，首个真实根分组默认展开；多根时同时展开“全部”虚拟根 |
| React StrictMode或父级回调变化 | 清理尚未发送的初始请求；回调通过ref更新，不因此重复查询 |
| 查询失败 | Toast反馈，保留上次结果，树顶部提供重试入口，不伪造空树 |
| 新增分组 | “全部”菜单创建根分组，单根菜单提供新增一级分组；空树入口创建首个分组；真实节点菜单新增下级时固定上级分组为该节点 |
| 编辑 | 先获取最新详情，准备期间禁用树交互；详情就绪后打开编辑弹窗，可选择新的上级分组 |
| 删除 | 内部确认并调用接口；被删除的选中项立即回到全部，查询新树后再次清理失效ID |
| 写入失败 | 保留表单草稿或确认弹窗，显示错误，不自动重试 |
| 写入成功 | 等待树及关联刷新，再关闭弹窗；刷新失败提示已保存，不能重放成功写入 |
| 重复提交 | 同步ref锁覆盖提交、刷新和联动全过程 |
| 卸载 | 作废查询及详情代次，迟到响应不写入状态、不通知页面 |
| 展开与选择 | 默认展开首个真实根分组和存在的虚拟根；同结构数据刷新保留手动展开；单根/多根互转时按新结构重新初始化展开，当前有效的选中分组保持不变 |
| 共享基础设施 | 复用 `dictionaryApi` 和基础 UI 控件。分组表单字段、业务错误映射及文案键由组件维护 |

本说明暂无英文对应文档。

## 分类列表查询契约

树选择回调同时传出数值ID和稳定编码。useDictManagement将两者同步更新；查询、筛选及翻页保留编码，切换分组回到第一页。分类列表不再把categoryId塞入filterList。

```json
{
  "pageNum": 1,
  "pageSize": 20,
  "dictCategoryCode": "organization",
  "filterList": []
}
```

POST /api/system/dict-type/list-dict-type返回该分组自身及所有后代分组下的分类；点击“全部”传dictCategoryCode为空字符串。后端也接受null或省略表示全部；非空且不存在的编码返回404，不能悄悄扩大查询范围。分类新增/编辑仍使用数值categoryId，不影响字典值分页的dictTypeId筛选。

## 分组搜索与新增入口

树顶部输入即时回显，筛选由 React 延后渲染。清空输入立即恢复完整树。搜索只使用本地快照，保留选中分组和右侧分类列表。匹配名称、编码的任意包含片段，支持名称拼音全拼、首字母，忽略大小写、声调、拼音空格和全半角。拼音按pinyin-pro词组转写，不保证穷举多音字读法。命中节点保留祖先，命中父分组保留完整后代；搜索结果自动展开，可手动折叠，清空后恢复普通浏览的展开状态。无匹配时显示提示，清除按钮恢复完整树。首次进入搜索时为当前快照建立拼音索引，连续输入复用该索引。树节点、菜单回调和选中／展开集合保持稳定时，基础树跳过重复渲染。编辑弹窗缓存上级候选，树快照、编辑对象或语言变化时重新计算。

顶部常驻“新增分组”按钮已移除。多根时使用“全部 → … → 新增分组”；单根时真实根菜单额外提供“新增一级分组”；空树显示“创建首个分组”入口，均提交parentId=0。单根/空树规则保持不增加虚拟根，避免移除工具栏按钮后无法创建一级分组。
