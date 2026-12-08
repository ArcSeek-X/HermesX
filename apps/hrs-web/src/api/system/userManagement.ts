/**
 * 用户管理 API：分页查询、详情、新增、编辑与逻辑删除。
 *
 * 设计要点：
 * - 网络 JSON 不受 TypeScript 约束，所有入口响应在边界处按用户契约校验，异常数据直接报错；
 * - 业务码（resultCode）原样保留在 UserApiError 中，由页面映射到提示文案；
 * - 读操作跳过缓存，避免写入后列表与详情读到旧数据；
 * - 组织树复用 organizationApi，不在本文件重复实现。
 */

import axios from 'axios';
import apiClient from '@/api';
import type {
  UserCreateDef,
  UserDetailDef,
  UserPageDef,
  UserQueryDef,
  UserRowDef,
  UserStatusDef,
  UserWriteDef,
} from '@/types/systemUser';

const USER_API_ENDPOINT = '/api/system/user';
/** 用户数据变动频繁；错误处理交给调用方，避免 API 层弹窗覆盖业务码对应的页面文案。 */
const USER_REQUEST_OPTIONS = { skipCache: true, handleErrorLocally: true };
const MAX_USER_PAGE_SIZE = 100;
const MAX_USER_ORDER = 2147483647;
const MAX_USER_AGE = 150;

/** 列表行的可空文本字段：后端允许返回 null，但不允许返回数字或对象。 */
const USER_ROW_OPTIONAL_TEXT_FIELDS = [
  'userNickname',
  'userPhone',
  'userEmail',
  'userAvatar',
  'userCertificateType',
  'userCertificateNumber',
  'organizationName',
  'userPosition',
  'userJob',
  'userRemark',
] as const;
/** 后端写入并返回的审计字符串字段，缺失即视为契约不符。 */
const USER_AUDIT_TEXT_FIELDS = ['createBy', 'updateBy', 'createTime', 'updateTime'] as const;

/** 携带服务端业务码的异常：业务失败、响应契约不符或服务不可达时统一抛出。 */
export class UserApiError extends Error {
  readonly resultCode: string;

  /**
   * @param resultCode - 服务端业务码，或本地契约码 INVALID_RESPONSE / SERVICE_UNAVAILABLE
   * @param errorMsg - 排查用的错误说明，不直接作为页面提示
   */
  constructor(resultCode: string, errorMsg: string) {
    super(errorMsg);
    this.name = 'UserApiError';
    this.resultCode = resultCode;
  }
}

/** 把未知响应收敛为对象；数组、null 与基本类型均不符合通用响应契约。 */
function requireUserRecordFn(userResponseData: unknown): Record<string, unknown> {
  if (userResponseData === null || typeof userResponseData !== 'object' || Array.isArray(userResponseData)) {
    throw new UserApiError('INVALID_RESPONSE', 'Invalid user response');
  }
  return userResponseData as Record<string, unknown>;
}

/** 主键、排序、分页等数值必须是可无损表示且不小于下限的整数。 */
function isSafeUserIntegerFn(fieldValue: unknown, minimumValue: number, maximumValue = Number.MAX_SAFE_INTEGER): fieldValue is number {
  return typeof fieldValue === 'number'
    && Number.isSafeInteger(fieldValue)
    && fieldValue >= minimumValue
    && fieldValue <= maximumValue;
}

/** 可空整数字段：null 合法，非 null 时必须落在范围内。 */
function isNullableUserIntegerFn(fieldValue: unknown, minimumValue: number, maximumValue: number): boolean {
  return fieldValue === null || isSafeUserIntegerFn(fieldValue, minimumValue, maximumValue);
}

/** 用户契约断言：不通过即以 INVALID_RESPONSE 抛出，不用空数据掩盖联调问题。 */
function assertUserContractFn(isValidState: boolean, contractErrorMsg: string): asserts isValidState {
  if (!isValidState) throw new UserApiError('INVALID_RESPONSE', contractErrorMsg);
}

/** 校验列表行的公共字段：状态、组织归属与排序必须落在契约范围。 */
function assertUserRowContractFn(userRowData: Record<string, unknown>): void {
  assertUserContractFn(isSafeUserIntegerFn(userRowData.userId, 1), 'Invalid user id');
  assertUserContractFn(typeof userRowData.userAccount === 'string' && userRowData.userAccount.trim().length > 0, 'Invalid user account');
  assertUserContractFn(typeof userRowData.userName === 'string' && userRowData.userName.trim().length > 0, 'Invalid user name');
  assertUserContractFn(
    userRowData.userEmploymentState === 0 || userRowData.userEmploymentState === 1,
    'Invalid user employment state',
  );
  assertUserContractFn(userRowData.userStatus === 0 || userRowData.userStatus === 1, 'Invalid user status');
  assertUserContractFn(isSafeUserIntegerFn(userRowData.userOrder, 0, MAX_USER_ORDER), 'Invalid user order');
  assertUserContractFn(isNullableUserIntegerFn(userRowData.organizationId, 1, Number.MAX_SAFE_INTEGER), 'Invalid organization id');
  assertUserContractFn(isNullableUserIntegerFn(userRowData.enterpriseId, 1, Number.MAX_SAFE_INTEGER), 'Invalid enterprise id');
  assertUserContractFn(isNullableUserIntegerFn(userRowData.userSex, 0, 1), 'Invalid user sex');
  assertUserContractFn(isNullableUserIntegerFn(userRowData.userAge, 0, MAX_USER_AGE), 'Invalid user age');
  for (const userFieldName of USER_ROW_OPTIONAL_TEXT_FIELDS) {
    const userTextFieldValue = userRowData[userFieldName];
    assertUserContractFn(userTextFieldValue === null || typeof userTextFieldValue === 'string', `Invalid user field ${userFieldName}`);
  }
}

/**
 * 按白名单挑选字段，避免把服务端多返回的字段（例如密码哈希）透传给调用方。
 *
 * @param userSourceData - 已通过字段校验的响应对象
 * @param userFieldNamesData - 需要保留的字段名
 * @returns 只包含白名单字段的新对象
 */
function pickUserFieldsFn<T>(userSourceData: Record<string, unknown>, userFieldNamesData: readonly string[]): T {
  const userPickedData: Record<string, unknown> = {};
  for (const userFieldName of userFieldNamesData) userPickedData[userFieldName] = userSourceData[userFieldName];
  return userPickedData as T;
}

/** 列表行的白名单字段。 */
const USER_ROW_FIELD_NAMES = [
  'userId',
  'userAccount',
  'userName',
  ...USER_ROW_OPTIONAL_TEXT_FIELDS,
  'userSex',
  'userAge',
  'organizationId',
  'enterpriseId',
  'userEmploymentState',
  'userStatus',
  'userOrder',
] as const;

/** 详情在列表字段之外追加审计字段。 */
const USER_DETAIL_FIELD_NAMES = [
  ...USER_ROW_FIELD_NAMES,
  ...USER_AUDIT_TEXT_FIELDS,
] as const;

/**
 * 校验并规范化单个用户列表行。
 * @param userRowResponseData - 服务端返回的行记录（未知结构）
 * @returns 通过契约校验的列表行
 */
function parseUserRowFn(userRowResponseData: unknown): UserRowDef {
  const userRowData = requireUserRecordFn(userRowResponseData);
  assertUserRowContractFn(userRowData);
  return pickUserFieldsFn<UserRowDef>(userRowData, USER_ROW_FIELD_NAMES);
}

/**
 * 校验并规范化用户详情：在列表行基础上追加审计字段。
 * @param userDetailResponseData - 服务端返回的详情（未知结构）
 * @returns 通过契约校验的详情
 */
function parseUserDetailFn(userDetailResponseData: unknown): UserDetailDef {
  const userDetailData = requireUserRecordFn(userDetailResponseData);
  assertUserRowContractFn(userDetailData);
  for (const userFieldName of USER_AUDIT_TEXT_FIELDS) {
    assertUserContractFn(typeof userDetailData[userFieldName] === 'string', `Invalid user audit field ${userFieldName}`);
  }
  return pickUserFieldsFn<UserDetailDef>(userDetailData, USER_DETAIL_FIELD_NAMES);
}

/**
 * 发起用户请求并解包通用响应包。
 * HTTP 失败时优先保留响应体业务码；无业务码时统一归为 SERVICE_UNAVAILABLE，
 * 使调用方始终能按 resultCode 映射提示，而不是收到裸 axios 错误。
 *
 * @param httpMethodCode - 请求方法：get / post
 * @param userOperationPath - 接口路径（不含公共前缀）
 * @param userRequestData - 请求体；GET 请求不传
 * @returns 通用响应中的 resultData，尚未做业务契约校验
 */
async function requestUserDataFn(
  httpMethodCode: 'get' | 'post',
  userOperationPath: string,
  userRequestData?: unknown,
): Promise<unknown> {
  const userRequestOptionsData = {
    ...USER_REQUEST_OPTIONS,
    method: httpMethodCode,
    url: `${USER_API_ENDPOINT}/${userOperationPath}`,
    ...(userRequestData === undefined ? {} : { data: userRequestData }),
  };

  try {
    const userApiResponseData = await apiClient.request<unknown>(userRequestOptionsData);
    const userApiEnvelopeData = requireUserRecordFn(userApiResponseData.data);
    const userResultCode = userApiEnvelopeData.resultCode;
    const userResultMsg = userApiEnvelopeData.resultMsg;
    assertUserContractFn(
      typeof userResultCode === 'string' && typeof userResultMsg === 'string' && 'resultData' in userApiEnvelopeData,
      'Invalid common response',
    );
    if (userResultCode !== '200') throw new UserApiError(userResultCode, userResultMsg);
    return userApiEnvelopeData.resultData;
  } catch (userRequestErrorData) {
    if (userRequestErrorData instanceof UserApiError) throw userRequestErrorData;
    if (axios.isAxiosError(userRequestErrorData)) {
      const userErrorResponseData = userRequestErrorData.response?.data;
      if (userErrorResponseData && typeof userErrorResponseData === 'object'
        && 'resultCode' in userErrorResponseData && typeof userErrorResponseData.resultCode === 'string') {
        const userErrorMsg = 'resultMsg' in userErrorResponseData ? String(userErrorResponseData.resultMsg ?? '') : '';
        throw new UserApiError(userErrorResponseData.resultCode, userErrorMsg);
      }
    }
    throw new UserApiError('SERVICE_UNAVAILABLE', 'User service unavailable');
  }
}

export const userApi = {
  /**
   * 分页查询用户列表。
   * 分页参数要求原样回显、总页数与总数/页大小自洽，避免页面拿到不自洽的分页状态。
   *
   * @param userQueryData - 页码、页大小与筛选条件
   * @returns 当前页平铺用户记录及分页统计
   */
  async queryUsers(userQueryData: UserQueryDef): Promise<UserPageDef> {
    const userPageData = requireUserRecordFn(await requestUserDataFn('post', 'list-user', userQueryData));
    const { total, pages, pageNum, pageSize } = userPageData;
    assertUserContractFn(
      isSafeUserIntegerFn(total, 0)
        && isSafeUserIntegerFn(pages, 0)
        && isSafeUserIntegerFn(pageNum, 1)
        && isSafeUserIntegerFn(pageSize, 1, MAX_USER_PAGE_SIZE)
        && pages === Math.ceil(total / pageSize)
        && pageNum === userQueryData.pageNum
        && pageSize === userQueryData.pageSize,
      'Invalid user pagination',
    );
    assertUserContractFn(Array.isArray(userPageData.list), 'Invalid user list');

    const userRowListData = userPageData.list.map(parseUserRowFn);
    assertUserContractFn(userRowListData.length <= pageSize && userRowListData.length <= total, 'Invalid user row count');
    return { list: userRowListData, total, pages, pageNum, pageSize };
  },

  /**
   * 获取单个用户详情（含资料与审计字段）。
   * @param userId - 用户主键
   * @returns 校验通过的详情
   */
  async getUser(userId: number): Promise<UserDetailDef> {
    return parseUserDetailFn(await requestUserDataFn('get', `detail-user/${userId}`));
  },

  /**
   * 新增用户。
   * @param userCreateData - 用户写入字段与初始密码，主键由后端生成
   * @returns 后端返回的新增详情
   */
  async createUser(userCreateData: UserCreateDef): Promise<UserDetailDef> {
    return parseUserDetailFn(await requestUserDataFn('post', 'add-user', userCreateData));
  },

  /**
   * 编辑用户：主键随请求体提交，账号与密码不通过该接口修改。
   * @param userId - 待编辑用户主键
   * @param userWriteData - 完整可编辑资料
   * @returns 后端返回的详情
   */
  async editUser(userId: number, userWriteData: UserWriteDef): Promise<UserDetailDef> {
    return parseUserDetailFn(await requestUserDataFn('post', 'edit-user', { ...userWriteData, userId }));
  },

  /**
   * 账号启停：独立动作，只改 user_status，不复用完整编辑契约。
   * @param userId - 目标用户主键
   * @param userStatus - 目标账号状态：1 启用、0 停用
   * @returns 后端返回的详情
   */
  async changeUserStatus(userId: number, userStatus: UserStatusDef): Promise<UserDetailDef> {
    return parseUserDetailFn(await requestUserDataFn('post', 'change-user-status', { userId, userStatus }));
  },

  /**
   * 逻辑删除用户：服务端结果必须严格为 true，避免把格式异常当成删除成功。
   * @param userId - 待删除用户主键
   */
  async deleteUser(userId: number): Promise<void> {
    const userDeleteResult = await requestUserDataFn('post', 'delete-user', { userId });
    assertUserContractFn(userDeleteResult === true, 'Invalid deletion response');
  },
};
