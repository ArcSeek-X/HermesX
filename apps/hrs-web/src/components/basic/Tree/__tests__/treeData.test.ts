/**
 * @file treeData.test.ts
 * @description 验证拖放的层级、顺序、禁用和防环边界，使用真实不可变数据算法。
 * @author Lensgcx (GaoCangxiong)
 */
import { expect, it } from 'vitest';
import { queryTreeIndexFn, updateTreeMoveFn } from '../treeDataFactory';
import type { TreeMoveDef, TreeNodeDef } from '..';

/** 新建每次测试的数据，避免不同用例意外共享写入。 */
function createTreeFixtureFn(): TreeNodeDef[] {
  return [{ id: 'a', label: '系统', children: [{ id: 'a1', label: '组织', children: [{ id: 'a11', label: '研发' }] }, { id: 'a2', label: '账号' }] },
    { id: 'b', label: '投研', children: [] }, { id: 'c', label: '归档', isDisabled: true, children: [{ id: 'c1', label: '历史' }] }];
}

it('moves a subtree across parents without modifying input data', () => {
  const treeSourceData = createTreeFixtureFn();
  const treeBeforeMsg = JSON.stringify(treeSourceData);
  const treeNextData = updateTreeMoveFn(treeSourceData, { nodeIdsData: ['a1'], targetIdCode: 'b', positionCode: 'on' });
  expect(treeNextData[0].children?.map(treeNodeData => treeNodeData.id)).toEqual(['a2']);
  expect(treeNextData[1].children?.[0].children?.[0].id).toBe('a11');
  expect(JSON.stringify(treeSourceData)).toBe(treeBeforeMsg);
});

it('moves siblings before and after targets and preserves source order', () => {
  const treeSourceData = createTreeFixtureFn();
  const treeNextData = updateTreeMoveFn(treeSourceData, { nodeIdsData: ['b', 'a2', 'a1'], targetIdCode: 'c', positionCode: 'before' });
  // 禁用节点不能作为目标。
  expect(treeNextData).toBe(treeSourceData);
  const treeReorderedData = updateTreeMoveFn(treeSourceData, { nodeIdsData: ['a2'], targetIdCode: 'a1', positionCode: 'before' });
  expect(treeReorderedData[0].children?.map(treeNodeData => treeNodeData.id)).toEqual(['a2', 'a1']);
  const treeMultiData = updateTreeMoveFn([...treeSourceData, { id: 'd', label: '交易' }], { nodeIdsData: ['b', 'a2', 'a1'], targetIdCode: 'd', positionCode: 'after' });
  expect(treeMultiData.map(treeNodeData => treeNodeData.id)).toEqual(['a', 'c', 'd', 'a1', 'a2', 'b']);
});

it('moves parent and selected descendants once, as a complete subtree', () => {
  const treeNextData = updateTreeMoveFn(createTreeFixtureFn(), { nodeIdsData: ['a1', 'a', 'a11'], targetIdCode: 'b', positionCode: 'on' });
  expect(treeNextData[0].id).toBe('b');
  expect(treeNextData[0].children?.map(treeNodeData => treeNodeData.id)).toEqual(['a']);
  expect(treeNextData[0].children?.[0].children?.[0].children?.[0].id).toBe('a11');
});

it.each<TreeMoveDef>([
  { nodeIdsData: ['a'], targetIdCode: 'a11', positionCode: 'on' },
  { nodeIdsData: ['a'], targetIdCode: 'a', positionCode: 'after' },
  { nodeIdsData: ['c1'], targetIdCode: 'b', positionCode: 'on' },
  { nodeIdsData: ['missing'], targetIdCode: 'b', positionCode: 'on' },
  { nodeIdsData: ['a'], targetIdCode: 'missing', positionCode: 'on' },
  { nodeIdsData: ['a1'], targetIdCode: 'a2', positionCode: 'before' },
])('rejects cyclic, disabled, unknown or unchanged moves: %j', treeMoveData => {
  const treeSourceData = createTreeFixtureFn();
  expect(updateTreeMoveFn(treeSourceData, treeMoveData)).toBe(treeSourceData);
});

it('rejects duplicate ids but keeps numeric and string ids distinct', () => {
  expect(() => queryTreeIndexFn([{ id: 1, label: 'a', children: [{ id: 1, label: 'b' }] }])).toThrow('id重复');
  expect(queryTreeIndexFn([{ id: 1, label: 'a' }, { id: '1', label: 'b' }]).size).toBe(2);
});
