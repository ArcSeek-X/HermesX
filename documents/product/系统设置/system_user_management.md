# HermesX 用户管理页面设计与实施方案

> 状态：评审稿。
> 页面：`/system/userManagement`。配套页面为 `/system/orgManagement`。
> 服务：Java `hrs-system-service`，使用独立 SQLite 数据库 `hrs_system.db`。

## 一、产品范围与现状

用户管理页用于维护系统用户的账号、资料、组织归属、岗位、职位、在职状态和账号状态。借鉴 Newsee「部门与员工」的左侧组织树与右侧用户列表交互，使用 HermesX 的页面布局和组件。

现有用户页只有页头。Java 已有用户新增、详情、分页、编辑和逻辑删除接口，现有组织页和组织树接口可以复用。以下表结构和接口字段为目标契约。

本期包括用户查询、新增、编辑、换组织、启用、停用及逻辑删除。角色分配、重置密码、批量操作、入离职历史、独立岗位和职位管理、正式登录与会话接入另行设计。页面和接口本期均无最近登录时间。

### 表单选人组件

`@components/common/UserChoise` 导出 `UserChoise` 和 `UserChoiseValue`。字段点击后打开弹窗，左侧按组织定位用户，右侧按条件查询并在分页表格中勾选。组件沿用现有组织树和用户查询接口及其访问权限。

- 弹窗使用 `cover` 尺寸。宽屏下组织树和表格填充主体的可用高度，长列表在各自区域内滚动。表格铺满右侧并按比例分配列宽，横向滚动时固定勾选列与头像、姓名和账号列，其余列展示所属组织、岗位、职位、年龄、联系电话、在职状态和账号状态。
- `selectionMode` 支持 `single` 和 `multiple`（默认），弹窗标题显示当前模式。`value` 和 `defaultValue` 传用户主键数组，单选最多一项；`onChange(userIds, selectedUsers)` 回传主键和对应的完整表格行，两者顺序一致。初始主键缺少行数据时按主键读取详情补齐，确认前仍缺行会提示重新选择。
- 多选时可在表头全选或取消全选当前页，其他页的选择不受影响。已勾选项跨分页和筛选保留。已选区域将最近勾选的人排在前面，确认时按勾选顺序回传。已选区域通过身份小卡片展示头像、姓名和可用的账号信息，点击右上角可逐项移除，也可全部清空。只有确定时才触发 `onChange`。有已选项或已清空原有选择时，点击遮罩、取消、关闭按钮或按 Escape 会先提示是否放弃本次选择。
- `size` 支持 `xs`、`sm`（默认）、`md`、`lg`。传入 `name` 后，原生表单按同名字段提交用户 ID。`isRequired` 展示必填标记，业务表单负责校验空值。

`UserIdentityCard` 的 `type` 默认为 `cell`，用于无边框的表格单元格。`noteCard` 为可关闭的小卡片，调用方通过 `onClose` 移除对应条目。`detailsCard` 为预留的空白占位。

## 二、用户表与组织关系

### 2.1 完整字段

目标表 `hrs_system_user` 包含 26 个字段，主键为 `user_id`（Java `userId`）。类型采用项目 SQLite 约定，字符串长度、必要的数值范围和枚举由数据库约束与后端校验共同保证。项目未上线且用户表无存量数据，本表按目标结构全量重建，不保留 `dept_id`、`last_login_time` 等旧列。

| 字段 | 类型 | 默认值与约束 | 用途 |
| --- | --- | --- | --- |
| `user_id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | 正整数，本表内唯一 | 用户主键，Java `userId` |
| `user_account` | `VARCHAR(64)` | 必填，去首尾空白后非空，区分大小写，全表唯一 | 登录账号，创建后不可改 |
| `user_name` | `VARCHAR(64)` | 必填，去首尾空白后非空 | 用户姓名 |
| `user_nickname` | `VARCHAR(64)` | 可空 | 用户花名 |
| `user_password` | `VARCHAR(128)` | 必填，只保存 BCrypt 哈希 | 密码 |
| `user_phone` | `VARCHAR(32)` | 可空 | 联系电话 |
| `user_email` | `VARCHAR(128)` | 可空，校验邮箱格式 | 用户邮箱 |
| `user_avatar` | `VARCHAR(500)` | 可空 | 用户头像地址 |
| `user_sex` | `TINYINT` | 可空，`0` 男、`1` 女 | 用户性别 |
| `user_age` | `INTEGER` | 可空，`0–150` 的整数 | 用户年龄 |
| `user_certificate_type` | `VARCHAR(32)` | 可空 | 证件类型编码 |
| `user_certificate_number` | `VARCHAR(64)` | 可空，以文本存储 | 证件号码，保留前导零 |
| `organization_id` | `BIGINT` | 可空，非空时为有效组织主键 | 所属组织 ID，唯一组织归属列 |
| `organization_name` | `VARCHAR(100)` | 可空，由服务端从组织表带入并随组织改名同步 | 所属组织名称 |
| `enterprise_id` | `BIGINT` | 可空，非空时为正整数，由服务端从所属组织继承 | 所属企业 ID |
| `user_position` | `VARCHAR(100)` | 可空 | 所属岗位名称，如「华东区供应商付款岗」 |
| `user_job` | `VARCHAR(100)` | 可空 | 所属职位名称，如「应付会计」 |
| `user_employment_state` | `TINYINT` | 非空，默认 `1`，`1` 在职、`0` 离职 | 在职状态 |
| `user_status` | `TINYINT` | 非空，默认 `1`，`1` 启用、`0` 停用 | 账号状态，由管理员手动维护 |
| `user_order` | `INTEGER` | 非空，默认 `0`，非负整数 | 列表排序，越小越靠前 |
| `user_remark` | `VARCHAR(500)` | 可空 | 用户备注 |
| `delete_flag` | `TINYINT` | 非空，默认 `0`，`0` 正常、`1` 逻辑删除 | 删除标记 |
| `create_by` | `VARCHAR(64)` | 非空，不允许空白，由服务端写入 | 创建人 |
| `update_by` | `VARCHAR(64)` | 非空，不允许空白，由服务端写入 | 更新人 |
| `create_time` | `DATETIME` | 非空，默认 `CURRENT_TIMESTAMP` | 创建时间 |
| `update_time` | `DATETIME` | 非空，默认 `CURRENT_TIMESTAMP`，后续由服务端维护 | 更新时间 |

`enterprise_id`、`delete_flag` 及四个审计字段与组织表的名称、类型和约束统一。时间沿用 SQLite 的 UTC 语义。为 `user_account` 建全表唯一索引，为 `(organization_id, delete_flag)` 建索引以支持组织筛选和成员引用检查。

### 2.2 组织关系与数据一致性

- 一个用户最多归属一个组织节点，一个组织可有多个用户。`hrs_system_user.organization_id` 逻辑关联 `hrs_system_organization.organization_id`。用户表仅通过该列表示组织归属，不再设 `dept_id`。
- 新增或换组织时，后端校验节点存在且未删除，从组织表带入 `organization_name` 和 `enterprise_id`。解除组织归属时，清空组织 ID、组织名称和从组织继承的企业 ID。前端只提交所选 `organizationId`，不提交 `organizationName` 与 `enterpriseId`。
- `enterprise_id` 完全由所属组织继承，写入接口不接收该字段。`organization_id` 为空时 `enterprise_id` 也为空。后续登录认证按账号解析用户，再从用户取 `organization_id` 与 `enterprise_id` 写入令牌；本期不实现登录，只固定该数据来源。
- 停用组织可查询其历史成员。新增或调入只能选启用节点，编辑原成员时可以保留原有停用节点或迁出。组织改名与关联用户名称同步在同一事务提交。组织仍有下级或未删除用户时禁止删除，停用、离职用户仍计入引用。
- 岗位表示组织中的工作席位，职位表示工作类别。两列独立维护，本期均存名称。

### 2.3 结构切换

项目未上线且用户表无存量数据，按目标结构整表重建：主键改为 `user_id`，移除 `dept_id` 和 `last_login_time`，不保留旧归属列，无需数据回填。现有接口的 `organizationId` 语义随切换更新为组织主键。执行替换前核验实际用户表为空；若发现数据，停止变更并单独评审处置。组织表结构保持现状，组织成员计数、删除校验和改名同步改用用户表的 `organization_id`。

正式 SQL 通过 [数据库升级工具流程](../../DB/sql_management_and_execution_plan.md)追加 `USER_20261208` 升级段，先预检再执行。已登记的历史段保留原样，不修改 `BASELINE_20261123`、`ORGANIZATION_20261124` 和 `DICTIONARY_20261126` 的既有内容与摘要。升级和 Java、Web 契约一并切换。

## 三、页面与操作

### 3.1 组织树与用户列表

| 区域 | 内容及交互 |
| --- | --- |
| 页头 | 标题「用户管理」与新增按钮，复用 `AppPage`、`PageHeader` 和 `HrsButton` |
| 左侧 | 使用公共组件 `OrgTree`，参考字典分组树的封装方式。默认「全部组织」并查询全部用户，包含未分配用户。选中节点默认包含下级用户，可取消勾选「包含下级」改查直属用户。停用节点标记状态。搜索框右侧筛选弹层可再按组织性质、组织类型、启用状态裁剪树，这三个条件只影响左侧展示 |
| 右侧筛选 | 复用 `SearchConditions`。关键词、在职状态、账号状态、岗位、职位、性别。筛选或切换组织后回到第 1 页 |
| 右侧列表 | 复用 `Table`。首列为「姓名和账号」：头像在左、姓名与账号上下排列，整体固定左侧。其余列依次为花名、所属组织、性别、年龄、证件类型、证件号码、岗位、职位、联系电话、邮箱、备注、在职状态、账号状态及操作。未分配组织显示「未分配」，空值统一显示「—」，头像缺失时回退为姓名首字。`userId` 与 `organizationId` 只作行标识与请求参数，不单独成列 |
| 行操作 | 详情、编辑、启用或停用、删除。启停按当前行账号状态决定动作与图标：启用中显示禁用图标（停用），停用中显示对勾图标（启用）。启停先弹出确认框，按「当前状态 → 目标状态」展示，确认后调用专用启停接口；删除前显示用户名和确认提示 |

查询按 `user_order` 升序、同值按 `user_id` 倒序。组织树和列表分别处理加载与失败，列表区分加载中、空结果与错误状态。提交期间避免重复写入。保存成功后刷新列表，若刷新失败，页面保留操作成功提示并提供重新查询。

### 3.2 新增和编辑

新增时账号、姓名、初始密码必填，在职状态和账号状态默认启用对应的 `1` 值。表单不提供排序号字段，新增按表默认 `0` 写入，编辑沿用原值不修改。若从启用的组织节点发起新增，默认选中该节点。编辑先加载详情并回填完整表单，账号只读，密码不进入编辑请求。证件类型和证件号码在新增、编辑、详情三个视图均渲染但禁用，本期不提供选项也不提交写入；等数据字典落地后再开放。列表展示证件类型与证件号码，但不作为可编辑入口。

在职状态与账号状态相互独立。办理离职只把 `user_employment_state` 改为 `0`，不修改 `user_status`；账号启停完全由管理员手动操作，不受在职状态限制。逻辑删除后不再查询该记录，用户账号仍占用；新增同名账号时只返回「登录账号已存在」，不区分占用账号是否已删除。

## 四、接口契约

用户业务接口采用与组织管理相同的动作式命名，统一使用 `/api/system/user` 前缀。列表、新增、编辑、启停和删除使用 POST，详情使用 GET。统一响应为 `{ resultCode, resultMsg, resultData }`，成功业务码为字符串 `"200"`。下表出参均指 `resultData`，`userId` 为正整数。

| 接口 | 方法与路径 | 入参 | 成功出参 |
| --- | --- | --- | --- |
| 获取组织树 | `GET /api/system/organization/get-organization-tree` | Query 可选 `enterpriseId`，页面默认查询全部 | `200`，组织节点树，页面使用 `organizationId`、`name`、`enterpriseId`、`status`、`children` |
| 按条件查询组织树 | `POST /api/system/organization/query-organization-tree` | JSON `{ enterpriseId, filterList }`；`filterList` 与组织分页查询同构，空数组即整棵树 | `200`，裁剪后的组织节点树，命中节点保留完整祖先路径 |
| 分页查询用户 | `POST /api/system/user/list-user` | JSON `{ pageNum, pageSize, filterList }`，细则见下文 | `200`，`{ list: UserListItem[], total, pages, pageNum, pageSize }` |
| 获取用户详情 | `GET /api/system/user/detail-user/{userId}` | Path `userId` | `200`，`UserDetail` |
| 新增用户 | `POST /api/system/user/add-user` | JSON 必填 `userAccount`、`userName`、`password`，其余见写入字段 | `201`，`UserDetail`，`Location` 指向新用户的详情路径 |
| 编辑用户 | `POST /api/system/user/edit-user` | JSON 必填 `userId`、`userName`、`userEmploymentState`、`userStatus`、`userOrder`，提交完整可编辑资料 | `200`，`UserDetail` |
| 账号启停 | `POST /api/system/user/change-user-status` | JSON 必填 `userId`、`userStatus`（`0` 停用、`1` 启用） | `200`，`UserDetail` |
| 删除用户 | `POST /api/system/user/delete-user` | JSON `{ userId }` | `200`，`true` |

组织树读取参考字典分组树的 `GET /api/system/dict-category/get-dict-category-tree`。两者均通过 GET 一次返回完整的递归节点数组，使用 `{ resultCode, resultMsg, resultData }` 包装，叶子节点的 `children` 为 `[]`，无需分页或逐层请求。组织树继续调用现有组织接口，无请求体，默认不传 Query 参数，按企业取树时可传现有的 `enterpriseId`。节点以 `organizationId` 为标识、`name` 为标签，前端树节点类型为 `OrganizationTreeItemDef`。接口返回真实节点，组件在渲染时添加「全部组织」。

### 4.1 查询与响应

列表请求与组织管理共用 `PageQueryDTO`，顶层字段为 `pageNum`、`pageSize` 和 `filterList`。页码从 1 开始，默认 1。每页默认 20 条，范围 1–100。无筛选时 `filterList` 为空数组。每项包含 `fieldName`、`comparison` 和 `fieldValue`。

| 筛选字段 | 比较方式 | 值与语义 |
| --- | --- | --- |
| `keyword` | `LIKE` | 最长 128 字符的非空字符串，对账号、姓名或花名做字面包含匹配 |
| `organizationId` | `EQUAL` | 正整数，默认只查此节点的直属用户 |
| `includeDescendants` | `EQUAL` | 布尔值，默认 `false`。为 `true` 时必须同时提供 `organizationId` 条件，查询此节点及所有未删除后代的成员 |
| `enterpriseId` | `EQUAL` | 正整数，按所属企业精确筛选 |
| `userEmploymentState` | `EQUAL` | 整数 `0` 离职、`1` 在职 |
| `userStatus` | `EQUAL` | 整数 `0` 停用、`1` 启用 |
| `userSex` | `EQUAL` | 整数 `0` 男、`1` 女 |
| `userPosition` | `LIKE` | 最长 100 字符的非空字符串，对岗位名称做字面包含匹配 |
| `userJob` | `LIKE` | 最长 100 字符的非空字符串，对职位名称做字面包含匹配 |

筛选条件取交集，每个字段最多提交一次。服务端拒绝未知字段、错误操作符、无效值和重复条件。与组织管理共用 `ListPageVO` 响应结构。用户列表的 `list` 为平铺用户记录，`total` 按匹配用户计数。组织列表的 `list` 为含 `children` 的组织树，`total` 按匹配根组织计数。`pages` 为总页数，无结果时为 `0`。列表和总数共用筛选条件。

例如，查询组织 42 及其下级的在职用户：

```json
{
  "pageNum": 1,
  "pageSize": 20,
  "filterList": [
    { "fieldName": "organizationId", "comparison": "EQUAL", "fieldValue": 42 },
    { "fieldName": "includeDescendants", "comparison": "EQUAL", "fieldValue": true },
    { "fieldName": "userEmploymentState", "comparison": "EQUAL", "fieldValue": 1 }
  ]
}
```

- `UserListItem` 包含 `userId`、`userAccount`、`userName`、`userNickname`、`userPhone`、`userEmail`、`userAvatar`、`userSex`、`userAge`、`userCertificateType`、`userCertificateNumber`、`organizationId`、`organizationName`、`enterpriseId`、`userPosition`、`userJob`、`userEmploymentState`、`userStatus`、`userOrder`、`userRemark`。
- `UserDetail` 在列表字段之外增加 `createBy`、`updateBy`、`createTime`、`updateTime`。密码、密码哈希和删除标记始终不返回。日志不记录证件号码或明文密码。列表与详情均不展示 `userId` 与 `organizationId` 主键列，仅作为行标识与请求参数使用。

### 4.2 写入与错误

新增和编辑均可填写 `userNickname`、`userPhone`、`userEmail`、`userAvatar`、`userSex`、`userAge`、`organizationId`、`userPosition`、`userJob`、`userRemark`。这些字段传 `null` 或省略时表示无值，完整编辑时会清空对应字段。新增可选 `userEmploymentState`、`userStatus`、`userOrder`，省略使用表默认值。初始密码沿用 8–64 字符且 UTF-8 不超过 72 字节的校验。

账号启停使用独立的 `change-user-status` 动作，只写 `user_status`，不复用完整编辑契约。这样单字段状态变更不会覆盖其他资料字段，也不需要先取详情再回填。启停与在职状态完全解耦，离职用户可直接启用或停用。

`userCertificateType` 和 `userCertificateNumber` 本期只在 DTO、Entity 和 VO 中保留字段，写入接口不接受、前端表单禁用且不提交，后续数据字典落地后开放。`enterpriseId` 不由客户端提交，服务端按 `organizationId` 对应组织继承；`organizationId` 为空时 `enterprise_id` 也为空。

`organizationName`、`enterpriseId` 和审计字段由服务端写入，`user_account` 创建后不可修改。编辑请求中的 `userId` 仅用于定位用户。切换前核对旧调用方，页面和服务端一起更新业务路径、字段和分页结构。旧的 `/api/system/users` CRUD 契约随本次切换退出。

| HTTP | 业务码 | 场景 |
| --- | --- | --- |
| `400` | `INVALID_REQUEST` | 字段、枚举、分页或查询组合非法 |
| `401` / `403` | `UNAUTHENTICATED` / `FORBIDDEN` / `CSRF_INVALID` | 身份、权限或写请求校验失败 |
| `404` | `USER_NOT_FOUND` / `ORGANIZATION_NOT_FOUND` | 用户或组织不存在、已删除 |
| `409` | `USERNAME_EXISTS` | 账号重复 |
| `409` | `ORGANIZATION_DISABLED` | 新增或调入停用组织，新增业务码 |
| `409` | `DEPARTMENT_IN_USE` | 组织管理删除组织时仍有用户关联，沿用现有业务码 |

本期复用组织管理现有的 Vite 本机开发代理。开启 `HRS_WEB_SYSTEM_DEV_AUTH` 后，代理匹配 `/api/system/*`，为详情等 GET 请求代传管理认证，为每个 POST 请求（含分页查询）独立向现有 `GET /api/system/users/csrf` 取得令牌和对应会话 Cookie，再一并转发给 Java 校验。

页面直接调用业务接口，用户管理接口清单无需增加令牌端点。切换旧 CRUD 路由时保留该代理依赖，待统一机制接入后再一起替换。本机代理仅用于开发，表内用户的正式登录与会话失效规则由后续认证接入实现。

## 五、前端实现

### 5.1 分层与状态归属

| 层 | 实现职责 |
| --- | --- |
| 页面层 | 保留 `/system/userManagement` 路由入口，页面文件迁移到 `userManagementPage/userManagementPage.tsx`。组合页头、组织树、筛选、表格和弹窗。页面只负责布局、文案和事件绑定，查询与写入交给 Hook |
| 组件层 | 公共组件 `OrgTree` 负责组织树的展示与交互。用户表格和资料弹窗通过 Props 接收数据、状态和回调。新增、详情和编辑共用一个资料弹窗 |
| Hook 层 | `useOrgTree` 封装树查询、选中组织、下级开关和重试，由树组件调用。`useUserManagement` 接收选择通知，管理已提交筛选条件、分页、列表、详情回填和写入，不再独立请求组织树 |
| API 层 | 用户业务请求集中在 `api/system/userManagement.ts`，复用现有 API 客户端，处理统一响应、业务码和分页契约。组织树复用 `organizationApi.getParentCandidates()`。前端业务代码沿用开发代理代传认证和 CSRF |
| 类型与配置 | `types/systemUser.ts` 统一定义列表行、详情、写入和分页类型，复用现有组织类型。页面配置只定义用户筛选项，组件 Props 在各自组件内声明 |

筛选草稿沿用 `SearchConditions` 自己的状态，Hook 只保存已提交条件。编辑草稿由资料弹窗维护，Hook 保存弹窗模式、初始详情和提交状态。树节点显示和表单组织选项都从同一份组织树推导。分页总数来自服务端，按钮禁用等组合状态在渲染时计算。

组织切换或修改「包含下级」时，以当前已提交的筛选条件从第 1 页重新查询。回到「全部组织」时移除组织及下级条件。筛选、翻页和刷新复用同一查询入口，避免事件处理和副作用各自发出请求。快速切换时只应用最新查询结果。编辑走完整编辑契约，先取详情，避免从缺少可空字段的列表行拼接请求而意外清空资料；启停走专用动作，直接按目标状态提交，不取详情。取详情期间只冻结被点中的那一行并显示加载提示，其他行仍可操作；连续点击不同行时后一次结果覆盖前一次。写入成功后的刷新失败由查询入口处理。

### 5.2 组件复用和封装范围

| 场景 | 已核对的现有组件 | 使用方式 |
| --- | --- | --- |
| 页面与操作入口 | `AppPage`、`PageHeader`、`HrsButton` | 页面布局、标题、新增和行操作 |
| 左侧组织树 | `Tree`、`ScrollShadow`、`HrsInput`、`Checkbox`、`HrsButton` | 专用组合组件。支持单选、按组织名称本地搜索、滚动、查询失败重试和「包含下级」 |
| 右侧筛选 | `SearchConditions` | 关键词、在职状态、账号状态。组织条件由 Hook 合并进 `filterList` |
| 列表与分页 | `Table`、内置 `Pagination` | 平铺用户行，复用 `Table.pagination`，由 Hook 控制页码 |
| 详情、表单与确认 | `Modal`、`HrsInput`、`PasswordInput`、`HrsSelect`、`HrsNumberField`、`HrsTextArea` | 详情只读，新增显示初始密码，编辑显示字段校验。文本字段用 `<label>` 包裹 `HrsInput` 承载标签语义，整表用 `fieldset` 统一禁用；证件类型和证件号码以 `disabled` 呈现禁用态。删除确认使用现有 `Modal` 并在弹窗内展示失败原因 |
| 状态与反馈 | `Chip`、`Toast` | 在职和账号状态用徽标，操作完成用反馈提示。查询失败在列表区域提供重试 |

左侧组织树使用公共组件 `OrgTree`，用户表格和用户资料弹窗由用户管理页封装。表单选组织复用公共组件 `OrgTreeSelect`（单选树形弹层），数据由组件自身的 `useOrgTreeSelect` 请求组织接口，通过 `isNodeDisabledFn` 关闭停用节点；当前归属即使已停用仍可选，避免编辑时把用户的组织意外清空。头像使用现有输入框维护地址。

#### 用户组织树封装

参考 [DictCategoryTree](../../../apps/hrs-web/src/components/common/DictCategoryTree/dictCategoryTree.tsx) 的「组件调用专用 Hook」模式。组织树与 `OrgTreeSelect` 各自持有数据：`api → hook → components`，两个 Hook 都不向页面回传整棵树。

| 对外契约 | 约定 |
| --- | --- |
| `onOrgSelectionChangeFn` | 通知选中的 `organizationId` 和 `includeDescendants`。选「全部组织」时为 `null`，`includeDescendants` 保留当前开关值。同样的选择不重复通知 |

「全部组织」始终可选，保证只有一个真实根节点时也能查询未分配组织的用户。树内搜索只过滤可见节点，保留命中节点的祖先，并维持当前组织选择和右侧列表条件。树刷新失败时保留最近一次成功快照并提供重试。组织的增删改继续在组织管理页完成。`useUserManagement` 只接收选择通知并合并进 `filterList`，不持有组织树数据，也不向资料弹窗回传组织快照。

搜索框右侧筛选弹层包含两类条件，作用范围不同：

- 组织性质、组织类型、启用状态：下推到 `query-organization-tree` 由服务端裁剪左侧树，只影响树展示；任一条件生效时，搜索框下方的树上方显示 `InlineToast`（`variant="primary"`）提示「组织树已筛选 / 仅显示匹配筛选条件的组织」。
- 「包含下级」：不参与树请求，只决定右侧用户列表是否连带所选组织的后代用户。

性质与类型使用 `HrsDictSelect`，选项取自 `dt_organizational_nature`、`dt_organization_type`。性质单选，已选时可点「全部性质」清空该条件。类型多选。展开下拉可查看字典状态，请求失败时可重试。树筛选后若原选中组织已不在结果中，自动回落到「全部组织」，避免右侧继续按左侧不可见的组织过滤。

### 5.3 计划文件清单

路径相对于 `apps/hrs-web/src/`。页面目录由平铺的 `pages/SystemMode/UserManagementPage.tsx` 调整为与组织管理页同构的 `userManagementPage/userManagementPage.tsx`，路由路径 `/system/userManagement` 保持不变。路由清单中的 `menuPagePath` 同步从 `pages/SystemMode/UserManagementPage` 改为 `pages/SystemMode/userManagementPage/userManagementPage`。

| 操作 | 文件 | 职责 |
| --- | --- | --- |
| 移动 | `pages/SystemMode/UserManagementPage.tsx` → `pages/SystemMode/userManagementPage/userManagementPage.tsx` | 组合页面、筛选和弹窗，绑定 Hook；原文件删除 |
| 修改 | `router/manifest.ts` | 用户管理页 `menuPagePath` 指向新目录 |
| 移动 | `components/common/OrgTree/OrgTree.tsx` | 组织树展示、选择、本地搜索、下级开关和重试 |
| 移动 | `components/common/OrgTree/index.ts` | 导出 `OrgTree` 及其 Props 类型 |
| 新增 | `pages/SystemMode/userManagementPage/components/UserTable.tsx` | 表格列、分页、状态徽标、行操作 |
| 新增 | `pages/SystemMode/userManagementPage/components/UserProfileDialog.tsx` | 共用详情、新增和编辑视图，管理表单草稿和校验 |
| 新增 | `pages/SystemMode/userManagementPage/components/UserDeleteDialog.tsx` | 删除确认，展示待删账号并内联展示失败原因 |
| 新增 | `pages/SystemMode/userManagementPage/components/UserStatusDialog.tsx` | 启停确认，展示目标账号与当前状态到目标状态的切换 |
| 新增 | `pages/SystemMode/userManagementPage/config/userSearchConditionsData.ts` | 定义筛选字段、选项、文案键 |
| 新增 | `hooks/pages/System/useUserManagement.ts` | 查询、组织联动、分页、写入与刷新 |
| 移动 | `components/common/OrgTree/hooks/useOrgTree.ts` | 组织树的请求与选择通知 |
| 新增 | `api/system/userManagement.ts` | 调用六个用户业务接口，校验响应并保留业务码 |
| 新增 | `types/systemUser.ts` | 用户列表、详情、写入和查询类型 |
| 修改 | `i18n/uiText-zh/page-zh.ts`、`i18n/uiText-zh-Hant/page-zh-Hant.ts`、`i18n/uiText-en/page-en.ts` | 同步简体中文、繁体中文、英文的操作、表单与错误文案 |
| 修改 | `i18n/uiText-zh/column-zh.ts`、`i18n/uiText-zh-Hant/column-zh-Hant.ts`、`i18n/uiText-en/column-en.ts` | 同步三语表头 |
| 新增 | `api/__tests__/userApi.contract.test.ts`、`hooks/__tests__/useUserManagement.test.tsx`、`pages/SystemMode/userManagementPage/__tests__/UserManagementPage.test.tsx` | 覆盖接口契约、业务状态与页面联动 |

### 5.4 精简实现、命名与样式

- **精简逻辑**：页面保持为组合入口，组件只接收实际要用的 Props。共享一套资料表单和一次查询流程，保留单一状态来源。只有可复用或需要独立测试的逻辑才提取，避免空壳组件、转发 Hook、重复数据转换和无依据的缓存。
- **命名**：遵循[参数命名规范](../../../.conventions/common/PARAM_NAMING.md)。模块使用 `user` 前缀，数据用 `Data`，业务码或标识用 `Code`，用户文案用 `Msg`，布尔用 `is…State`，函数用动作前缀和 `Fn`。例如 `userTableData`、`userQueryErrorData`、`userActionFeedbackCode`、`userValidationMsg`、`isUserListFetchingState`、`isUserFormSubmittingState`、`queryUserTableFn`、`openUserEditorDialogFn`、`submitUserFormFn`。避免单独使用 `state`、`key`、`loading` 作为业务变量名，React 的 `key` 和既有组件 Props 按原契约传递。数据类型使用 `Def` 后缀，组件入参类型使用 `Props` 后缀。
- **样式**：页面与专用组件优先使用 Tailwind 工具类和项目主题变量，例如 `grid`、`gap-4`、`min-w-0`、`border-border`、`text-foreground`。大屏左右布局，窄屏改为上下布局，宽表在表格区域滚动。沿用基础组件默认样式，必要时使用其公开的 `className` 或 `classNames`。本期不修改 `global.scss`，不借用其他页面的全局选择器，不新增 CSS/SCSS 文件或强制权重覆盖。已有公共组件内部依赖的样式保持原样。

## 六、实施与验收

1. 在正式 SQL 追加 `USER_20261208` 升级段重建 `hrs_system_user`，验证 26 列、`user_id` 主键、账号唯一索引、组织索引和状态约束，并确认 `dept_id`、`last_login_time` 已移除。执行前确认用户表为空，先 `--plan` 预检再带备份 `--apply`。
2. 在原 DTO、VO、Service 和 Mapper 内调整用户接口，写入 DTO 移除 `enterpriseId` 并改为服务端从组织继承。同步修改组织成员引用检查（`countUsers` 使用 `organization_id`）及组织改名同步用户 `organization_name` 的流程。用临时 SQLite 集成验证新增、查询、换组织、离职和逻辑删除。
3. 实现用户页并联调组织树。覆盖直属与下级筛选、无组织用户、分页和刷新、全部新增字段的回填与清空、证件字段禁用态，以及账号重复、组织被占用和组织改名同步。
4. 验证用户列表 POST 和写操作经本机代理代传 CSRF，组织列表仍可查询。验证密码不进入响应、列表不含证件号码、未授权请求被拒绝。前端检查命名、状态归属、样式来源和三语一致性，覆盖浅色、深色及窄屏。执行受影响的 Java 集成测试和 Web 测试、lint、build，PR 附页面截图。

回滚时按部署批次一并恢复数据库升级前备份和对应 Java、Web 版本。切换后如果已经录入用户，回滚前先保全新增数据。

## 七、关联资料

- [组织管理页面设计与实施方案](system_org_management.md)
- [现有用户管理服务与鉴权](../../engineering/java_user_management_case.md)
- [现有用户和组织表 SQL](../../../java/hrs-system-service/sql/hrs-system-service.sql)
- 交互参考 Newsee `micro-frontend/micro_system` 的 `systemOrgEmployee` 页面，数据语义参考 `backend/newsee-system` 的 `ns_system_user`。
