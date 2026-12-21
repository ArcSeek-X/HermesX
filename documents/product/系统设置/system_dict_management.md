# <a id="system-dict-management"></a>HermesX 数据字典管理设计与实施方案

> 更新时间：2026-11-27。
> 状态：2026-11-26已实现分组/分类/字典值管理页面、16个Java接口及正式增量SQL；本机system库已备份升级并重启服务，前端代理接通。组织性质与组织类型已通过批量字典选项接口接入，正式登录与网关沿用现有部署安排。
> 页面：`/system/dictManagement`；菜单标识`dictManagement`，已登记到manifest；静态菜单指纹变化后重新加载菜单。
> 本期实现：字典分组树、字典分类分页列表、字典值管理抽屉、三类数据的增删改查、业务选项查询；组织性质与组织类型是首批接入的业务字段。
> 参考：`scaffold-master-main` 的 `/system/dict`。界面统一复用 HermesX 的组件、主题及布局，不复制 Vue 组件、权限实现或 MySQL SQL。

## 目录

| 章节 | 内容 |
| --- | --- |
| [一、目标、现状与业务边界](#sec-1) | 数据字典是什么、已有能力与本期范围 |
| [二、参考工程与组件复用](#sec-2) | 参考代码、采用和调整的做法 |
| [三、数据库表与字段枚举](#sec-3) | 三张表、字段解释、约束与索引 |
| [四、页面结构与交互](#sec-4) | 分类列表、筛选、抽屉、表格与分页 |
| [五、表单及业务规则](#sec-5) | 编码、键值、默认项、启停和删除保护 |
| [六、服务端接口契约](#sec-6) | 路径、方法、完整入参和 common 响应 |
| [七、前端代码分层](#sec-7) | 页面、Hook、组件、API、分类与数据处理 |
| [八、system 服务分层](#sec-8) | pojo/rest、Controller/Service/Mapper/XML |
| [九、业务接入与认证边界](#sec-9) | 组织下拉、Python 国家字典、本机代理与缓存 |
| [十、SQL 执行与后续 MySQL](#sec-10) | 增量升级、手动工具、备份和迁移 |
| [十一、实施批次与验收](#sec-11) | 开发顺序、验收矩阵与回滚 |
| [十二、关联代码与待确认项](#sec-12) | 已核对的代码、设计选择和后续事项 |

<a id="sec-1"></a>

## 一、目标、现状与业务边界

本方案统一采用 **分组 → 分类 → 字典值** 三层概念。分组是可多级嵌套的目录；分类定义一套业务选项；字典值是分类下面可供选择的具体记录。Java类名中的Category/Type/Data分别对应分组/分类/字典值，不再混称“字典类型”。

| 层级 | 表 | 显示名称 | 稳定编码 / 值 | 备注 |
| --- | --- | --- | --- | --- |
| 分组 | hrs_system_dict_category | dict_category_name → dictCategoryName | dict_category_code → dictCategoryCode | dict_category_remark → dictCategoryRemark |
| 分类 | hrs_system_dict_type | dict_type_name → dictTypeName | dict_type_code → dictTypeCode | dict_type_remark → dictTypeRemark |
| 字典值 | hrs_system_dict_data | dict_label → dictLabel | dict_value → dictValue | dict_remark → dictRemark |

```mermaid
flowchart LR
    G["分组：系统字典 / 组织相关"] --> T["分类：组织性质 / dt_organization_nature"]
    T --> D["字典值：显示标签 + 稳定键值"]
    D --> O["Java有效选项接口"]
    O --> S["组织HrsSelect展示dictLabel，业务保存dictValue"]
```

分组只负责归类，不设置启停状态；分类与字典值分别通过status决定是否有效。调整分组树或分类所属分组不修改分类编码、字典值和业务历史引用。

### 1.1 当前实际情况

| 事项 | 当前源码事实 | 本方案安排 |
| --- | --- | --- |
| 组织管理 | 已有页面、API、`useOrgManagement`、Java CRUD 和独立 SQLite | 沿用分层与公共能力，字典独立实现业务文件 |
| 组织性质 / 类型 | 组织筛选与编辑从字典读取选项，Java 字段为可空字符串 | 分类编码为 `dt_organizational_nature`、`dt_organization_type`，归属 `dc_organizational_management` |
| Java 字典 | 分组、分类、字典值的Entity/DTO/VO、Service、Mapper/XML及Controller已实现 | 在hrs-system-service内新增，不新增微服务 |
| 公共协议 | 已有 `RestResult`、`PageQueryDTO`、`FilterConditionDTO`、`ListPageVO` | 直接复用 `hrs-common` JAR，不创建另一套分页和响应外壳 |
| 字典菜单 | 已登记dictManagement page节点 | 保留原有菜单与动态路由机制 |
| Python 国家字典 | 已有 `sys_dict_countries`、国家查询及上游同步接口 | 保留其专业数据链路，不迁表、不双写、不复制成通用字典 |
| 开发认证 | 组织接口已有 Vite 本机代理代传 Basic/CSRF | 复用已有 `/api/system` 转发，正式登录、Token 和网关不在本期实现 |

本方案参考组织管理文档的章节、表格和流程图形式；**实现细节以当前可执行源码为准**。例如，当前组织页新增按钮已放在 `PageHeader.rightSlot`，Hook 名为 `useOrgManagement`，页面组件位于 `orgManagementPage/components/`；不照搬旧文档中已变化的布局和文件名。

### 1.2 本期交付与暂缓内容

| 建议本期实现 | 暂缓或明确不做 |
| --- | --- |
| 字典分类分页、筛选、新增、编辑、启停、逻辑删除 | 样本册/卡片视图、视图切换和视图偏好持久化 |
| 分类下字典值分页、新增、编辑、默认项、启停、逻辑删除 | 字典值树、级联字典、拖拽排序、批量操作、导入导出 |
| 启用选项接口，供业务表单使用 | 字典权限分配、完整租户隔离、统一登录与网关 |
| 明确组织性质/类型的接入方式 | 未确认的业务枚举、强行替换所有硬编码状态 |
| SQL 增量设计及临时 SQLite 验证 | 本方案编写阶段操作实际库、自动启动升级、MySQL 实施 |

字典不能替代具有独立业务生命周期的主数据，例如组织树、用户、菜单、证券或国家货币信息；也不用于保存密码、服务地址、模型配置等系统运行参数。

<a id="sec-2"></a>

## 二、参考工程与组件复用

### 2.1 已核对的参考实现

| 参考文件 / 能力 | 实际做法 | HermesX 采用 / 调整 |
| --- | --- | --- |
| `scaffold-vue/src/views/system/Dict.vue` | 字典分类分页列表，点击名称或操作打开字典值抽屉；表单管理分类和值两类数据 | 扩展为分组树 + 分类表 + 字典值抽屉，不做样本册视图 |
| `scaffold-vue/src/composables/dict.ts` | 字典选项共享缓存、并发请求与失效处理 | 首期复用现有 HTTP 客户端，选项查询绕开通用 GET 缓存；不照搬全局缓存 |
| `SystemManagementController` | 分类和数据的 GET/POST/PUT/DELETE，选项单独 GET | 改为本仓连字符路径；列表/增改删用 POST，详情和选项用 GET |
| `SystemManagementService` | 分类编码重复检查；存在字典值时禁止删类型；CRUD | 保留保护，补项值唯一、逻辑删除、默认项事务及关联校验 |
| `SystemManagementMapper` | 大 Mapper、注解 SQL、Map 数据承载；按字符串分类编码关联 | 按本仓拆为三个 Mapper/XML，使用 Entity/DTO/VO；项表通过分类主键关联 |
| `selectDictOptions` | JOIN 启用分类，仅返回启用项，按 sort/id 排序 | 沿用“管理查询含停用、业务查询过滤停用” |
| `V1__init_schema.sql` | `sys_dict_type`、`sys_dict_data`；字典删除为物理删除 | 使用 system 表名前缀、三项必备字段和审计列，采用逻辑删除 |

参考项目值记录的 `label/value/def/tone/remark` 在本方案中分别明确为 `dictLabel/dictValue/isDefault/dictTag/dictRemark`；分类备注另用dictTypeRemark，分组备注用dictCategoryRemark；数据库、Java 与 JSON 映射见第三节。参考项目成功响应和分页结构不作为 HermesX 的对外协议。

### 2.2 本项目组件清单

下表明确计划使用的现有组件及入口。`components/`路径均相对`apps/hrs-web/src/`；页面业务组件只组合这些已有封装，不直接复制参考工程或另起UI库。

| 组件 / 能力 | 当前入口 | 页面中的用途 |
| --- | --- | --- |
| AppPage | components/layout/AppPage.tsx | 页面顶层容器，组织顶部页头和下方左右分栏 |
| PageHeader | components/layout/PageLayout/PageHeader.tsx | 第一层标题/说明，rightSlot放新增分组、新增分类 |
| AnimCard | components/common/Card/AnimCard | 筛选和树表区域的现有卡片容器，与当前组织页一致 |
| HrsButton | components/basic/HrsButton | 新增、查询、重置、行内操作、保存及取消；图标按钮有可访问名称 |
| HrsInput | components/basic/HrsInput | 分类名称/编码筛选，分组/分类名称编码及字典标签/值输入 |
| HrsSelect | components/basic/HrsSelect | 状态筛选和 dictTag 选择 |
| DictCategoryTreeSelect | components/common/TreeSelect/DictCategoryTreeSelect | 分组表单的「上级分组」和分类表单的「所属分组」，支持按名称、编码或拼音搜索实际分组。从真实节点下新增分组时，上级固定为该节点。编辑时可选择「无上级」（提交 `parentId: 0`）或其他合法分组，候选排除当前分组及其子树 |
| Tree、TreeItemMenu | components/basic/Tree | 页头下方左侧分组树，支持展开、选择、禁用、键盘导航及节点“…”菜单，不分页 |
| Table：分类与字典值 | components/basic/Table | 右侧筛选下方的分类平铺表，以及抽屉内字典值平铺表 |
| Pagination | components/basic/Pagination | 由分类/字典值Table内部调用，保留默认统计；不额外手动挂载 |
| HrsDrawer | components/basic/Drawer | 打开某分类的字典值管理，顶部新增按钮靠右，下方表格和独立分页，无筛选器 |
| Modal | components/basic/Modal | 分组、分类、字典值编辑，以及删除确认 |
| ConfirmDialog | components/common/ConfirmDialog | 脏草稿放弃确认；确认期间编辑器 Modal 退出，避免遮罩层级遮挡 |
| HrsNumberField | components/basic/NumberField | 分组排序、字典值排序；不使用普通文本承载排序数值 |
| Switch | components/basic/Switch.tsx | 分类/字典值启停、默认值；分组表单不增加状态开关 |
| HrsTextArea | components/basic/HrsTextArea | dictCategoryRemark、dictTypeRemark、dictRemark三个备注字段 |
| Chip | components/basic/Chip | 启停状态、字典值dictTag样式预览；primary映射accent |
| Tooltip | components/basic/Tooltip.tsx | 仅备注列的全文提示，其他表格列及操作按钮不使用 |
| Loading | components/basic/Loading.tsx | 复用表格或局部区域的加载反馈，不替换整个页面布局 |
| EmptyState | components/basic/EmptyState | 成功无数据、筛选无结果等状态；优先复用Table现有空态 |
| showToast / dismissToast | components/basic/Toast | 页面查询/准备表单失败、操作结果的浮层提示与清理 |
| lucide-react图标 | 已有依赖，直接按需引入 | 新增、查询、重置、编辑、删除图标；不新增图标库 |

原生form/fieldset/label等元素只提供表单语义，布局使用Tailwind和现有主题token；不额外引入表单库，不新增专属global.scss规则。Tree负责层级选择，Table负责平铺分类和值表，Pagination不增加统计显隐开关；Drawer/Modal复用原有焦点管理。实际API、Hook、页面业务组件仍按第七节分层实现。

`DictCategoryTreeSelect` 的 `value` 和 `defaultValue` 传分组主键数组，单选取第一项，空数组表示未选。`onChange(categoryIds, currentCategory, categories)` 依次回传分组主键、本次新增的分组和全部选中分组（后两者移除 `children`）；选择虚拟「无上级」时主键为 `0`，`currentCategory` 与 `categories` 都不返回分组数据。

`DictCategoryTreeSelect` 和 `OrgTreeSelect` 共用 `components/common/TreeSelect/basicTreeSelect` 的表单外观、弹层和树交互。字典分组 Hook 优先使用调用方通过 `treeOption` 提供的分组快照，传入空数组表示没有候选分组。省略 `treeOption` 时由 Hook 查询分组树，并在弹层内提供失败重试。

<a id="sec-3"></a>

## 三、数据库表与字段枚举

### 3.1 所属、概念及关联

| 项目 | 约定 |
| --- | --- |
| 所属服务 / SQLite | hrs-system-service / 仓库根data/hrs_system.db，实际绝对路径通过HRS_SYSTEM_DB_URL指定 |
| 正式SQL | java/hrs-system-service/sql/hrs-system-service.sql，追加新段，不修改冻结历史 |
| 三表主键 | 均使用id，Java Long、JSON id；新增由数据库分配 |
| 分组树 | hrs_system_dict_category.parent_id → 本表id，根parent_id=0 |
| 分类所属分组 | hrs_system_dict_type.category_id → hrs_system_dict_category.id；一组多分类 |
| 字典值所属分类 | hrs_system_dict_data.dict_type_id → hrs_system_dict_type.id；一分类多值 |
| 当前归属 | 三表均有enterprise_id、organization_id、delete_flag；首期公共配置，归属为NULL，由服务端维护 |

分组可同时包含下级分组和分类；分类自身不是树节点，不设置parent_id。字典值不重复存储分组ID或分类编码，避免调整分组时出现冗余不一致。DTO不接受任意归属、删除及审计值，分类继承所属分组归属，字典值继承分类归属；首期均为NULL。多租户身份、唯一键和覆盖规则另行设计。

### 3.2 字典分组表：hrs_system_dict_category，13个字段

| 数据库字段 | 字段解释 | SQLite声明 | 可空 / 默认值 | 约束与来源 | Java / JSON |
| --- | --- | --- | --- | --- | --- |
| `id` | 分组主键 | INTEGER PRIMARY KEY AUTOINCREMENT | 非空，自动生成 | 正整数 | `id` |
| `parent_id` | 上级分组主键 | BIGINT | 非空，0 | 0为根，不得指向自身或后代 | `parentId` |
| `dict_category_name` | 分组名称 | VARCHAR(100) | 非空 | trim后1～100字符 | `dictCategoryName` |
| `dict_category_code` | 分组稳定编码 | VARCHAR(100) | 非空 | 全表唯一，创建后不可修改 | `dictCategoryCode` |
| `sort` | 同级分组顺序 | INT | 非空，0 | 0～2147483647，越小越靠前 | `sort` |
| `dict_category_remark` | 分组备注 | VARCHAR(500) | 可空，NULL | 最长500；空输入归一为NULL | `dictCategoryRemark` |
| `enterprise_id` | 所属企业元数据 | BIGINT | 可空，NULL | 非空时正整数；首期服务端维护NULL | `enterpriseId` |
| `organization_id` | 所属组织元数据 | BIGINT | 可空，NULL | 非空时正整数，不是当前记录主键 | `organizationId` |
| `delete_flag` | 逻辑删除标志 | TINYINT | 非空，0 | 仅0/1；查询排除1 | Entity deleteFlag，VO不返回 |
| `create_by` | 创建人 | VARCHAR(64) | 非空 | 可信管理身份，trim非空，最长64 | `createBy` |
| `update_by` | 最后更新人 | VARCHAR(64) | 非空 | 更新和删除时维护，最长64 | `updateBy` |
| `create_time` | 创建UTC时间 | DATETIME | 非空，CURRENT_TIMESTAMP | 服务端/数据库生成 | `createTime` |
| `update_time` | 最后更新UTC时间 | DATETIME | 非空，CURRENT_TIMESTAMP | UPDATE显式维护 | `updateTime` |

### 3.3 字典分类表：hrs_system_dict_type，13个字段

| 数据库字段 | 字段解释 | SQLite声明 | 可空 / 默认值 | 约束与来源 | Java / JSON |
| --- | --- | --- | --- | --- | --- |
| `id` | 分类主键 | INTEGER PRIMARY KEY AUTOINCREMENT | 非空，自动生成 | 正整数 | `id` |
| `category_id` | 所属分组主键 | BIGINT | 非空，无默认值 | 关联未删除分组id，不使用0表示未分组 | `categoryId` |
| `dict_type_name` | 分类名称 | VARCHAR(100) | 非空 | trim后1～100字符 | `dictTypeName` |
| `dict_type_code` | 分类稳定编码 | VARCHAR(100) | 非空 | 全表唯一，创建后不可改 | `dictTypeCode` |
| `status` | 分类启用状态 | TINYINT | 非空，1 | 仅0/1 | `status` |
| `dict_type_remark` | 分类备注 | VARCHAR(500) | 可空，NULL | 最长500；空输入归一为NULL | `dictTypeRemark` |
| `enterprise_id` | 所属企业元数据 | BIGINT | 可空，NULL | 非空时正整数；首期服务端维护NULL | `enterpriseId` |
| `organization_id` | 所属组织元数据 | BIGINT | 可空，NULL | 非空时正整数，不是当前记录主键 | `organizationId` |
| `delete_flag` | 逻辑删除标志 | TINYINT | 非空，0 | 仅0/1；查询排除1 | Entity deleteFlag，VO不返回 |
| `create_by` | 创建人 | VARCHAR(64) | 非空 | 可信管理身份，trim非空，最长64 | `createBy` |
| `update_by` | 最后更新人 | VARCHAR(64) | 非空 | 更新和删除时维护，最长64 | `updateBy` |
| `create_time` | 创建UTC时间 | DATETIME | 非空，CURRENT_TIMESTAMP | 服务端/数据库生成 | `createTime` |
| `update_time` | 最后更新UTC时间 | DATETIME | 非空，CURRENT_TIMESTAMP | UPDATE显式维护 | `updateTime` |

### 3.4 字典值表：hrs_system_dict_data，16个字段

| 数据库字段 | 字段解释 | SQLite 声明 | 可空 / 默认值 | 约束和来源 | Java / JSON |
| --- | --- | --- | --- | --- | --- |
| `id` | 字典值记录主键 | INTEGER PRIMARY KEY AUTOINCREMENT | 非空，数据库分配 | 正整数 | `id` |
| `dict_type_id` | 所属字典分类主键 | BIGINT | 非空 | 必须关联未删除分类；创建后不可移动到其他分类 | `dictTypeId` |
| `dict_label` | 页面显示的选项名称 | VARCHAR(100) | 非空 | trim 后 1～100 字符；明文，不作为 HTML 执行 | `dictLabel` |
| `dict_value` | 业务实际保存的稳定键值 | VARCHAR(100) | 非空 | trim 后 1～100 字符，保留前导 0；分类内唯一，创建后不可改 | `dictValue` |
| `sort` | 分类内显示顺序 | INT | 非空，0 | 整数 0～2147483647；越小越靠前 | `sort` |
| `status` | 字典值启用状态 | TINYINT | 非空，1 | 仅 0/1 | `status` |
| `dict_tag` | 标签样式 | VARCHAR(32) | 非空，default | 仅 default/primary/success/warning/danger | `dictTag` |
| `is_default` | 是否为该分类默认项 | TINYINT | 非空，0 | 数据库 0/1；停用项不得为默认；同分类最多一个未删除默认项 | `isDefault`：Boolean |
| `dict_remark` | 字典值补充说明 | VARCHAR(500) | 可空，NULL | 最长 500，空输入归一为 NULL | `dictRemark` |
| `enterprise_id` | 继承类型的企业归属 | BIGINT | 可空，NULL | 服务端继承并校验 | `enterpriseId` |
| `organization_id` | 继承类型的组织归属 | BIGINT | 可空，NULL | 服务端继承；不是字典分类或字典值主键 | `organizationId` |
| `delete_flag` | 逻辑删除标志 | TINYINT | 非空，0 | 仅 0/1 | Entity `deleteFlag`，VO 不返回 |
| `create_by` | 创建人 | VARCHAR(64) | 非空 | 服务端提供 | `createBy` |
| `update_by` | 最后更新人 | VARCHAR(64) | 非空 | 默认项切换涉及的记录也维护 | `updateBy` |
| `create_time` | 创建 UTC 时间 | DATETIME | 非空，CURRENT_TIMESTAMP | 由服务端/数据库生成 | `createTime` |
| `update_time` | 最后更新 UTC 时间 | DATETIME | 非空，CURRENT_TIMESTAMP | UPDATE 显式维护 | `updateTime` |

### 3.5 枚举、约束与索引

| 字段 | 取值与约定 |
| --- | --- |
| status | 1启用、0停用；只用于分类和字典值，分组不设status |
| delete_flag | 0正常、1逻辑删除；三表查询均排除已删除记录 |
| is_default | 数据库0/1，JSON布尔；同分类最多一个有效默认值，停用值不能设默认 |
| dict_tag / dictTag | default、primary、success、warning、danger；默认default |
| Chip展示映射 | default→default、primary→accent、success→success、warning→warning、danger→danger；不改通用组件 |

分组编码和分类编码采用 `^[a-z][a-z0-9_]{0,99}$`；编码创建后不可改，删除后仍保留唯一性。字典值dictValue为trim后1～100字符的字符串，保留前导0、区分大小写；不把数字形字符串转换为数值。备注字段分别为dict_category_remark、dict_type_remark、dict_remark，不再共用前两层的dictRemark。

| 索引 | 定义 / 作用 |
| --- | --- |
| uk_hrs_system_dict_category_code | UNIQUE(dict_category_code)，全表唯一 |
| idx_hrs_system_dict_category_parent | parent_id、delete_flag、sort、id；树读取与删除保护 |
| uk_hrs_system_dict_type_code | UNIQUE(dict_type_code)，全表唯一 |
| idx_hrs_system_dict_type_parent | category_id、delete_flag、status、id；分组下分类查询 |
| uk_hrs_system_dict_data_code | UNIQUE(dict_type_id,dict_value)，含已删除记录 |
| idx_hrs_system_dict_data_parent | dict_type_id、delete_flag、status、sort、id |
| uk_hrs_system_dict_data_default | UNIQUE(dict_type_id) WHERE delete_flag=0 AND is_default=1；CHECK同时要求默认值status=1 |

SQLite须用CHECK落实长度、非空白、数值整数及范围、0/1和标签枚举；VARCHAR声明本身不限制长度。Mapper显式映射列到属性。关联存在、归属一致、分组防环和删除保护由Service事务校验，唯一索引兜底并发；verify检查未删除分类关联有效分组、未删除字典值关联有效分类。归属NULL不表示任意租户可访问。

管理页自己的状态筛选和dictTag是固定协议枚举，不通过字典接口查询自身。三层显示名称和标签为管理员维护的文本，不作为HTML执行；操作文案支持简/繁/英，业务名称多语言表暂不设计。

<a id="sec-4"></a>

## 四、页面结构与交互

### 4.1 主页面：顶部页头，下方左树右侧筛选与表格

主页面最上方为 **PageHeader**，下方采用左右结构：**左侧分组树；右侧自上而下为单行筛选与查询按钮、分类表格、分页器**。分组树与右侧筛选区顶端对齐，筛选不横跨左侧树区域。

分组树列宽固定为240px，右侧分类区占用剩余宽度，最小480px；两列间距16px，窄屏仍保持左右结构并按需横向滚动。

主页面分组树、筛选器、分类表格三块区域分别使用现有AnimCard封装，统一卡片背景、边框和入场动画；筛选组件内部已有卡片，不再重复套壳。树卡片内部通过overflow-auto滚动，分类表格卡片采用flex纵向布局并包含Table内置分页；外部grid/div仅负责左右及上下排布，不另写卡片外观。

| 布局层级 | 内容 | 位置与交互 |
| --- | --- | --- |
| 第一层 | 页面标题、说明、新增分组、新增分类 | PageHeader占整行；两个新增按钮放rightSlot，靠右排列 |
| 下方左列 | 分组树 | 与右列筛选区顶端对齐，独立滚动；点分组改变右侧分类查询条件，不分页 |
| 下方右列顶部 | 分类名称、分类编码、启用状态；查询、重置 | 仅占右列，条件与按钮单行排列，查询、重置靠右 |
| 下方右列主体 | 分类表格 | 位于筛选下方，表体独立滚动 |
| 下方右列底部 | 分类分页统计与翻页控件 | 紧接分类表格并保持可见；左列不放分页 |

```text
┌ PageHeader：数据字典 ─────────────────────────────────── [新增分组] [新增分类] ┐
│ 维护分组、分类和字典值                                                        │
├ 左侧分组树 ─────────────┬ 右侧分类区 ─────────────────────────────────────────┤
│ 全部分组               │ 名称[输入] 编码[输入] 状态[全部▼]  [查询] [重置]   │
│ ▾ 系统管理             ├─────────────────────────────────────────────────────┤
│   ▾ 组织人事           │ 分类名称│分类编码│备注│创建时间│状态│操作          │
│     ├ 组织档案         │ 组织性质│…       │…   │…       │启用│✎  ♜         │
│     └ 审批流程         │ 组织类型│…       │…   │…       │启用│✎  ♜         │
│   ├ 用户与账号         │                                                     │
│   └ 消息通知           │                                                     │
│ ▾ 证券投研             │                                                     │
│ 树区域独立滚动         │ 表格区域独立滚动                                    │
│                        ├─────────────────────────────────────────────────────┤
│                        │ 显示X–Y/共N条                   上一页 1 下一页    │
└────────────────────────┴─────────────────────────────────────────────────────┘
```

分类分页复用右侧Table的pagination配置，由组件现有分页栏渲染，不在外部重复创建第二个Pagination；右列采用flex纵向布局，通过fillHeight和容器min-h-0保持表体滚动、分页固定在分类列底部。右侧筛选控件和查询/重置保持单行，图标按钮以实际Pencil/Trash2为准。

窄屏仍保持左树右表，不将筛选拆成两行或让树移动到页头侧面；筛选控件区、树表内容按需横向滚动，查询/重置按钮保持可见。页面业务布局采用Tailwind，不修改全局Shell。

分组树使用components/DictCategoryTree/dictCategoryTree.tsx中的DictCategoryTree业务组件，底层复用本仓basic/Tree（HeroUI Pro FileTree）。业务组件及src/components/common/DictCategoryTree/hooks/useDictTree.ts闭环负责分组请求、加载、字段适配、首根默认展开、选择、节点菜单、管理弹窗及写入后刷新；组件直接引入即可使用。管理页面只接收选择与数据通知，继续负责分类/字典值；分组新增入口位于树内，分组快照用于分类表单候选项，页面不再请求或写入分组。节点默认只展示名称，鼠标移入时出现“…”图标；键盘聚焦和菜单打开时入口保持可见，触屏常显。菜单不改变分组选择，删除仍需业务确认。GET一次返回完整分组树，展开不请求。接口一级有多个节点时，前端增加ID=0的“全部”虚拟根并默认展开，同时默认展开第一个真实根分组；只有一个一级节点时直接展示该节点，空树不增加虚拟节点。更深层分组与其他真实根分组初始折叠；用户仍可手动展开或收起，同结构数据刷新不强制重置手动展开；单根/多根互转时重新初始化展开。原“全部分组”按钮移除，点击“全部”虚拟根清除分组筛选；“全部”节点悬停显示“…”菜单，仅提供“新增分组”，打开现有新增表单，提交parentId=0创建真实一级分组；菜单不改变当前筛选。虚拟节点自身不提供编辑、删除，不进入接口数据或分类选项。顶部常驻“新增分组”按钮移除，多根通过“全部”菜单新增一级分组，单根通过真实根菜单“新增一级分组”，空树通过“创建首个分组”进入；菜单“新增下级”预填所属节点为上级。编辑可调整上级，候选排除自身和后代，最多16层，祖先关系通过parent_id遍历计算。页头“新增分类”打开表单，必须选择有效分组，可预填当前选中分组；未选中具体分组时不伪造categoryId。

默认查询全部分类，顶层dictCategoryCode为空字符串；点击“全部”也清空该编码。选中分组时发送该节点的dictCategoryCode，与filterList同级，查询该分组自身及所有层级后代分组下的分类；父分组自身没有分类时也必须返回后代分类。filterList只承载分类名称、分类编码、状态等筛选，不再追加categoryId。分组名称过滤（如实现）仅作用于树、保留祖先作为展示上下文，不混入分类名称条件。切换分组重置分类页码，重复点击当前节点保持选择与当前分页，不重复通知或查询，不因取消选中而误查全部；只有点击“全部”或当前分组被删除/失效才清空编码。筛选重置保留选中分组；分组修改后刷新树，选中节点已删除则回到全部分组。

分类名称可点击进入字典值抽屉；分类表操作栏从左到右为“字典数据、编辑、删除”三个图标按钮，字典数据使用ListOrdered，与点击名称共用抽屉入口。字典值表仍保留编辑、删除两个按钮。按钮沿用组织管理的ghost样式与xxs尺寸，保留aria-label，不显示按钮文字或Tooltip。不提供手动刷新、导入导出或视图切换。查询失败使用全局Toast，不增加占据纵向空间的页面错误横条；详情/新增/编辑/删除弹窗及字典值抽屉均不属于主页面常驻布局。

分组数据首次加载后展开所有含下级的节点，便于直接查看层级；用户随后可自行收起或展开，不因筛选、翻页重新重置展开状态。

树节点默认文字沿用Table单元格的text-xs字号与text-foreground-dim颜色，保留树的选中和焦点反馈。

TreeItemMenu的触发按钮、下拉容器和普通菜单项同样使用text-xs与text-foreground-dim，删除菜单项仅保留危险色差异；图标继承对应文字颜色。

| 主表列头 | 数据库字段 | JSON 字段 | 展示 / 操作 |
| --- | --- | --- | --- |
| 分类名称 | dict_type_name | dictTypeName | 点击打开该分类的字典值抽屉 |
| 分类编码 | dict_type_code | dictTypeCode | 纯文本，可复制；不作为标签显示 |
| 状态 | status | status | Chip 显示启用/停用 |
| 备注 | dict_type_remark | dictTypeRemark | 空值“—”，长文本 Tooltip |
| 创建时间 | create_time | createTime | 使用本项目现有时间格式化工具 |
| 操作 | 无 | 当前行 id | 字典值、编辑、删除；图标按钮必须有可访问名称 |

分类表列顺序固定为**名称、编码、状态、备注、创建时间、操作**；分类表及字典值表的所有表头、单元格居中，操作图标组也居中，名称列通过Table的fixed="left"固定在左侧，操作列通过fixed="right"固定在右侧。分类列宽按下表分配，备注列最小宽度加大到280px；窄屏受最小宽度约束时使用现有表格横向滚动；长名称、编码和备注截断显示，仅备注列使用Tooltip查看全文，时间不换行。

| 列 | 默认宽度比例 | 最小宽度 |
| --- | --- | --- |
| 名称（左侧固定） | 22% | 220px |
| 编码 | 22% | 220px |
| 状态 | 7% | 80px |
| 备注 | 24% | 280px |
| 创建时间 | 15% | 168px |
| 操作（右侧固定） | 10% | 112px |

| 筛选条件 | filterList 字段 | 操作符 / 值 | 取舍 |
| --- | --- | --- | --- |
| 分类名称 | dictTypeName | LIKE / 字符串 | 只查名称，不用综合 keyword/mainSearch |
| 分类编码 | dictTypeCode | LIKE / 字符串 | 单独筛选，便于定位业务引用 |
| 启用状态 | status | EQUAL / 数字 0 或 1 | “全部”不生成条件，0 不能被当空值 |

条件按 AND 组合；未填写不发送，默认 `filterList=[]`。首次加载及筛选重置为第 1 页，分类和值建议 pageSize=20，采用 common 默认；接口允许 1～100。分类按 id 倒序稳定排列，项按 sort、id 升序。点击查询才提交筛选，不随每个输入字符请求。

### 4.2 字典值抽屉

```text
                                  ┌ 组织性质 / dt_organization_nature ─── × ┐
                                  │                       [＋新增字典值] │
                                  ├─────────────────────────────────────┤
                                  │ 标签 │ 键值 │ 排序 │ 默认 │ 状态 │操作│
                                  │ 示例A│ a    │ 0    │ 否   │ 启用 │编辑 删除│
                                  │ 示例B│ b    │ 10   │ 是   │ 启用 │编辑 删除│
                                  ├─────────────────────────────────────┤
                                  │ 分页统计        上一页 1 2 下一页   │
                                  └─────────────────────────────────────┘
```

| 字典值列头 | 数据库字段 | JSON 字段 | 产品取舍 |
| --- | --- | --- | --- |
| 标签 | dict_label、dict_tag | dictLabel、dictTag | 以 Chip 预览标签样式 |
| 键值 | dict_value | dictValue | 明确这是业务存储值，保留字符串和前导 0 |
| 排序 | sort | sort | 数字列，按服务端顺序显示 |
| 默认 | is_default | isDefault | 是/否，不只靠颜色表达 |
| 状态 | status | status | 停用数据也展示，便于重新启用 |
| 操作 | 无 | 当前项 id | 编辑、删除；启停和默认设置合并在编辑表单 |

字典值表的排序、默认、状态和操作列采用固定宽度，名称与键值按 5:4 分配剩余空间，最小宽度分别为 220px 和 170px。空间不足时可横向滚动。

备注及审计信息放编辑弹窗，不额外挤占抽屉表格列。抽屉不提供名称、键值、状态筛选或查询/重置按钮，顶部只保留靠右的“新增字典值”。Hook不维护字典值筛选状态，请求仅发送所属分类的 `dictTypeId EQUAL` 必需条件；用户不能在抽屉内切换项归属。服务端列表接口的过滤契约仍可供其他调用方使用。

打开抽屉才请求该分类的字典值，不预加载全部分类的全部数据。关闭后重新打开、切换分类、翻页或增删改后刷新时获取新数据；重新打开及切换分类回到第一页。请求代次绑定分类 ID，迟到的前一分类结果不得覆盖当前抽屉。分类主表与抽屉分页互相独立。

分类与字典值两张管理表都是真正的服务端平铺分页，不使用组织树的根节点计数规则，不做前端二次 slice。业务下拉接口返回该分类全部有效选项，不复用管理分页结果，也不静默截取第一页；今后若出现大量字典值，再单独设计搜索分页选择器。

<a id="sec-5"></a>

## 五、表单及业务规则

### 5.1 表单内容

| 表单 | 字段 | 校验与交互 |
| --- | --- | --- |
| 分组新增 | parentId、dictCategoryName、dictCategoryCode、sort、dictCategoryRemark | 名称必填，默认排序 0；编码按名称自动生成 `dc_` 前缀值，可改；备注使用 HrsTextArea |
| 分类新增 | categoryId、dictTypeName、dictTypeCode、status、dictTypeRemark | 名称必填，默认启用；编码按名称自动生成 `dt_` 前缀值，可改；编码唯一；备注使用 HrsTextArea |
| 分类编辑 | id + 完整分类字段 | 分类编码只读，服务端发现变更返回冲突，不能只在 UI 禁用 |
| 字典值新增 | dictTypeId、dictLabel、dictValue、sort、status、dictTag、isDefault、dictRemark | 所属分类只读；标签和值必填，值为字符串；排序默认 0，dictTag 默认 default，isDefault 默认 false |
| 字典值编辑 | id + 完整字典值字段 | dictTypeId、dictValue 只读并由服务端校验；允许改标签、排序、样式、默认和状态 |
| 删除分类 / 项 | id | 独立确认弹窗，说明具体名称；不能使用 URL 末尾 ID 进行写操作 |

可选备注清空提交 NULL，不能用 COALESCE 把“用户要清空”误作“不修改”。完整更新 DTO 不接收审计、删除或任意归属参数。编辑前读取详情，不直接拿可能过期的表格行作为最终表单详情。

### 5.2 分组维护与稳定编码

分组是独立目录实体；新增下级、编辑名称/备注/顺序、移动和删除均由分组Service处理。分组删除前检查未删除下级分组及分类，有关联拒绝，不级联删分类或值；分组编码创建后不可变。分类允许调整categoryId，必须指向有效分组，保持归属一致，并保留自身id、dictTypeCode及字典值关联。分组移动通过parent_id遍历检查自身/后代、防环及移动后整棵子树的深度，校验通过后只更新当前分组的parent_id和审计字段，不批量改写后代；事务失败整体回滚；分类新增与分组删除须按同一分组串行，避免关联悬空。

稳定编码由名称生成：表单在名称失焦时请求 `POST /api/system/dict-code/get-translation-code`，服务端优先调用百度翻译开放平台（源语言 auto、目标语言 en），把译文整理为英文驼峰后转成小写下划线；翻译或解析异常时用本地 TinyPinyin 兜底转拼音再整理。接口只返回不带业务前缀的编码主体，如 `organization_profile` / `org_nature`；前端输入框把 `dc_` / `dt_` 作为只读提示、提交时拼成 `dc_organization_profile` / `dt_org_nature`，服务端写入前再校验一次，缺少前缀时自动补齐。写入 DTO 允许带或不带前缀，规范化后统一按 `^(?:dc|dt)_[a-z][a-z0-9_]{0,95}$` 落库。用户手改过编码后，名称再变化不覆盖其输入；编辑态编码整体只读，提交时保持原值。百度 appid/secret 走配置项，未配置或调用失败只降级为拼音，不阻塞表单保存。

### 5.3 稳定编码与逻辑删除

| 规则 | 具体处理 |
| --- | --- |
| 分类编码 / 项键值不可变 | 新建后不能随意重命名；业务可能保存或引用这些值。更改业务含义需专门的数据迁移，不通过普通编辑偷偷改 |
| 标签可修改 | 改显示文字不改业务保存值；组织等页面重新获取选项后显示新标签 |
| 删除方式 | 更新 delete_flag=1、update_by、update_time；不物理删除 |
| 删除分类前保护 | 有任一未删除项即拒绝，包括停用项；不自动级联删除 |
| 删除项前保护 | 已接入的本服务业务引用须校验；组织 nature/type 接入后，有未删除组织引用时拒绝删对应项 |
| 引用检查边界 | 不能声称自动发现所有服务所有字段的引用；未来新增使用方必须明确保留/停用/删除规则，跨服务通过接口协作 |
| 删除后复用 | 不复用已删除分类编码或该分类内已删除项键值，保留历史语义；本期不提供恢复入口 |
| 停用 | 可重新启用；已有关联值不清空，不修改组织状态或组织数据 |

若分类无未删除项，但组织中还残留该已知字典的非空历史值，组织接入阶段仍应阻止删除对应分类并返回明确冲突。无跨服务“通用引用扫描器”，不为此引入复杂注册平台。

### 5.4 管理查询和业务选项的不同

| 状态 | 管理分类/值列表及详情 | 业务 get-dict-options |
| --- | --- | --- |
| 分类启用，项启用，均未删除 | 可见 | 返回该项 |
| 分类启用，项停用 | 可见，允许重新启用 | 不返回该项 |
| 分类停用，项仍启用 | 分类及字典值都可管理 | 返回 `state: "disabled"` 和空选项 |
| 分类不存在 / 已删除 | 对应分类操作 404 | 404，不能假装成功空字典 |
| 项已删除 | 不返回该项 | 不返回该项 |

停用分类不级联改写项状态，重新启用后恢复其启用项；可在停用分类下维护项，便于准备配置。状态是配置有效性，不代替用户授权。

### 5.5 默认项事务

同分类可以没有默认项；设置新的默认项时，在同一事务内取消原默认并保存新默认，失败则整体回滚，不能出现两个默认项或先清空后保存失败。

```mermaid
flowchart TD
    A["保存字典值"] --> B["校验分类存在、归属及稳定标识"]
    B --> C{"status=0 且 isDefault=true?"}
    C -->|是| E["400 参数错误；前端停用时应先取消默认"]
    C -->|否| D{"isDefault=true?"}
    D -->|是| F["事务内取消同分类旧默认并维护审计"]
    D -->|否| G["保存当前项"]
    F --> G
    G --> H["唯一索引兜底；提交后返回 common 响应"]
    G -->|失败| I["回滚整个事务，保留原配置"]
```

UI 将字典值设为停用时同步把 isDefault 设为 false；服务端拒绝显式矛盾的请求，不静默改写其含义。删除默认项时同事务清除默认标记。分类停用保留项的默认配置，但业务选项不返回任何项。

默认标记只是业务表单可选用的初始化建议，不自动修改历史记录，不作为筛选默认条件。组织表单首期继续保持未选择，不擅自选中默认项；具体业务决定启用默认时，也只能作用于首次新增且未编辑的字段。

<a id="sec-6"></a>

## 六、服务端接口契约

### 6.1 命名、方法与参考项目对比

采用三个单数业务分组 `/api/system/dict-category`（分组）、 `/api/system/dict-type`、`/api/system/dict-data`；路径单词间使用连字符。列表查询、新增、编辑、删除均为 POST；详情和按编码取选项为 GET。与组织接口一样，**编辑和删除 URL 不带 ID，ID 放 JSON body**。

| 接口名称 | 方法 | HermesX 目标路径 | 参考工程路径 / 方法 |
| --- | --- | --- | --- |
| 分组树 | GET | `/api/system/dict-category/get-dict-category-tree` | 参考工程无独立分组树 |
| 分组详情 | GET | `/api/system/dict-category/detail-dict-category/{id}` | 参考工程无对应接口 |
| 新增分组 | POST | `/api/system/dict-category/add-dict-category` | 参考工程无对应接口 |
| 编辑/移动分组 | POST | `/api/system/dict-category/edit-dict-category` | 参考工程无对应接口 |
| 删除分组 | POST | `/api/system/dict-category/delete-dict-category` | 参考工程无对应接口 |
| 分类分页列表 | POST | `/api/system/dict-type/list-dict-type` | GET `/api/system/dict/types` |
| 分类详情 | GET | `/api/system/dict-type/detail-dict-type/{id}` | 页面主要复用行数据，无对应独立详情 |
| 新增分类 | POST | `/api/system/dict-type/add-dict-type` | POST `/api/system/dict/types` |
| 编辑分类，含启停 | POST | `/api/system/dict-type/edit-dict-type` | PUT `/api/system/dict/types/{id}` |
| 删除分类 | POST | `/api/system/dict-type/delete-dict-type` | DELETE `/api/system/dict/types/{id}` |
| 字典值分页列表 | POST | `/api/system/dict-data/list-dict-data` | GET `/api/system/dict/data/{dictType}`，返回全量数组 |
| 字典值详情 | GET | `/api/system/dict-data/detail-dict-data/{id}` | 页面主要复用行数据，无对应独立详情 |
| 新增字典值 | POST | `/api/system/dict-data/add-dict-data` | POST `/api/system/dict/data` |
| 编辑字典值，含启停/默认 | POST | `/api/system/dict-data/edit-dict-data` | PUT `/api/system/dict/data/{id}` |
| 删除字典值 | POST | `/api/system/dict-data/delete-dict-data` | DELETE `/api/system/dict/data/{id}` |
| 业务选项查询 | GET | `/api/system/dict-type/get-dict-options/{dictTypeCode}` | GET `/api/system/dict/options/{dictType}` |
| 批量业务选项查询 | POST | `/api/system/dict-type/get-dict-options-batch` | 请求体 `dictCodes` 为分类编码数组，响应 `resultData` 为选项组数组 |
| 翻译编码 | POST | `/api/system/dict-code/get-translation-code` | 参考工程无对应接口 |

不新增 CSRF 接口，复用已有 GET `/api/system/users/csrf`，由本机开发代理按既有规则调用；正式认证仍另行建设。上述17个路径已在代码注册；不保留参考工程路径作为兼容入口。

### 6.2 全部接口共用响应

**上表 17 个接口的成功及 Java 生成的失败响应，全部使用 common 的 `resultCode、resultMsg、resultData`。** 分页/详情/数组均只能放在 resultData 内。成功码是字符串 `"200"`，不能拼错为 resaultCode/resaultMsg。

| 操作 | HTTP 成功状态 | resultData |
| --- | --- | --- |
| 分类 / 值分页 | 200 | `ListPageVO<DictTypeVO/DictDataVO>`：list、total、pages、pageNum、pageSize |
| 详情 / 编辑 | 200 | 对应完整 VO |
| 新增 | 201 | 对应完整 VO；Location 指向详情地址，body 的 resultCode 仍为 "200" |
| 删除 | 200 | true；不使用 204 空体 |
| 业务选项 | 200 | `DictOptionsVO`：dictTypeCode、dictTypeName、state、options |

分类 VO 包含第三节字段映射后的全部字段，排除 deleteFlag。字典值 VO 同样排除 deleteFlag；不重复存储 dictTypeCode 编码，由 dictTypeId 关联分类。统一使用 camelCase JSON；分页 total 是该列表的记录数，不是组织根数；空结果 pages=0。

### 6.3 分页请求与条件白名单

| 顶层字段 | 类型 | 必填 / 默认 | 规则 |
| --- | --- | --- | --- |
| pageNum | Integer | 可省略，1 | ≥1 |
| pageSize | Integer | 可省略，20 | 1～100；前端不得私自拉大并代替服务端分页 |
| dictCategoryCode | String | 分类分页可省略，空字符串 | 与filterList同级；null、空字符串、纯空白或未传表示查询全部分组；非空编码限定该分组自身及所有后代分组，不存在或已删除返回404；字典值分页不接收此字段 |
| filterList | FilterConditionDTO[] | 可省略，[] | fieldName / comparison / fieldValue；未知或重复条件、错误类型、空字符串等返回参数错误 |

分类列表filterList白名单为dictTypeName LIKE、dictTypeCode LIKE、status EQUAL；categoryId不再作为列表条件，分组通过顶层dictCategoryCode传入。字典值列表白名单为 **必需的 dictTypeId EQUAL**、dictLabel LIKE、dictValue LIKE、status EQUAL。ID 为正整数，状态为数字 0/1；没有keyword/mainSearch；分类列表专用DictTypeQueryDTO增加dictCategoryCode，common PageQueryDTO不包含分组业务字段。新增和编辑分类仍用categoryId保存归属，不修改表结构。

```json
{
  "pageNum": 1,
  "pageSize": 20,
  "dictCategoryCode": "dc_organization",
  "filterList": [
    { "fieldName": "dictTypeName", "comparison": "LIKE", "fieldValue": "组织" },
    { "fieldName": "status", "comparison": "EQUAL", "fieldValue": 1 }
  ]
}
```

```json
{
  "pageNum": 1,
  "pageSize": 20,
  "filterList": [
    { "fieldName": "dictTypeId", "comparison": "EQUAL", "fieldValue": 1 },
    { "fieldName": "dictLabel", "comparison": "LIKE", "fieldValue": "示例" }
  ]
}
```

缺失字典值所属分类条件返回 400；指定分类不存在返回 404，不返回其他分类的数据。查询参数只映射预定义列与操作符，SQL 使用 `#{}` 绑定，不把 fieldName/fieldValue 原样拼成 SQL；LIKE 按普通包含文本处理，转义输入的 `%`、`_` 等模式字符。

分组范围由Java解析dictCategoryCode后交给Mapper处理。Mapper通过parent_id递归获取本组及所有未删除后代，count与page共用同一范围，并在此范围内叠加filterList条件，再统计与分页。不会把兄弟分组或其他根分组的分类混入；逻辑删除的分类不返回。分组移动后按最新parent_id关系查询，不缓存子树范围。前端只发送选中编码，不自行枚举子节点或聚合分页结果。

### 6.4 分组接口与写入请求完整字段

分组树无必填参数，返回 `RestResult<List<DictCategoryVO>>`；每个节点包含第三节分组字段映射（不含deleteFlag）和children数组，叶节点children=[]。根parentId=0，按sort、id升序，管理树保留所有未删除分组。详情返回同一VO（含children=[]，子孙由树接口获取），不存在404。新增201、编辑200均返回分组VO，删除200/true；失败仍由common包装。

| 分组写接口 | 请求体 |
| --- | --- |
| add-dict-category | parentId、dictCategoryName、dictCategoryCode、sort、dictCategoryRemark |
| edit-dict-category | id + 上述全部字段；dictCategoryCode必须与原值相同 |
| delete-dict-category | id |

根parentId=0，sort默认0；空备注传NULL。分组详情/删除/编辑中的id只表示分组主键。分组没有status，不得向其表单或响应额外加入启停。新增分组编码重复409/DICT_CATEGORY_EXISTS，不存在404/DICT_CATEGORY_NOT_FOUND；下级分组存在时409/DICT_CATEGORY_HAS_CHILDREN，关联分类存在时409/DICT_CATEGORY_IN_USE。移动防环复用已有INVALID_PARENT，深度限制复用已有TREE_TOO_DEEP；不再设置祖先路径长度限制。

分类与字典值的写入字段如下：

| 接口 | 请求体字段 | 说明 |
| --- | --- | --- |
| add-dict-type | categoryId、dictTypeName、dictTypeCode、status、dictTypeRemark | 五字段完整提交，不传 id |
| edit-dict-type | id、categoryId、dictTypeName、dictTypeCode、status、dictTypeRemark | id 是分类主键；dictTypeCode 必须与原值一致 |
| delete-dict-type | id | 仅分类主键 |
| add-dict-data | dictTypeId、dictLabel、dictValue、sort、status、dictTag、isDefault、dictRemark | 不传项 id |
| edit-dict-data | id + 上一行全部字段 | id 是项主键；dictTypeId 和 dictValue 必须与原值一致 |
| delete-dict-data | id | 仅项主键 |

三类详情路径参数 id 是各自记录主键。所有 ID 在 Java 使用 Long，前端使用 Number.isSafeInteger 校验；不得静默舍入超出 JS 安全整数的响应，后续需要时统一设计字符串 ID。文本最大长度、状态枚举等按第三节执行，完整提交不意味着可覆盖归属和审计字段。

```json
{
  "categoryId": 1,
  "dictTypeName": "组织性质",
  "dictTypeCode": "dt_organization_nature",
  "status": 1,
  "dictTypeRemark": "组织性质下拉选项；具体字典值待业务确认"
}
```

以下新增项请求仅说明协议，不代表业务已确定使用 `example_a`：

```json
{
  "dictTypeId": 1,
  "dictLabel": "示例性质 A",
  "dictValue": "example_a",
  "sort": 0,
  "status": 1,
  "dictTag": "default",
  "isDefault": false,
  "dictRemark": null
}
```

编辑在对应请求基础上增加 id；删除请求统一为 `{"id": 11}`。分类删除的 id 不能误用项 id，项请求中的 dictTypeId 不能代替本项 id。

分组与分类编码必须是 `dc_` / `dt_` 前缀加小写主体；写入 DTO 允许带或不带前缀，服务端写入前补齐缺失前缀后按 `^(?:dc|dt)_[a-z][a-z0-9_]{0,95}$` 校验。编辑请求沿用原编码，不因只读控件而跳过校验。翻译编码接口请求如下：

```json
{ "kind": "type", "name": "组织性质" }
```

```json
{ "resultCode": "200", "resultMsg": "操作成功。", "resultData": "organization_nature" }
```

kind 只接受 category/type；name 最长 100 字符。接口只返回不带业务前缀的编码主体，前端提交时拼接 `dc_` / `dt_`，服务端再做一次兜底校验。翻译服务不可用时返回拼音兜底结果而不是报错，最终编码由用户确认或手工修改后随写入请求提交。

### 6.5 响应示例

以下为字典值分页完整示例；分类分页使用相同外壳，list 替换为 DictTypeVO。

```json
{
  "resultCode": "200",
  "resultMsg": "操作成功。",
  "resultData": {
    "list": [
      {
        "id": 11,
        "dictTypeId": 1,
        "dictLabel": "示例性质 A",
        "dictValue": "example_a",
        "sort": 0,
        "status": 1,
        "dictTag": "default",
        "isDefault": false,
        "dictRemark": null,
        "enterpriseId": null,
        "organizationId": null,
        "createBy": "<服务端操作者>",
        "updateBy": "<服务端操作者>",
        "createTime": "2026-11-26 00:00:00",
        "updateTime": "2026-11-26 00:00:00"
      }
    ],
    "total": 1,
    "pages": 1,
    "pageNum": 1,
    "pageSize": 20
  }
}
```

```json
{
  "resultCode": "200",
  "resultMsg": "操作成功。",
  "resultData": {
    "dictTypeCode": "dt_organization_nature",
    "dictTypeName": "组织性质",
    "state": "ready",
    "options": [
      { "dictLabel": "示例性质 A", "dictValue": "example_a", "sort": 0, "dictTag": "default", "isDefault": false }
    ]
  }
}
```

业务选项不包含审计、归属、删除标记及管理操作权限。分类停用返回 `disabled`，已启用但无有效选项返回 `empty`，有有效选项返回 `ready`。单查分类不存在时返回 HTTP 404。业务选项不返回停用项，由 Java 过滤。

| 其他结果 | 完整响应结构 |
| --- | --- |
| 空分页 | `{"resultCode":"200","resultMsg":"操作成功。","resultData":{"list":[],"total":0,"pages":0,"pageNum":1,"pageSize":20}}` |
| 删除成功 | `{"resultCode":"200","resultMsg":"操作成功。","resultData":true}` |
| 业务失败示例 | `{"resultCode":"DICT_TYPE_HAS_DATA","resultMsg":"字典分类仍存在字典值，不能删除。","resultData":null}` |

### 6.6 业务码与维护位置

| HTTP | 结果码 | 场景 |
| --- | --- | --- |
| 400 | common `INVALID_REQUEST` | 参数、条件、格式、状态或停用且默认等组合错误 |
| 401 / 403 | common `UNAUTHENTICATED`、`FORBIDDEN`、`CSRF_INVALID` | 沿用现有身份及请求校验 |
| 404 | `DICT_CATEGORY_NOT_FOUND` | 分组不存在或已删除 |
| 409 | `DICT_CATEGORY_EXISTS` | 分组编码已存在 |
| 409 | `DICT_CATEGORY_HAS_CHILDREN` | 分组仍有下级分组 |
| 409 | `DICT_CATEGORY_IN_USE` | 分组仍有关联分类 |
| 404 | `DICT_TYPE_NOT_FOUND` / `DICT_DATA_NOT_FOUND` | 分类 / 值不存在或已删除 |
| 409 | `DICT_TYPE_EXISTS` | 分类编码已存在，包括保留的已删除编码 |
| 409 | `DICT_VALUE_EXISTS` | 分类内键值已存在，包括已删除项 |
| 409 | `DICT_TYPE_HAS_DATA` | 分类下仍有未删除项 |
| 409 | `DICT_DATA_IN_USE` | 已接入的本服务业务仍引用此项；分类残留引用亦须明确处理 |
| 409 | `DICT_IDENTITY_IMMUTABLE` | 修改分类编码、项归属或项键值 |
| 400 | `DICT_VALUE_UNAVAILABLE` | 组织接入后，新增/变更提交了无效或停用选项 |
| 503 / 500 | common `DATABASE_UNAVAILABLE` / `INTERNAL_ERROR` | 复用现有异常映射，不暴露 SQL、堆栈或凭据 |

新增业务码集中放在 `java/hrs-system-service/pojo/src/main/java/hermesx/system/enums/SystemResultCodeEnum.java`；common 只保留通用码。业务冲突继承现有 `ManagementException` 处理方式；数据库唯一冲突按具体字典操作准确映射，不能捕获所有数据库异常都当“重复”。前端依据 resultCode 映射三语提示，resultMsg 用作安全的后备展示。

<a id="sec-7"></a>

## 七、前端代码分层

### 7.1 目标目录

以下为当前实际实现目录；既有共享能力继续复用。分组树通过 `useDictTree` 管理分组请求和独立编辑弹窗，`useDictManagement` 管理分类与字典值分页及其表单。

```text
apps/hrs-web/src/
├── api/system/dictionary.ts
├── api/__tests__/dictionaryApi.test.ts
├── types/systemDictionary.ts
├── hooks/
│   ├── useDictManagement.ts
│   ├── useDictOptions.ts
│   └── __tests__/useDictManagement.test.tsx
├── components/common/DictCategoryTree/
│   ├── index.ts
│   ├── dictCategoryTree.tsx
│   ├── dictCategoryTree.types.ts
│   ├── dictCategoryEditorDialog.tsx
│   ├── dictCategoryMessages.ts
│   ├── dictTreeSearch.ts
│   ├── hooks/useDictTree.ts
│   └── README.md
├── pages/SystemMode/dictManagementPage/
│   ├── dictManagementPage.tsx
│   └── components/dictEditorDialog.tsx
├── utils/
│   ├── dictFields.ts
│   └── dictMsgMapper.ts
├── components/basic/Tree/
├── router/manifest.ts
└── i18n/uiText-{zh,zh-Hant,en}/（component、page、column、nav 分片）
```

类型契约包括 `DictCategoryDef`、对应分组WriteDef与树children、`DictTypeDef`、`DictDataDef`、对应 Write/Search/Page Def、`DictOptionsDef`；React 组件入参用 `Props`。类型文件不依赖组件、Hook、Store 或工具。只有页面使用的条件构造函数就近放页面 utils；业务方选项映射在 `useDictOptions` 内或就近纯函数完成，不反向依赖管理页面。

| 层 | 负责 | 不负责 |
| --- | --- | --- |
| 页面 | 组合布局，挂载对话框，统一 Toast | 不直接发请求、不拼 SQL、不处理默认项事务 |
| 业务组件 | 展示数据、维护表单草稿，新增时按名称请求编码草稿 | 通过专用 Hook 提交分组写入 |
| useDictTree（DictCategoryTree/hooks） | 分组树唯一请求与写入入口，内部状态、详情、弹窗操作、刷新、通知 | 不处理分类和字典值接口 |
| useDictManagement | 分类/字典值请求、页码、筛选、写入，消费分组快照生成候选项 | 不请求或写入分组，不管理全局路由或登录 |
| useDictManagement：字典值部分 | 选中分类、抽屉请求竞争、项表单/删除流程 | 不把分类页码与项页码共用 |
| useDictOptions | 获取有效选项并适配 HrsSelect 的 value/label | 不从管理列表第一页生成下拉选项 |
| API | apiClient请求、common解包、列表/详情/选项契约校验 | 不弹多份 Toast，不创建另一套 Axios 实例 |
| utils / types | 纯计算 / 共享契约 | 不做 IO、不依赖页面或 Store |

命名使用业务语义，例如 `dictTypeTableData`、`dictDataSearchDraftData`、`isDictDataFetchingState`、`openDictDataDrawerFn`、`submitDictTypeFormFn`；不使用孤立的 state、key、loading、open、close、list 等作为主要业务状态或操作名。协议的 list/id 等既定字段不因此改名。

### 7.2 调用流程与异步处理

```mermaid
flowchart TD
    P["DictManagementPage"] --> GV["DictCategoryTree"]
    GV --> GH["useDictTree：分组查询和写入"]
    GV -->|选中分组与快照| H["useDictManagement"]
    P --> H
    GH --> A["dictionaryApi：common解包与校验"]
    H --> A
    P --> D["DictDataDrawer"]
    D --> DH["useDictManagement：绑定dictTypeId的值请求"]
    DH --> A
    A --> T["POST list-dict-type / list-dict-data"]
    T --> J["Java返回common分页"]
    J --> H
    J --> DH
    H --> TB["分类Table + Pagination"]
    DH --> DB["字典值Table + Pagination"]
```

| 场景 | 处理约定 |
| --- | --- |
| 快速查询 / 翻页 / 切分类 | 使用请求代次或取消机制，旧请求不覆盖新结果、页码和错误 |
| 打开/关闭编辑 | 获取详情后再展示草稿；关闭或切换上下文后忽略迟到结果 |
| 重复提交 | 写入期间禁用相应入口并用互斥状态保护；服务器仍做事务与唯一性校验 |
| 写成功但刷新失败 | 提示已保存/已删除、刷新失败；不得再次调用新增/删除作为重试 |
| 删除最后一条导致越界 | 根据返回分页信息最多校正一次，零结果维持 pages=0，不循环请求 |
| 编辑分类名称或状态 | 刷新分类列表；若抽屉仍对应该分类，同步标题/状态，不保留过期行快照 |
| 抽屉上方再开 Modal | 复用 Drawer/Modal 焦点管理；编辑有草稿时不可直接切分类或关闭底层抽屉 |

<a id="sec-8"></a>

## 八、system 服务分层

### 8.1 目标目录与文件职责

```text
java/hrs-system-service/
├── pojo/src/main/java/hermesx/system/
│   ├── entity/
│   │   ├── DictCategoryEntity.java
│   │   ├── DictTypeEntity.java
│   │   └── DictDataEntity.java
│   ├── dto/
│   │   ├── DictCategoryWriteDTO.java
│   │   ├── DictCategoryEditDTO.java
│   │   ├── DictCategoryDeleteDTO.java
│   │   ├── DictTypeWriteDTO.java
│   │   ├── DictTypeEditDTO.java
│   │   ├── DictTypeDeleteDTO.java
│   │   ├── DictDataWriteDTO.java
│   │   ├── DictDataEditDTO.java
│   │   ├── DictDataDeleteDTO.java
│   │   └── DictCodeDraftDTO.java            # 翻译编码请求：kind + name
│   ├── vo/
│   │   ├── DictCategoryVO.java
│   │   ├── DictTypeVO.java
│   │   ├── DictDataVO.java
│   │   ├── DictOptionVO.java
│   │   └── DictOptionsVO.java
│   └── enums/
│       └── SystemResultCodeEnum.java        # 修改既有文件，集中补业务码
├── rest/src/
│   ├── main/java/hermesx/system/
│   │   ├── controller/
│   │   │   ├── DictCategoryController.java
│   │   │   ├── DictTypeController.java
│   │   │   ├── DictDataController.java
│   │   │   └── DictCodeController.java
│   │   ├── service/
│   │   │   ├── IDictCategoryService.java
│   │   │   ├── IDictTypeService.java
│   │   │   ├── IDictDataService.java
│   │   │   ├── IDictCodeService.java
│   │   │   └── impl/
│   │   │       ├── DictCategoryServiceImpl.java
│   │   │       ├── DictTypeServiceImpl.java
│   │   │       ├── DictDataServiceImpl.java
│   │   │       └── DictCodeServiceImpl.java
│   │   └── dao/
│   │       ├── DictCategoryMapper.java
│   │       ├── DictTypeMapper.java
│   │       └── DictDataMapper.java
│   ├── main/resources/mapper/
│   │   ├── DictCategoryMapper.xml
│   │   ├── DictTypeMapper.xml
│   │   └── DictDataMapper.xml
│   └── test/java/hermesx/system/
│       ├── DictionaryApiIntegrationTest.java
│       └── SystemSchemaBaselineTest.java    # 复用已有正式SQL结构测试
└── sql/hrs-system-service.sql               # 追加正式增量，非新增第二个正式SQL文件
```

各层直接以业务文件名分类，不在 controller/service/dao 下再建立 auth/system/research 分包。Mapper 属于 DAO 层；保留 `Controller → Service → Mapper/XML`，不套只负责转发的 DAO/Repository。参考项目的大 Controller、Map DTO 和注解 SQL 不作为本仓新实现模板。

| 层 | 字典场景的具体职责 |
| --- | --- |
| Entity | 与各自表一一对应的持久化字段，包括逻辑删除与审计；不直接返回给浏览器 |
| Write/Edit/Delete DTO | 校验 HTTP 输入、区分新增与带主键编辑/删除，不接收审计归属 |
| VO | 明确分页行、详情及最小业务选项；不序列化 deleteFlag |
| Controller | 路径、HTTP状态、Bean Validation、common外壳，调用服务接口 |
| IDictCategoryService / Impl | 分组树读取、编码、防环、移动与分类关联删除保护 |
| IDictTypeService / Impl | 分类 CRUD、编码稳定性、删除保护及业务 options查询 |
| IDictDataService / Impl | 分类关联、项 CRUD、值唯一、默认项切换事务、归属继承 |
| IDictCodeService / Impl | 调 common 的 `ZhToEnTranslation` 取英文驼峰，转小写下划线并加 `dc_`/`dt_` 前缀；不直接读写字典表 |
| Mapper / XML | 显式 resultMap、参数绑定、条件白名单对应SQL、逻辑删除过滤、计数及分页 |
| 既有异常/安全层 | 身份、CSRF、结果码和数据库异常映射；不另写字典专用安全链 |

同服务内部业务校验用 Service 或 Mapper 配合事务，不绕 HTTP 调用自己。字典 DAO 只读写 system 独立库，不能连接 Python stock_analysis.db。未来其他服务按接口访问，跨服务 Client 放既定 `service/remote/`；本期无跨服务需求，不预建空 Client 实现。

中英转换能力放在 `hrs-common` 的 `hermesx.common.utils.ZhToEnTranslation`：优先调用百度翻译开放平台（`HRS_SYSTEM_BAIDU_TRANSLATE_APPID` / `HRS_SYSTEM_BAIDU_TRANSLATE_SECRET`，未配置时直接走兜底），失败后用 TinyPinyin 转拼音，最终只输出英文驼峰；`dc_`/`dt_` 前缀与下划线命名留在 system 的 `DictCodeServiceImpl`，common 不感知业务前缀。翻译结果不落库缓存，按名称实时生成。

分组层新增IDictCategoryService负责树读取、编码、防环、移动与删除关联保护；DictCategoryMapper只访问分组表。分类Service新增categoryId存在性/归属校验，分类查询按选中分组筛选，业务options仍按dictTypeCode定位，分组不参与有效性开关。

### 8.2 查询与写入流程

```mermaid
sequenceDiagram
    participant Page as 字典页面 / Hook
    participant API as dictionaryApi / Vite开发代理
    participant C as DictType或DictDataController
    participant S as ServiceImpl
    participant M as Mapper/XML
    participant DB as hrs_system.db
    Page->>API: POST分页 / 增改删
    API->>C: JSON请求 + 既有Basic/CSRF代传
    C->>S: 校验后的DTO或common查询
    S->>S: 白名单、关联、状态、默认及删除规则
    S->>M: 查询 / 事务写入
    M->>DB: 绑定参数的SQL
    DB-->>M: 数据或约束结果
    M-->>S: Entity / 影响行数
    S-->>C: VO / ListPageVO / true
    C-->>API: RestResult外壳
    API-->>Page: 校验并解包resultData
```

写入采用现有 Spring 事务、SQLite 连接与等待策略；默认切换、父级状态校验及删除保护必须覆盖同一事务边界。分类删除与该分类下项新增也需按同一所属分类串行，覆盖“计数完成后被并发插入”的场景；多连接或后续MySQL时采用父记录锁等明确的串行策略，不能把@Transactional当作天然避免所有竞争的保证。数据库约束负责兜底并发唯一性；不得用“先查询没重复，再任意插入”作为唯一保障。暂不引入 ORM 替换、分布式锁、Redis 或消息队列。

<a id="sec-9"></a>

## 九、业务接入与认证边界

### 9.1 组织管理首批使用方式

`POST /api/system/dict-type/get-dict-options-batch` 接收 JSON 请求体，至少传入一个完整分类编码。

```json
{"dictCodes":["dt_organizational_nature","dt_organization_type"]}
```

成功时 `resultData` 为数组，与入参一一对应并保留顺序及重复位置。每项含 `dictTypeCode`、`dictTypeName`、`state` 和 `options`。分类缺失或已删除时返回 `missing`、请求编码、`null` 名称和空选项。分类停用返回 `disabled`。启用分类按有无有效选项返回 `ready` 或 `empty`，选项按 `sort, id` 排序。`state` 由服务端根据查询结果计算。该 POST 沿用管理员认证和 CSRF 校验。

| 组织位置 | 字典编码 | 控件与保存值 |
| --- | --- | --- |
| 性质筛选 | `dt_organizational_nature` | 单选；生成 fieldName 为 nature 的 EQUAL 条件，保持既有字段名 |
| 类型筛选 | `dt_organization_type` | 多选；生成 type IN 字符串数组，不传逗号字符串 |
| 新增/编辑性质 | `dt_organizational_nature` | 单选；保存选中项 dictValue 到 OrganizationWriteDTO.nature |
| 新增/编辑类型 | `dt_organization_type` | 单选；保存 dictValue 到 OrganizationWriteDTO.type；筛选多选不意味着实体字段改数组 |
| 组织表格性质/类型列 | 相应编码 | 按 value→label 映射；未知或不在有效选项中的旧值显示原编码，不显示虚构标签 |

表单使用 `HrsDictSelect`，只需传入 `dictCode`。组件基于 `HrsSelect`，内部将字典项映射为 `{ value: dictValue, label: dictLabel }`。共享查询 Hook 合并同一轮登记的编码，稍后挂载的调用方也可复用同编码的在途请求。请求结束后释放记录，下次读取重新向服务端查询。调用方可传入选中值和回调，字典默认项不会自动写入表单。`nature/type` 分别保存 `dictValue` 到 `organization_nature/organization_type`，`"01"` 等键值保留前导零。

```mermaid
flowchart LR
    A["组织页 / 编辑弹窗"] --> H["useDictOptions：按分类编码请求"]
    H --> J["POST get-dict-options-batch：Java过滤有效项"]
    J --> V["dictValue → dictLabel 映射"]
    V --> Q["筛选：nature EQUAL / type IN"]
    V --> F["编辑单选：保存nature/type字符串"]
```

| 情况 | 页面及服务端处理 |
| --- | --- |
| 启用且有有效项 | 下拉可选；名称和值分别处理 |
| 无有效项 / 分类停用 | 无可选项时禁用对应下拉，显示尚未配置/已停用；保留已有表单值 |
| 分类不存在或请求失败 | 组件分别显示分类缺失与请求失败，请求失败时可重试。组织列表独立读取 |
| 编辑组织带有历史值 | 显示原值并提示当前不可选，允许不改该字段保存其他资料，不强制清空 |
| 新增或变更组织字典字段 | 非空值必须属于对应启用分类的启用项，Java校验；原有可空语义保留 |
| 修改组织时值未改变 | 保留既有停用/历史值，避免修改电话时被字典状态阻断；这是明确的历史值保留规则 |

旧值不在有效options中时，在当前表单独立回显原编码，或使用仅供该草稿保留的只读选项；不能把旧值补入通用有效选项列表，让其他组织误选。

组织服务校验新增或变更的非空值。上述两个分类的字典键值最长 32 字符，被未删除组织引用的字典项或分类受删除保护。部署前需配置两个分类及其启用项。

### 9.2 Python 国家字典与跨语言关系

| 数据 | 所属与读取方式 | 本期处理 |
| --- | --- | --- |
| 通用业务字典 | Java system → data/hrs_system.db → 新字典接口 | 本方案新增目标 |
| 国家/市场及货币旗帜信息 | Python `sys_dict_countries`，`/api/v1/system/countries`，专门上游同步 | 现状保留，不纳入通用三表CRUD |
| Python未来使用Java字典 | 调用system接口，不直接打开hrs_system.db | 未来按明确用例接入，不在本期增加假适配器 |

国家字典包含上游同步、currency/flag等专门字段，不能简单压缩为 label/value 后丢弃能力。当前两类字典的服务所有权不同，但每一份具体数据仍只有一个维护源；未来若调整归属，必须同步调用方和迁移设计，不能长期双写。

### 9.3 缓存、认证与开发入口

| 事项 | 约定 |
| --- | --- |
| HTTP客户端 | 使用现有apiClient、handleErrorLocally；页面/弹窗负责合适位置的错误反馈 |
| GET缓存 | 详情和业务options显式skipCache，避免现有通用缓存造成改完看不到；列表POST本身不走GET缓存 |
| 状态存放 | 管理数据在各Hook内；不新增DictionaryStore、不把字典业务数据持久化到localStorage |
| 修改后更新 | 刷新对应管理列表及打开中的分类元数据；业务方在重新打开表单、重新进入页面或显式查询时重取options |
| 生效边界 | 已打开的其他标签页/表单不承诺实时推送；服务端保存校验兜底，失败后用户重新获取选项；后续需求明确再加统一缓存失效 |
| 身份 | 当前所有Java字典接口沿用SYSTEM_ADMIN保护；options不因此开放匿名访问 |
| 正式用户使用 | 后续建设登录与授权时，单独授予业务options读取权限，不为了下拉选择授予字典管理权限 |
| 本机联调 | 复用已有Vite `/api/system`分流与可选Basic/CSRF代传，不把管理凭据放VITE变量或浏览器源码 |
| 生产和桌面 | 开发代理不是生产或打包方案；分别按既有网关/桌面服务链路安排，不将本机管理员身份用于正式用户 |

当前有效性校验和授权是不同职责。字典接口不会完成角色菜单权限建设，也不接入新Nacos配置、Redis、RabbitMQ或MySQL。

<a id="sec-10"></a>

## 十、SQL 执行与后续 MySQL

### 10.1 正式 SQL 管理

| 项目 | 实施要求 |
| --- | --- |
| 唯一正式文件 | 向 `java/hrs-system-service/sql/hrs-system-service.sql` 追加字典增量 |
| 冻结历史 | 不改 BASELINE_20261123、ORGANIZATION_20261124 内容和已登记摘要 |
| 建议新段 | `DICTIONARY_<实际实施日期>`；按工具要求声明requires、verify和前置历史，不在Java登记段列表 |
| 新建内容 | 三张字典表、CHECK、唯一索引和普通索引；包含必备归属/删除/审计字段 |
| 初始业务内容 | 默认不创建账号、不导入国家、不写未经确认的组织性质/类型项；测试夹具与正式业务数据分开 |
| 操作责任 | 人手动运行升级工具；Java启动不建表、不升级，业务JAR不打包正式SQL |
| 实际库 | 已明确目标并停写、plan、备份、apply及复核；Java仍不自动升级 |

```mermaid
flowchart LR
    A["追加新正式段"] --> B["临时SQLite验证约束、CRUD和重复执行"]
    B --> C["人工核对目标库与停写"]
    C --> D["manual_db_upgrade --plan"]
    D --> E["--apply + 一致性备份"]
    E --> F["核对表结构、数据及升级历史"]
    F --> G["启动Java并联调页面"]
```

实施时从仓库根执行下列命令模板；路径必须替换为已核对的实际目标。本次已按下述流程执行本机开发库升级，模板中的路径须替换为实际目标。

```bash
python3 scripts/db/manual_db_upgrade.py --service hrs-system-service \
  --database /absolute/path/hrs_system.db --plan

python3 scripts/db/manual_db_upgrade.py --service hrs-system-service \
  --database /absolute/path/hrs_system.db --apply \
  --backup-dir /absolute/path/backups
```

字典开发测试数据已放入 [dictionary_test_data.sql](../../../java/hrs-system-service/sql/test-data/dictionary_test_data.sql)，显式手动选择，不让升级工具扫描整个sql目录执行；重复运行不能覆盖人工修改或复活已删除数据。此文件不属于正式迁移。正式迁移verify覆盖分类关联、归属一致性、默认项数量及状态；不能把删除所有业务数据作为前置清理。

### 10.2 MySQL 迁移注意事项

| SQLite 当前设计 | 后续 MySQL 处理 |
| --- | --- |
| INTEGER PRIMARY KEY AUTOINCREMENT | 明确BIGINT AUTO_INCREMENT并保留已有主键与分类关联 |
| 部分唯一默认项索引 | 不直接复制WHERE索引；用允许NULL的生成列+唯一索引等可验证方案，保证每分类最多一个有效默认项 |
| VARCHAR配CHECK、typeof整数校验 | 改为MySQL对应类型和有效约束，不保留SQLite专用typeof |
| BINARY字符串比较 | 显式选择保持相同大小写语义的排序规则，不依赖默认不区分大小写排序 |
| SQLite单写及现有连接池 | MySQL事务按所属分类行锁等方式串行维护默认项；数据库唯一性仍兜底 |
| 当前手动工具仅SQLite | 不声称该工具可执行MySQL；届时设计MySQL独立执行适配和历史策略 |

表名、字段语义、编码和值的稳定规则、common接口原则上保持；迁移必须验证主键、逻辑删除、默认项、排序、归属、NULL、UTC及业务引用，不把换JDBC URL当作完成迁移。

<a id="sec-11"></a>

## 十一、实施批次与验收

### 11.1 建议实施顺序

| 批次 | 内容 | 完成条件 |
| --- | --- | --- |
| DICT-0：确认设计 | 顶部页头与下方左右布局、组件清单、字段、稳定标识、接口及范围确认 | 以本方案为基础收敛，不先生成业务代码 |
| DICT-1：Java与SQL | 分组树及三表增量、pojo/rest类、Mapper/XML、common响应、事务和约束 | 临时SQLite真实接口测试通过；不自动升级实际库 |
| DICT-2：管理页面 | 分组树、分类表、字典值抽屉、表单与删除、菜单登记、三语及异常 | 复用现有组件；分页、交互和异步路径验证通过 |
| DICT-3：本机联调 | 手动升级明确目标库，复用本机代理，创建独立验证数据 | 浏览器真实CRUD、停用选项过滤、默认项切换通过；演示与业务数据区分 |
| DICT-4：组织首批接入 | 确认组织性质/类型枚举，接入options和Java值校验/引用保护 | 筛选和编辑保留既有字段类型，历史值可保留；不伪造枚举 |
| 后续 | 正式认证、授权、专属租户字典、MySQL及性能优化 | 有明确需求及独立验收，不算本期已完成 |

DICT-0～4是本专题批次，不改变工程架构P0/P1/P2定义；本次已完成DICT-0～DICT-3；DICT-4组织枚举与接入仍待确认，不自动插入未经确认的业务值。

### 11.2 验收矩阵

| 类别 | 必验场景 |
| --- | --- |
| 分组树 | 多级树、排序、完整树读取、展开不请求、分组名称/编码/备注、移动防环及移动后子树深度、祖先遍历、删除关联保护；分类移动后值及业务引用不变 |
| 分类CRUD | 必填/长度/编码格式；重复含已删除编码；编辑不改标识；状态筛选0；删除保护 |
| 项CRUD | 所属分类存在、归属一致、标签与字符串值；前导0；分类内唯一；值/所属分类不可变；逻辑删除 |
| 默认项 | 无默认合法；切换原默认与新默认原子完成；停用且默认被拒绝；删除默认清除；失败回滚；数据库约束及并发 |
| 管理/业务区分 | 管理含停用；业务过滤停用分类/值及已删除项；不存在404与空选项200可区分 |
| 分页条件 | PageQueryDTO/common外壳；条件AND、未知条件失败、LIKE字面转义、必需dictTypeId；不拿值数当分类总数 |
| 安全响应 | 成功/校验/未认证/无权限/CSRF/冲突/数据库错误均有common三字段；新增201、删除200/true |
| 布局与组件 | PageHeader横跨整行；下方左树，右列依次筛选/分类表/分页；抽屉独立分页；基础Tree/Table/Drawer/Modal/Pagination；无新global.scss和新UI依赖 |
| 异步与表单 | 分类切换过期请求、关闭后迟到详情、防重复写、脏草稿确认、写成功刷新失败不重复写 |
| 缓存与重新读取 | 详情/options绕开GET缓存；改标签/状态后重新打开表单取得新值；不承诺跨标签实时同步 |
| 组织接入 | 分类筛选多选IN数组但编辑单值；显示标签存键值；无枚举时禁用；历史值不丢失；变更值Java校验 |
| 业务引用 | 已接入组织字段引用的项/分类删除保护；停用不清空历史数据；未接入跨服务引用不作虚假承诺 |
| SQL与恢复 | 冻结段摘要不变；追加段可重跑；用户/组织/菜单数据不变；孤立项、重复默认和违规长度可检出 |
| 国家字典回归 | Python国家API、同步逻辑和现有前端国家选择器不变 |
| 可访问性 | 深浅主题、简/繁/英、窄屏、焦点返回、键盘操作、图标名称、状态文字 |

### 11.3 验证命令与交付边界

| 改动面 | 实施时的验证 |
| --- | --- |
| Java | 根目录 `./java/mvnw -f java/pom.xml -o -pl hrs-system-service/rest -am verify`；缓存不全时按正常依赖获取流程处理，不通过跳测试冒充通过 |
| SQLite工具/SQL | `python3 -m unittest discover -s scripts/db/tests -v`；临时库执行新段及真实JAR集成验证 |
| Web | `apps/hrs-web`内按仓库规范安装依赖，执行相关测试、`npm run lint`、`npm run build`；说明存量失败及本次覆盖 |
| 浏览器 | 接真实Java与明确测试库验收分类/值CRUD、筛选分页、默认和启停；临时截图放仓库外 |
| 本次文档 | 核对源码、命令、现有路径、文档锚点和JSON示例；不运行业务代码测试，不操作实际库 |

本方案暂无英文对应专题，不新增平行翻译；后续UI须按项目规范同步三语。交付必须区分“设计完成、代码完成、临时库测试通过、实际库执行、真实页面联调”，不能互相替代。

### 11.4 回滚及风险

| 情况 | 处理 |
| --- | --- |
| 只修改方案 | 按Git还原本次文档即可，无运行数据影响 |
| 代码已实现、实际库未执行 | 成套回退新页面/接口/新SQL待执行段，保留原有组织、菜单和Python能力 |
| 正式段已执行 | 段和执行历史已冻结，不能改旧段伪装未执行；按SQL规范停写、备份恢复或追加前向修复 |
| 已有业务引用键值 | 不为撤回页面而清理字典或组织字段；先核对已有写入、业务引用和恢复边界 |
| 登录/权限尚未完成 | 只按现有受保护管理能力联调，不能作为已面向正式用户上线的功能 |

### 11.5 实施与验证记录（2026-11-26）

| 项目 | 结果与边界 |
| --- | --- |
| Java | 根 `./java/mvnw -f java/pom.xml -o verify` 通过11模块；common 3项、system 43项，共46项；新增4项字典真实HTTP/SQLite测试，覆盖分组移动防环、默认值唯一及失败回滚、分页/详情/删除、启停过滤与Basic/CSRF |
| SQL/升级工具 | 30项测试通过；正式SQL仅追加DICTIONARY_20261126，原两个冻结段保持原字节；官方表集合及三段历史断言同步 |
| 前端 | Tree/Table/API/Hook 4文件22项测试通过；定向ESLint通过，npm run build通过；现有vendor循环分块、大分块及静态/动态混用构建提示保留，未扩展修复无关构建配置；未跑全量前端测试和全量lint |
| 临时真实联调 | 独立临时SQLite＋实际JAR＋真实浏览器；字典API未mock，只隔离已有Python登录状态与无关API；新增分组/分类/值、完整编辑与默认值切换、删除和关联删除保护已通过，截图在仓库外 |
| 本机实际库 | data/hrs_system.db先plan，再停止本项目system、工具一致性备份后apply；已登记第三段，重跑0待办；结构升级时字典三表均为空，后续演示数据导入见11.6 |
| 数据保留 | 原用户0、组织37、菜单0条保持不变；integrity_check=ok；未操作Python库 |
| 备份 | data/backups/hrs-system-service_20261126T141651615105Z_589ad5f7.db，为本次升级前一致性备份，不提交Git |
| 当前服务 | 私有local/hrs-system-service/runtime.json记录新PID/端口；从local/hrs-system-service/system.jar运行构建产物副本，避免后续Maven重打包影响运行中的JAR；凭据仍只在私有runtime.env |
| 开发代理 | 已刷新Vite开发目标，经localhost:1022访问字典列表返回200；Java原有保护保留，正式登录/Token/网关未实现 |
| 业务配置 | 组织性质与类型从已配置的分类读取。分类缺失、停用或无启用项时，对应下拉不可选 |
| 回退 | 源码回退不能撤销真实数据；停止写入，核对是否已有字典新数据，再从备份恢复或追加前向修复；已登记段禁止直接删除/改写。运行副本、数据库、备份、日志均不提交Git |

### 11.6 演示数据与布局调整（2026-11-26）

当前测试脚本额外包含 `dc_user_management` 父分组、`dt_certificate_type` 分类及九个证件类型选项，共 12 个分组、26 个分类和 129 条字典值。它仍需在正式表结构已初始化后手动执行；不会随应用启动自动导入，也不迁移实际数据库中的已有记录。下表保留首次导入的历史记录。

用户要求查看页面效果后，显式导入演示数据；布局同步调整为顶部PageHeader、下方左侧分组树与右侧筛选/分类表/分页。

| 项目 | 内容与边界 |
| --- | --- |
| 样例规模 | 11个分组、25个分类、120条字典值；分组含2个根节点及三级结构 |
| 分页 | 分类每页20条，分为20+5；“报告审核环节”含24条值，分为20+4 |
| 展示覆盖 | 五种dictTag、25个默认项、25条停用值与1个停用分类；停用分类的业务options为空 |
| 标识与用途 | 名称和编码贴近业务，如组织档案、证券市场、dt_report_review_stage；无“演示”前缀及占位值，审计标识seed.dictionary-sample标明来源；归属字段为NULL，仅供本机效果验证 |
| 业务边界 | 测试数据已创建 dt_organization_profile_nature/dt_organization_profile_type 分类（seed.dictionary-sample），生产仍以字典管理配置为准，不改变组织实体字段 |
| 重复执行 | 按稳定编码/键值判断存在，保留人工修改、已有默认值与逻辑删除；不复活记录，不作为重置工具 |
| 导入前备份 | data/backups/hrs_system_before_dictionary_demo_20261126_234055.db；本地产物，不提交Git |
| 数据调整备份 | data/backups/hrs_system_before_dictionary_refinement_20261126_235001.db；按用户要求将原测试数据改为业务名称、编码与语义键值，保留原有记录主键，增加组织档案/审批流程分组 |
| 数据保护 | 原组织37条及用户/菜单数据、三段升级历史保持不变，integrity_check=ok |
| 验证 | SQL先在内存克隆验证重复执行和人工修改保护，再导入本机；真实字典接口及浏览器读取通过，浏览器登录状态仅隔离无关Python接口；截图存仓库外 |
| 恢复 | 恢复备份前停止写入并核对备份后的新增修改，避免覆盖后续业务数据 |

当前测试分组层级：

```text
系统管理
├─ 组织人事
│  ├─ 组织档案       # 组织性质、组织类型、组织层级
│  └─ 审批流程       # 组织审批状态
├─ 用户与账号
└─ 消息通知
证券投研
├─ 证券基础
├─ 研究报告
└─ 交易管理
   └─ 风险控制
```

<a id="sec-12"></a>

## 十二、关联代码与待确认项

### 12.1 已核对的本仓与参考文件

| 来源 | 文件 |
| --- | --- |
| 方案格式参考 | [组织管理方案](system_org_management.md) |
| 组织页面 | [orgManagementPage.tsx](../../../apps/hrs-web/src/pages/SystemMode/orgManagementPage/orgManagementPage.tsx)、[useOrgManagement](../../../apps/hrs-web/src/hooks/pages/System/useOrgManagement.ts)、[组织API](../../../apps/hrs-web/src/api/system/organization.ts) |
| 组织预留字典控件 | [orgSearchConditions.tsx](../../../apps/hrs-web/src/pages/SystemMode/orgManagementPage/components/orgSearchConditions.tsx)、[orgEditorDialog.tsx](../../../apps/hrs-web/src/pages/SystemMode/orgManagementPage/components/orgEditorDialog.tsx) |
| Java契约和分层 | [Java工程规范](../../engineering/java_engineering_architecture.md)、[OrganizationController](../../../java/hrs-system-service/rest/src/main/java/hermesx/system/controller/OrganizationController.java)、[结果码](../../../java/hrs-system-service/pojo/src/main/java/hermesx/system/enums/SystemResultCodeEnum.java) |
| common能力 | [PageQueryDTO](../../../java/hrs-common/src/main/java/hermesx/common/dto/PageQueryDTO.java)、[FilterConditionDTO](../../../java/hrs-common/src/main/java/hermesx/common/dto/FilterConditionDTO.java)、[ListPageVO](../../../java/hrs-common/src/main/java/hermesx/common/vo/ListPageVO.java)、[RestResult](../../../java/hrs-common/src/main/java/hermesx/common/rest/RestResult.java) |
| 组件与类型 | [Drawer](../../../apps/hrs-web/src/components/basic/Drawer/Drawer.tsx)、[Table](../../../apps/hrs-web/src/components/basic/Table/Table.tsx)、[类型命名](../../../.conventions/frontend/TYPE_NAMING.md) |
| 数据库与执行 | [数据库规范](../../DB/database_rules.md)、[SQL执行方案](../../DB/sql_management_and_execution_plan.md)、[正式SQL](../../../java/hrs-system-service/sql/hrs-system-service.sql)、[手动工具](../../../scripts/db/manual_db_upgrade.py) |
| Python国家边界 | [Python国家API](../../../python/api/v1/endpoints/system_dict.py)、[国家模型](../../../python/src/infrastructure/persistence/models/system_dict.py)、[前端国家API](../../../apps/hrs-web/src/api/system/systemCountries.ts) |
| 参考页面和缓存 | [Dict.vue](../../../vibe-template/scaffold-master-main/scaffold-vue/src/views/system/Dict.vue)、[dict.ts](../../../vibe-template/scaffold-master-main/scaffold-vue/src/composables/dict.ts) |
| 参考Java | [Controller](../../../vibe-template/scaffold-master-main/scaffold-system/scaffold-system/src/main/java/com/scaffold/system/controller/SystemManagementController.java)、[Service](../../../vibe-template/scaffold-master-main/scaffold-system/scaffold-system/src/main/java/com/scaffold/system/service/SystemManagementService.java)、[Mapper](../../../vibe-template/scaffold-master-main/scaffold-system/scaffold-system/src/main/java/com/scaffold/system/mapper/SystemManagementMapper.java) |
| 参考建表 | [V1__init_schema.sql](../../../vibe-template/scaffold-master-main/scaffold-system/sql/V1__init_schema.sql) |

### 12.2 设计选择与后续确认

| 项目 | 本稿建议 | 当前状态 |
| --- | --- | --- |
| 页面和路由 | `/system/dictManagement`，分类表+项抽屉，无样本册 | 已实现并通过本机联调 |
| 分组/分类/值模型 | 三表、数值主键关联，稳定编码/键值不可改 | 已按正式增量建表 |
| 分类编码 / 值删除后复用 | 不复用，避免旧引用改变含义 | 已实现稳定标识保护 |
| 组织性质/类型枚举 | 由字典管理配置 | 组织管理已接入固定分类编码 |
| 归属与权限 | 首期公共字典，保留必备字段；正式权限另行建设 | 不预设已存在租户或授权关系 |
| 交付节奏 | 先字典管理和options，再真实联调、组织首批接入 | 字典模块已接通；组织业务接入仍需确认选项 |

除11.6明确记录的本机测试数据外，本方案中的JSON时间和ID等示例仅用于解释结构，不是默认账号或正式种子数据。

### 基础Tree封装与字典接口边界

已在[Tree.tsx](../../../apps/hrs-web/src/components/basic/Tree/Tree.tsx)和[目录出口](../../../apps/hrs-web/src/components/basic/Tree/index.ts)基于完整HeroUI Pro 1.0.1 FileTree重新封装数据驱动Tree，[使用说明](../../../apps/hrs-web/src/components/basic/Tree/README.md)记录递归数组、图标注册、尺寸、checkbox、操作菜单和拖放契约。只引入FileTree专用CSS，未启用整包Pro样式。

字典业务树DictCategoryTree将分组数据适配为TreeNodeDef，原记录通过data保留；内部组合节点菜单，onDictCategoryChangeFn通知调用方同步选择ID与dictCategoryCode；ID用于分类表单归属，编码用于分类列表顶层查询。组件不绑定useDictManagement，数据请求、加载、详情与增删改统一由src/components/common/DictCategoryTree/hooks/useDictTree.ts负责；仅发布选择变化和数据变更通知，useDictManagement消费只读快照，不再调用分组接口。使用与参数说明见[组件README](../../../apps/hrs-web/src/components/common/DictCategoryTree/README.md)。基础Tree不请求接口、不维护业务分页，不把“全部分组”写成数据库记录。分组树一次获取完整数据，展开不发请求。字典分组继续使用单选行，未开启checkbox或拖放；调整上级仍经编辑接口及服务端校验。基础组件的拖放能力与字典业务持久化是不同边界。

新增变量、参数、方法遵循[PARAM_NAMING.md](../../../.conventions/common/PARAM_NAMING.md)，注释遵循[CODE_ANNOTATION.md](../../../.conventions/common/CODE_ANNOTATION.md)；原生属性名保留兼容契约，不强制改成业务后缀。基础组件4项交互测试、定向ESLint和前端构建通过；字典业务页面及第六节16个接口现已实现；本机SQL执行和联调记录见11.5。

本次还修复了Table在行对象和列key不变时缓存旧render闭包的问题：列定义变化同样使行缓存失效，保存刷新后的按钮可正常恢复；该共享改动以专门回归测试覆盖。字典错误通过稳定业务码映射三语文案，写入后刷新失败与写入失败分开处理。

### 字典树本地搜索

顶部HrsInput输入名称、编码或拼音后即时包含匹配，支持全拼和首字母，忽略大小写、声调、空格及全半角。复用已安装pinyin-pro，数据更新时生成索引，输入时不重新请求分组或分类接口。仅命中后代时保留祖先路径，父分组命中则保留其完整子树；搜索结果自动展开且可折叠，清空后恢复浏览展开状态。无结果提示不清空业务选择，不将过滤树发布为接口快照，不影响右侧分类列表及分类所属分组选项；只有点击结果节点才切换分类查询。搜索状态不持久化。

### 公共筛选器接入

分类筛选统一使用components/common/SearchConditions，删除原dictSearchConditions.tsx。页面用conditionsData配置dictTypeName/text、dictTypeCode/text、status/select；比较符由公共组件推导为LIKE、LIKE、EQUAL；下拉option选项value采用数字1、0，空字符串表示不限。onQueryFn直接连接setDictTypeFiltersFn，结果原样作为filterList；名称/编码自动去除两端空格，空条件不输出，状态0保留。输入变化可由onChangeFn同步标准条件，默认仅查询/回车时提交；重置清空控件和filterList，不修改dictCategoryCode。控件仅负责本地草稿，不处理权限、请求或分页。接口白名单与响应格式保持原约定。

公共参数、文件职责与示例见[SearchConditions说明](../../../apps/hrs-web/src/components/common/SearchConditions/README.md)。

公共SearchConditions现支持checkbox布尔条件、checkbox配置optionsData的复选组、radio单选组和select下拉多选。布尔值保留true/false，多选采用IN与原始值数组，空数组不生成条件，重置清空。字典页面保持已有三个控件与接口白名单，不向当前字典分类接口传入未支持的IN或布尔条件。公共控件扩展及示例见SearchConditions说明。

公共筛选器配置已统一：option替代optionsData，输入中不再传comparison。文本自动LIKE，多选（含国家市场多选及checkbox配置option）自动IN，其余EQUAL。新增numberField复用HrsNumberField，countryMarketSelect复用CountryMarketSelect；国家选项保留原字典字段结构。min/max/step等限制按实际控件能力通过条件配置透传；NumberField将min/max映射为minValue/maxValue，checkbox上下限表示勾选数量，date上下限表示日期文本。控件完整JSON及规则以公共SearchConditions说明为准；输出filterList仍保留comparison及原始值类型。

公共筛选器输入字段统一为formType、fieldLabel、disabled，选项仍用value/label，选项禁用为disabled；字典页面配置已同步迁移。纯转换方法收拢于SearchConditions/utils/searchConditionUtils.ts。完整案例见`/docs/component/searchConditions`，展示配置JSON与渲染、实时条件和查询提交结果的对应关系。
