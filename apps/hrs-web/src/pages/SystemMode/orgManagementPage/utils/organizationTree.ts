/**
 * 从组织树派生表格、表单与父节点候选数据。
 *
 * 职责边界：
 * - 只做纯数据转换，不发请求、不持有状态；
 * - 父节点候选必须基于完整树，不能用当前页筛选结果，否则合法后代会被误排除；
 * - 写入字段与节点字段严格分离，审计字段与 children 不进入保存请求体。
 */

import type { OrganizationDetailDef, OrganizationFormDef, OrganizationTreeItemDef } from '@/types/systemOrganization';

/** 父节点选项：value 对齐 HrsSelectOptionDef.value（选项值），label 为完整层级路径。 */
export type OrgParentOptionDef = { value: string; label: string };

/**
 * 初始化新增组织的表单字段，默认创建启用的根组织。
 * 可空文本字段使用 null，与后端写入契约一致。
 *
 * @returns 每次调用独立生成的组织表单初始字段
 */
export const createEmptyOrgFormDataFn = (): OrganizationFormDef => ({
  parentId: 0,
  name: '',
  shortName: null,
  code: null,
  email: null,
  phone: null,
  leader: null,
  nature: null,
  type: null,
  remark: null,
  sort: 0,
  status: 1,
  enterpriseId: null,
});

/**
 * 按组织主键深度优先查找节点，找到后立即结束遍历。
 *
 * @param orgNodesData - 要查找的组织树或子树的节点列表
 * @param orgIdCode - 目标组织的主键
 * @returns 匹配的组织树节点，未找到时返回 undefined
 */
export function findOrgNodeFn(orgNodesData: OrganizationTreeItemDef[], orgIdCode: number): OrganizationTreeItemDef | undefined {
  for (const orgNodeData of orgNodesData) {
    if (orgNodeData.organizationId === orgIdCode) return orgNodeData;
    const orgChildData = findOrgNodeFn(orgNodeData.children, orgIdCode);
    if (orgChildData) return orgChildData;
  }
}

/**
 * 递归统计传入节点及其所有后代的数量。
 *
 * @param orgNodesData - 要统计的组织树或子树的节点列表
 * @returns 节点总数，空列表返回 0
 */
export function countOrgNodesFn(orgNodesData: OrganizationTreeItemDef[]): number {
  let orgNodeCount = orgNodesData.length;
  for (const orgNodeData of orgNodesData) {
    orgNodeCount += countOrgNodesFn(orgNodeData.children);
  }
  return orgNodeCount;
}

/**
 * 从完整记录提取表单字段，只保留 OrganizationFormDef 声明的字段。
 * organizationId、审计字段都属于只读数据，不能回填到保存请求体。
 *
 * @param orgDetailData - 详情接口返回的完整组织记录
 * @returns 可直接提交的新增/编辑表单字段
 */
export function buildOrgFormDataFn(orgDetailData: OrganizationDetailDef): OrganizationFormDef {
  return {
    parentId: orgDetailData.parentId,
    name: orgDetailData.name,
    shortName: orgDetailData.shortName,
    code: orgDetailData.code,
    email: orgDetailData.email,
    phone: orgDetailData.phone,
    leader: orgDetailData.leader,
    nature: orgDetailData.nature,
    type: orgDetailData.type,
    remark: orgDetailData.remark,
    sort: orgDetailData.sort,
    status: orgDetailData.status,
    enterpriseId: orgDetailData.enterpriseId,
  };
}

/**
 * 生成父组织候选项。value 为组织主键字符串，label 为用 ' / ' 连接的完整层级路径。
 *
 * 约束：
 * - 编辑时跳过自身整棵子树，防止把组织挂到自己的后代形成环；
 * - 编辑时只保留同企业候选，后端按同一口径校验；
 * - 新增时不按企业过滤，企业归属由用户选定父节点后继承其 enterpriseId。
 *
 * @param orgRootNodesData - 完整组织树的根节点列表，不能传筛选后的当前页
 * @param editingOrgId - 正在编辑的组织主键；null 表示新增
 * @param enterpriseId - 编辑组织所属企业主键；新增时不参与筛选
 * @returns 供 HrsSelect 消费的父节点选项数组
 */
export function buildOrgParentOptionDataFn(
  orgRootNodesData: OrganizationTreeItemDef[],
  editingOrgId: number | null,
  enterpriseId: number | null,
): OrgParentOptionDef[] {
  const orgParentOptionData: OrgParentOptionDef[] = [];

  /**
   * 遍历当前层，将可选节点及其完整层级路径加入候选列表。
   *
   * @param orgNodesData - 当前层待遍历的组织树节点
   * @param orgParentNames - 从根组织到当前层父节点的名称路径
   */
  function collectOrgParentOptions(orgNodesData: OrganizationTreeItemDef[], orgParentNames: string[]): void {
    for (const orgNodeData of orgNodesData) {
      if (orgNodeData.organizationId === editingOrgId) continue;
      const orgPathNames = [...orgParentNames, orgNodeData.name];
      if (editingOrgId === null || orgNodeData.enterpriseId === enterpriseId) {
        orgParentOptionData.push({ value: String(orgNodeData.organizationId), label: orgPathNames.join(' / ') });
      }
      collectOrgParentOptions(orgNodeData.children, orgPathNames);
    }
  }

  collectOrgParentOptions(orgRootNodesData, []);
  return orgParentOptionData;
}
