/**
 * 用户管理 API 契约：字段命名与后端 hrs_system_user 的 26 列一一对应。
 * 主键为 userId；organizationId 是唯一组织归属列，enterpriseId 由所属组织继承。
 */

/** 在职状态：0 离职，1 在职。 */
export type UserEmploymentStateDef = 0 | 1;
/** 账号状态：0 停用，1 启用，由管理员手动维护。 */
export type UserStatusDef = 0 | 1;
/** 性别：0 女，1 男；null 表示未填写。 */
export type UserSexDef = 0 | 1;

/** 新增/编辑提交的字段；userId 由后端生成，编辑时单独提交。 */
export interface UserWriteDef {
  /** 登录账号，创建后不可改 */
  userAccount: string;
  /** 用户姓名，必填 */
  userName: string;
  /** 用户花名，可空 */
  userNickname: string | null;
  /** 联系电话，可空 */
  userPhone: string | null;
  /** 用户邮箱，可空 */
  userEmail: string | null;
  /** 头像地址，可空 */
  userAvatar: string | null;
  /** 性别，可空 */
  userSex: UserSexDef | null;
  /** 年龄，可空 */
  userAge: number | null;
  /** 所属组织主键，null 表示未分配 */
  organizationId: number | null;
  /** 所属岗位名称，可空 */
  userPosition: string | null;
  /** 所属职位名称，可空 */
  userJob: string | null;
  /** 在职状态，1 在职、0 离职 */
  userEmploymentState: UserEmploymentStateDef;
  /** 账号状态，1 启用、0 停用 */
  userStatus: UserStatusDef;
  /** 列表排序，越小越靠前 */
  userOrder: number;
  /** 用户备注，可空 */
  userRemark: string | null;
}

/** 新增时额外提交初始密码；编辑不通过资料接口修改密码。 */
export interface UserCreateDef extends UserWriteDef {
  /** 初始密码，8–64 字符且 UTF-8 不超过 72 字节 */
  userPassword: string;
}

/** 列表行：平铺用户记录，不含密码与审计详情。 */
export interface UserRowDef {
  userId: number;
  userAccount: string;
  userName: string;
  userNickname: string | null;
  userPhone: string | null;
  userEmail: string | null;
  userAvatar: string | null;
  userSex: UserSexDef | null;
  userAge: number | null;
  userCertificateType: string | null;
  userCertificateNumber: string | null;
  organizationId: number | null;
  organizationName: string | null;
  enterpriseId: number | null;
  userPosition: string | null;
  userJob: string | null;
  userEmploymentState: UserEmploymentStateDef;
  userStatus: UserStatusDef;
  userOrder: number;
  userRemark: string | null;
}

/** 详情：列表字段 + 审计字段；密码与删除标记始终不返回。 */
export interface UserDetailDef extends UserRowDef {
  createBy: string;
  updateBy: string;
  createTime: string;
  updateTime: string;
}

/** 用户列表筛选条件：按字段 + 比较方式 + 值描述，对应后端 filterList。 */
export type UserFilterDef =
  | { /** 账号、姓名或花名模糊匹配 */ fieldName: 'keyword'; comparison: 'LIKE'; fieldValue: string }
  | { /** 按所属组织精确匹配 */ fieldName: 'organizationId'; comparison: 'EQUAL'; fieldValue: number }
  | { /** 是否包含所有未删除后代；必须与 organizationId 同时提交 */ fieldName: 'includeDescendants'; comparison: 'EQUAL'; fieldValue: boolean }
  | { /** 按所属企业精确匹配 */ fieldName: 'enterpriseId'; comparison: 'EQUAL'; fieldValue: number }
  | { /** 按在职状态精确匹配 */ fieldName: 'userEmploymentState'; comparison: 'EQUAL'; fieldValue: UserEmploymentStateDef }
  | { /** 按账号状态精确匹配 */ fieldName: 'userStatus'; comparison: 'EQUAL'; fieldValue: UserStatusDef }
  | { /** 按性别精确匹配 */ fieldName: 'userSex'; comparison: 'EQUAL'; fieldValue: UserSexDef }
  | { /** 按岗位名称包含匹配 */ fieldName: 'userPosition'; comparison: 'LIKE'; fieldValue: string }
  | { /** 按职位名称包含匹配 */ fieldName: 'userJob'; comparison: 'LIKE'; fieldValue: string };

/** 用户分页查询条件；pageNum 从 1 开始，filterList 为筛选条件数组。 */
export interface UserQueryDef { pageNum: number; pageSize: number; filterList: UserFilterDef[] }
/** 用户分页结果：list 为平铺用户记录，total/pages 为全量统计。 */
export interface UserPageDef { list: UserRowDef[]; total: number; pages: number; pageNum: number; pageSize: number }

/** 资料弹窗入参：userId 为 null 表示新增；auditDetails 为详情里取到的审计字段。 */
export interface UserEditorDef {
  /** 待编辑用户主键；null 表示新增 */
  userId: number | null;
  /** 表单初始草稿 */
  initialFields: UserWriteDef;
  /** 组织候选项，选项显示完整路径以区分同名节点 */
  organizationCandidates: UserOrganizationNodeDef[];
  /** 编辑时的详情审计字段；新增为 undefined */
  auditDetails?: UserDetailDef;
  /** 是否以只读详情视图打开 */
  isReadOnlyState: boolean;
}

/** 组织树节点：仅保留用户表单与列表需要的字段。 */
export interface UserOrganizationNodeDef {
  organizationId: number;
  /** 上级组织主键，0 为根 */
  parentId: number;
  /** 组织名称 */
  name: string;
  /** 启用状态：1 启用、0 停用 */
  status: 0 | 1;
  /** 所属企业主键，可空 */
  enterpriseId: number | null;
  /** 子组织列表，叶子节点为空数组 */
  children: UserOrganizationNodeDef[];
}

/** 组织树选择通知：选「全部组织」时 organizationId 为 null 且不包含下级。 */
export interface UserOrganizationSelectionDef {
  organizationId: number | null;
  includeDescendants: boolean;
}
