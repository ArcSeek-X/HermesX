/**
 * 初始化用户表单字段，并从用户详情提取可写字段。
 *
 * 职责边界：
 * - 只做纯数据转换，不发请求、不持有状态；
 * - 组织候选项由 OrgSelectTree 自行请求装配，这里不再生成扁平选项；
 * - 写入字段与详情字段严格分离，审计字段、organizationName 与 enterpriseId 不进入保存请求体。
 */

import type { UserDetailDef, UserWriteDef } from '@/types/systemUser';

/**
 * 初始化新增用户的表单字段：在职、启用，排序 0，可空字段为 null。
 * @returns 每次调用独立生成的用户表单初始字段
 */
export const createEmptyUserWriteDataFn = (): UserWriteDef => ({
  userAccount: '',
  userName: '',
  userNickname: null,
  userPhone: null,
  userEmail: null,
  userAvatar: null,
  userSex: null,
  userAge: null,
  organizationId: null,
  userPosition: null,
  userJob: null,
  userEmploymentState: 1,
  userStatus: 1,
  userOrder: 0,
  userRemark: null,
});

/**
 * 从详情提取可编辑字段，只保留 UserWriteDef 声明的字段。
 * userId、organizationName、enterpriseId、证件字段与审计字段属于只读数据，不能回填到保存请求体。
 *
 * @param userDetailData - 详情接口返回的用户记录
 * @returns 可直接提交的新增/编辑字段
 */
export function buildUserWriteDataFn(userDetailData: UserDetailDef): UserWriteDef {
  return {
    userAccount: userDetailData.userAccount,
    userName: userDetailData.userName,
    userNickname: userDetailData.userNickname,
    userPhone: userDetailData.userPhone,
    userEmail: userDetailData.userEmail,
    userAvatar: userDetailData.userAvatar,
    userSex: userDetailData.userSex,
    userAge: userDetailData.userAge,
    organizationId: userDetailData.organizationId,
    userPosition: userDetailData.userPosition,
    userJob: userDetailData.userJob,
    userEmploymentState: userDetailData.userEmploymentState,
    userStatus: userDetailData.userStatus,
    userOrder: userDetailData.userOrder,
    userRemark: userDetailData.userRemark,
  };
}
