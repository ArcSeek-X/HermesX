# HermesX 用户管理页面设计与实施方案

> 状态：评审稿。
> 页面：`/system/userManagement`。配套页面为 `/system/orgManagement`。
> 服务：Java `hrs-system-service`，使用独立 SQLite 数据库 `hrs_system.db`。

## 一、产品范围与现状

用户管理页用于维护系统用户的账号、资料、组织归属、岗位、职位、在职状态和账号状态。借鉴 Newsee「部门与员工」的左侧组织树与右侧用户列表交互，使用 HermesX 的页面布局和组件。

现有用户页只有页头。Java 已有用户新增、详情、分页、编辑和逻辑删除接口，现有组织页和组织树接口可以复用。以下表结构和接口字段为目标契约。

本期包括用户查询、新增、编辑、换组织、启用、停用及逻辑删除。角色分配、重置密码、批量操作、入离职历史、独立岗位和职位管理、正式登录与会话接入另行设计。页面和接口本期均无最近登录时间。

## 二、用户表与组织关系

### 2.1 完整字段

目标表 `hrs_system_user` 包含 26 个字段。类型采用项目 SQLite 约定，字符串长度、必要的数值范围和枚举由数据库约束与后端校验共同保证。

| 字段 | 类型 | 默认值与约束 | 用途 |
| --- | --- | --- | --- |
| `user_id` | `INTEGER` | 自增主键，正整数 | 用户 ID |
| `user_account` | `VARCHAR(64)` | 必填，去首尾空白后非空，区分大小写，全表唯一 | 登录账号，创建后不可改 |
| `user_name` | `VARCHAR(64)` | 必填，去首尾空白后非空 | 用户姓名 |
| `user_nickname` | `VARCHAR(64)` | 可空 | 用户花名 |
| `user_password` | `VARCHAR(128)` | 必填，只保存 BCrypt 哈希 | 密码 |
| `user_phone` | `VARCHAR(32)` | 可空 | 联系电话 |
| `user_email` | `VARCHAR(128)` | 可空，校验邮箱格式 | 用户邮箱 |
| `user_avatar` | `VARCHAR(500)` | 可空 | 用户头像地址 |
| `user_sex` | `TINYINT` | 可空，`0` 女、`1` 男 | 用户性别 |
| `user_age` | `INTEGER` | 可空，`0–150` 的整数 | 用户年龄 |
| `user_certificate_type` | `VARCHAR(32)` | 可空 | 证件类型编码 |
| `user_certificate_number` | `VARCHAR(64)` | 可空，以文本存储 | 证件号码，保留前导零 |
| `organization_id` | `BIGINT` | 可空，非空时为有效组织主键 | 所属组织 ID |
| `organization_name` | `VARCHAR(100)` | 可空，由服务端同步 | 所属组织名称 |
| `enterprise_id` | `BIGINT` | 可空，非空时为正整数 | 所属企业 ID |
| `user_position` | `VARCHAR(100)` | 可空 | 所属岗位名称，如「华东区供应商付款岗」 |
| `user_job` | `VARCHAR(100)` | 可空 | 所属职位名称，如「应付会计」 |
| `user_employment_state` | `TINYINT` | 非空，默认 `1`，`1` 在职、`0` 离职 | 在职状态 |
| `user_status` | `TINYINT` | 非空，默认 `1`，`1` 启用、`0` 停用 | 账号状态 |
| `user_order` | `INTEGER` | 非空，默认 `0`，非负整数 | 列表排序，越小越靠前 |
| `user_remark` | `VARCHAR(500)` | 可空 | 用户备注 |
| `delete_flag` | `TINYINT` | 非空，默认 `0`，`0` 正常、`1` 逻辑删除 | 删除标记 |
| `create_by` | `VARCHAR(64)` | 非空，不允许空白，由服务端写入 | 创建人 |
| `update_by` | `VARCHAR(64)` | 非空，不允许空白，由服务端写入 | 更新人 |
| `create_time` | `DATETIME` | 非空，默认 `CURRENT_TIMESTAMP` | 创建时间 |
| `update_time` | `DATETIME` | 非空，默认 `CURRENT_TIMESTAMP`，后续由服务端维护 | 更新时间 |

`enterprise_id`、`delete_flag` 及四个审计字段与组织表的名称、类型和约束统一。时间沿用 SQLite 的 UTC 语义。为 `user_account` 建全表唯一索引，为 `(organization_id, delete_flag)` 建索引以支持组织筛选和成员引用检查。

### 2.2 组织关系与数据一致性

- 一个用户最多归属一个组织节点，一个组织可有多个用户。`hrs_system_user.organization_id` 逻辑关联 `hrs_system_organization.organization_id`。用户表仅通过该列表示组织归属。
- 新增或换组织时，后端校验节点存在且未删除，从组织表带入 `organization_name` 和 `enterprise_id`。解除组织归属时，清空组织 ID、组织名称和从组织继承的企业 ID。前端只提交所选 `organizationId`。
- 停用组织可查询其历史成员。新增或调入只能选启用节点，编辑原成员时可以保留原有停用节点或迁出。组织改名与关联用户名称同步在同一事务提交。组织仍有下级或未删除用户时禁止删除，停用、离职用户仍计入引用。
- 岗位表示组织中的工作席位，职位表示工作类别。两列独立维护，本期均存名称。

### 2.3 结构切换

用户表按无存量数据实施。新结构移除 `dept_id` 和 `last_login_time`，无需回填，也不保留旧归属列。现有接口的 `organizationId` 语义随切换更新为组织主键。替换表或移除字段前核验实际用户表为空。若发现数据，停止变更并单独评审处置。组织表结构保持现状，组织成员计数、删除校验和改名同步改用用户表的 `organization_id`。

正式 SQL 通过 [数据库升级工具流程](../../DB/sql_management_and_execution_plan.md)追加升级段，先预检再执行。已登记的历史 SQL 保留原样。升级和 Java、Web 契约一并切换。

## 三、页面与操作

### 3.1 组织树与用户列表

| 区域 | 内容及交互 |
| --- | --- |
| 页头 | 标题「用户管理」与新增按钮，复用 `AppPage`、`PageHeader` 和 `HrsButton` |
| 左侧 | 复用 `Tree` 和组织树接口。默认「全部组织」并查询全部用户，包含未分配用户。选中节点默认查直属用户，可勾选「包含下级」。停用节点标记状态 |
| 右侧筛选 | 复用 `SearchConditions`。账号、姓名或花名关键词，在职状态、账号状态。筛选或切换组织后回到第 1 页 |
| 右侧列表 | 复用 `Table`。展示账号、姓名、花名、所属组织、岗位、职位、联系电话、邮箱、在职状态、账号状态及操作。未分配组织显示「未分配」 |
| 行操作 | 详情、编辑、启用或停用、删除。删除前显示用户名和确认提示 |

查询按 `user_order` 升序、同值按 `user_id` 倒序。组织树和列表分别处理加载与失败，列表区分加载中、空结果与错误状态。提交期间避免重复写入。保存成功后刷新列表，若刷新失败，页面保留操作成功提示并提供重新查询。

### 3.2 新增和编辑

新增时账号、姓名、初始密码必填，顺序默认 `0`，在职状态和账号状态默认启用对应的 `1` 值。若从启用的组织节点发起新增，默认选中该节点。编辑先加载详情并回填完整表单，账号只读，密码不进入编辑请求。选定证件类型和填入证件号码的操作集中在详情和编辑区域，普通列表不展示证件号码。

停用账号不改变在职状态。办理离职时，后端在同一次更新中将账号状态设为停用。离职用户无法直接启用，恢复在职后可另行启用。逻辑删除后不再查询该记录，用户账号仍占用。

## 四、接口契约

复用现有路由和 HTTP 方法。统一响应为 `{ resultCode, resultMsg, resultData }`，成功业务码为字符串 `"200"`。下表出参均指 `resultData`。路径 ID 为正整数。

| 接口 | 方法与路径 | 入参 | 成功出参 |
| --- | --- | --- | --- |
| 获取组织树 | `GET /api/system/organization/get-organization-tree` | Query 可选 `enterpriseId`，页面默认查询全部 | `200`，组织节点树，页面使用 `organizationId`、`name`、`enterpriseId`、`status`、`children` |
| 分页查询用户 | `GET /api/system/users` | Query 可选 `keyword`、`organizationId`、`includeDescendants`、`enterpriseId`、`userEmploymentState`、`userStatus`、`page`、`pageSize` | `200`，`{ rows: UserListItem[], total, page, pageSize }` |
| 获取用户详情 | `GET /api/system/users/{userId}` | Path `userId` | `200`，`UserDetail` |
| 新增用户 | `POST /api/system/users` | JSON 必填 `userAccount`、`userName`、`password`，其余见写入字段 | `201`，`UserDetail`，附 `Location` |
| 编辑用户 | `PUT /api/system/users/{userId}` | Path `userId`。JSON 必填 `userName`、`userEmploymentState`、`userStatus`、`userOrder`，提交完整可编辑资料 | `200`，`UserDetail` |
| 删除用户 | `DELETE /api/system/users/{userId}` | Path `userId`，无请求体 | `200`，`true` |
| 获取 CSRF 令牌 | `GET /api/system/users/csrf` | 现有 Java 管理认证，本机开发代理可代取 | `200`，`{ token, headerName, parameterName }`，直接调用时附对应会话 Cookie |

### 4.1 查询与响应

- `keyword` 最长 128 字符，按账号、姓名或花名字面包含匹配。状态、企业和组织条件取交集。`page` 从 1 开始，默认 1。`pageSize` 默认 20，范围 1–100。
- `includeDescendants` 默认 `false`，为 `true` 时必须同时提交 `organizationId`，统计所选节点及所有未删除后代的成员。列表与总数使用同一套筛选条件。
- `UserListItem` 包含 `userId`、`userAccount`、`userName`、`userNickname`、`userPhone`、`userEmail`、`organizationId`、`organizationName`、`enterpriseId`、`userPosition`、`userJob`、`userEmploymentState`、`userStatus`、`userOrder`。
- `UserDetail` 增加 `userAvatar`、`userAge`、`userSex`、`userCertificateType`、`userCertificateNumber`、`userRemark`、`createBy`、`updateBy`、`createTime`、`updateTime`。密码、密码哈希和删除标记始终不返回。证件号码仅在受管理权限保护的详情与写入结果中返回，日志不记录号码或明文密码。

### 4.2 写入与错误

新增和编辑均可填写 `userNickname`、`userPhone`、`userEmail`、`userAvatar`、`userSex`、`userAge`、`userCertificateType`、`userCertificateNumber`、`organizationId`、`userPosition`、`userJob`、`userRemark`。这些字段传 `null` 或省略时表示无值，完整编辑时会清空对应字段。新增可选 `userEmploymentState`、`userStatus`、`userOrder`，省略使用表默认值。初始密码沿用 8–64 字符且 UTF-8 不超过 72 字节的校验。账号启停复用编辑接口。

组织名称、企业归属和审计字段由服务端写入。旧接口字段 `deptId`、`username`、`nickname`、`status` 等随契约切换不再接收。切换前核对旧调用方，页面和服务端一起交付。

| HTTP | 业务码 | 场景 |
| --- | --- | --- |
| `400` | `INVALID_REQUEST` | 字段、枚举、分页或查询组合非法 |
| `401` / `403` | `UNAUTHENTICATED` / `FORBIDDEN` / `CSRF_INVALID` | 身份、权限或写请求校验失败 |
| `404` | `USER_NOT_FOUND` / `ORGANIZATION_NOT_FOUND` | 用户或组织不存在、已删除 |
| `409` | `USERNAME_EXISTS` | 账号重复 |
| `409` | `ORGANIZATION_DISABLED` / `USER_EMPLOYMENT_STATE_CONFLICT` | 调入停用组织或启用离职用户，新增业务码 |
| `409` | `DEPARTMENT_IN_USE` | 组织管理删除组织时仍有用户关联，沿用现有业务码 |

Java 管理接口继续执行管理身份和 CSRF 校验。本机开发复用已有代理。表内用户与现有管理身份独立，启停是本期的管理状态，正式登录与会话失效规则由认证接入实现。

## 五、实施与验收

1. 更新用户表升级段及测试数据契约，验证 26 列、唯一索引、状态约束和两个旧字段的移除。执行前确认用户表为空。
2. 在原 DTO、VO、Service 和 Mapper 内调整用户接口。同步修改组织成员引用检查及改名流程。用临时 SQLite 集成验证新增、查询、换组织、离职停用和逻辑删除。
3. 实现用户页并联调组织树。覆盖直属与下级筛选、无组织用户、分页和刷新、全部新增字段的回填与清空，以及账号重复、组织被占用和组织改名同步。
4. 验证密码不进入响应、列表不含证件号码、未授权请求被拒绝。执行受影响的 Java 集成测试和 Web 测试、lint、build，PR 附页面截图。

回滚时按部署批次一并恢复数据库升级前备份和对应 Java、Web 版本。切换后如果已经录入用户，回滚前先保全新增数据。

## 六、关联资料

- [组织管理页面设计与实施方案](system_org_management.md)
- [现有用户管理服务与鉴权](../../engineering/java_user_management_case.md)
- [现有用户和组织表 SQL](../../../hrs-system-service/sql/hrs-system-service.sql)
- 交互参考 Newsee `micro-frontend/micro_system` 的 `systemOrgEmployee` 页面，数据语义参考 `backend/newsee-system` 的 `ns_system_user`。
