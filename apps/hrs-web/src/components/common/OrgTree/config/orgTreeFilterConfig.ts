/**
 * 组织树筛选配置：字典编码与「面板草稿 → 服务端 filterList」的转换。
 *
 * 组织管理与组织树筛选共用「系统管理 → 组织管理」下的字典分类。
 *
 * @author Lensgcx (GaoCangxiong)
 */

import type { OrganizationFilterDef } from '@/types/systemOrganization';

/** 组织性质字典分类编码。 */
export const ORG_NATURE_DICT_CODE = 'dt_organizational_nature';
/** 组织类型字典分类编码。 */
export const ORG_TYPE_DICT_CODE = 'dt_organization_type';

/** 筛选面板草稿：空字符串 / 空数组表示该条件不参与过滤。 */
export interface OrgTreeFilterDraftDef {
  /** 组织性质字典编码，EQUAL 匹配 */
  nature: string;
  /** 组织类型字典编码集合，IN 匹配 */
  typeCodes: string[];
  /** 启用状态，EQUAL 匹配 */
  status: '' | 0 | 1;
}

/** 未设置任何条件的初始草稿。 */
export const EMPTY_ORG_TREE_FILTER_DRAFT: OrgTreeFilterDraftDef = { nature: '', typeCodes: [], status: '' };

/**
 * 把面板草稿转成服务端 filterList；未选的条件不提交，避免无意义的空条件。
 * @param orgFilterDraftData - 面板草稿
 * @returns 与组织分页查询同构的筛选条件数组
 */
export function buildOrgTreeFiltersFn(
  orgFilterDraftData: OrgTreeFilterDraftDef,
): OrganizationFilterDef[] {
  const orgTreeFiltersData: OrganizationFilterDef[] = [];
  if (orgFilterDraftData.nature !== '') {
    orgTreeFiltersData.push({
      fieldName: 'nature',
      comparison: 'EQUAL',
      fieldValue: orgFilterDraftData.nature,
    });
  }
  if (orgFilterDraftData.typeCodes.length > 0) {
    orgTreeFiltersData.push({
      fieldName: 'type',
      comparison: 'IN',
      fieldValue: orgFilterDraftData.typeCodes,
    });
  }
  if (orgFilterDraftData.status !== '') {
    orgTreeFiltersData.push({
      fieldName: 'status',
      comparison: 'EQUAL',
      fieldValue: orgFilterDraftData.status,
    });
  }
  return orgTreeFiltersData;
}

/** 草稿是否已设置条件，用于筛选入口的高亮提示。 */
export function hasOrgTreeFiltersFn(orgFilterDraftData: OrgTreeFilterDraftDef): boolean {
  return buildOrgTreeFiltersFn(orgFilterDraftData).length > 0;
}
