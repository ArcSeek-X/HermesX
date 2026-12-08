/**
 * 从组织树派生用户页需要的表格、表单与组织候选项。
 *
 * 职责边界：
 * - 只做纯数据转换，不发请求、不持有状态；
 * - 组织候选项必须基于完整树，不能用列表筛选结果，否则合法组织会被误排除；
 * - 写入字段与详情字段严格分离，审计字段、organizationName 与 enterpriseId 不进入保存请求体。
 */

import type { UserDetailDef, UserOrganizationNodeDef, UserWriteDef } from '@/types/systemUser';

/** 组织选项：value 对齐 HrsSelectOptionDef.value（选项值），label 为完整层级路径。 */
export interface UserOrganizationOptionDef {
  value: string;
  label: string;
}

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

/**
 * 按组织主键深度优先查找节点，找到后立即结束遍历。
 *
 * @param organizationNodesData - 要查找的组织树或子树的节点列表
 * @param organizationId - 目标组织的主键
 * @returns 匹配的组织节点，未找到时返回 undefined
 */
export function findUserOrganizationNodeFn(
  organizationNodesData: UserOrganizationNodeDef[],
  organizationId: number,
): UserOrganizationNodeDef | undefined {
  for (const organizationNodeData of organizationNodesData) {
    if (organizationNodeData.organizationId === organizationId) return organizationNodeData;
    const organizationChildData = findUserOrganizationNodeFn(organizationNodeData.children, organizationId);
    if (organizationChildData) return organizationChildData;
  }
}

/**
 * 生成组织候选项，label 为用 ' / ' 连接的完整层级路径，用于区分同名节点。
 * 停用节点仍进入候选，但由调用方按「新增不可选、编辑可保留」控制可选项。
 *
 * @param organizationRootNodesData - 完整组织树的根节点列表，不能传筛选后的当前页
 * @returns 供 HrsSelect 消费的组织选项数组
 */
export function buildUserOrganizationOptionDataFn(
  organizationRootNodesData: UserOrganizationNodeDef[],
): UserOrganizationOptionDef[] {
  const organizationOptionData: UserOrganizationOptionDef[] = [];

  /**
   * 遍历当前层，将节点及其完整层级路径加入候选列表。
   * @param organizationNodesData - 当前层待遍历的组织节点
   * @param organizationParentNames - 从根组织到当前层父节点的名称路径
   */
  function collectUserOrganizationOptions(
    organizationNodesData: UserOrganizationNodeDef[],
    organizationParentNames: string[],
  ): void {
    for (const organizationNodeData of organizationNodesData) {
      const organizationPathNames = [...organizationParentNames, organizationNodeData.name];
      organizationOptionData.push({
        value: String(organizationNodeData.organizationId),
        label: organizationPathNames.join(' / '),
      });
      collectUserOrganizationOptions(organizationNodeData.children, organizationPathNames);
    }
  }

  collectUserOrganizationOptions(organizationRootNodesData, []);
  return organizationOptionData;
}

/**
 * 按关键词过滤组织树：保留命中节点的祖先，方便用户理解层级。
 *
 * @param organizationNodesData - 待过滤的组织树
 * @param userKeywordText - 已去空白的搜索关键词
 * @returns 过滤后的组织树；关键词为空时原样返回
 */
export function filterUserOrganizationTreeFn(
  organizationNodesData: UserOrganizationNodeDef[],
  userKeywordText: string,
): UserOrganizationNodeDef[] {
  if (!userKeywordText) return organizationNodesData;
  const userLowerKeywordText = userKeywordText.toLowerCase();

  /**
   * @param organizationNodesData - 当前层待过滤节点
   * @returns 命中节点及其祖先组成的子树
   */
  function filterNodes(organizationNodesData: UserOrganizationNodeDef[]): UserOrganizationNodeDef[] {
    const organizationMatchedData: UserOrganizationNodeDef[] = [];
    for (const organizationNodeData of organizationNodesData) {
      const organizationChildData = filterNodes(organizationNodeData.children);
      const isOrganizationMatchedState = organizationNodeData.name.toLowerCase().includes(userLowerKeywordText);
      if (isOrganizationMatchedState) {
        // 命中节点保留完整子树，方便继续下钻。
        organizationMatchedData.push(organizationNodeData);
      } else if (organizationChildData.length > 0) {
        organizationMatchedData.push({ ...organizationNodeData, children: organizationChildData });
      }
    }
    return organizationMatchedData;
  }

  return filterNodes(organizationNodesData);
}
