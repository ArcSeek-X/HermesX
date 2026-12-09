import { describe, expect, it } from 'vitest';
import { createEmptyOrgFormDataFn, buildOrgParentOptionDataFn, countOrgNodesFn, findOrgNodeFn } from '../utils/organizationTree';
import type { OrganizationTreeItemDef } from '@/types/systemOrganization';

function organization(organizationId: number, enterpriseId: number | null, children: OrganizationTreeItemDef[] = []): OrganizationTreeItemDef {
  return { ...createEmptyOrgFormDataFn(), organizationId, enterpriseId, children, name: `组织${organizationId}`, ancestors: '', createBy: 'manager', updateBy: 'manager', createTime: '', updateTime: '' };
}
describe('organization tree derivations', () => {
  it('counts roots and descendants and finds parent nodes by id', () => {
    const nestedOrg = organization(3, 100);
    const tree = [organization(1, 100, [organization(2, 100, [nestedOrg])]), organization(4, 200)];
    expect(countOrgNodesFn(tree)).toBe(4);
    expect(countOrgNodesFn([])).toBe(0);
    expect(findOrgNodeFn(tree, 3)).toBe(nestedOrg);
    expect(findOrgNodeFn(tree, 5)).toBeUndefined();
  });
  it('excludes self, every descendant and other enterprises from edit candidates', () => {
    const tree = [organization(1, 100, [organization(2, 100, [organization(3, 100)])]), organization(4, 200), organization(5, 100)];
    expect(buildOrgParentOptionDataFn(tree, 2, 100).map(candidate => candidate.value)).toEqual(['1', '5']);
  });
});
