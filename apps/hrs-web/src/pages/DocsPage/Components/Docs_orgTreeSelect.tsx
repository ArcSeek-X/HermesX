/**
 * @file Docs_orgTreeSelect.tsx
 * @description OrgTreeSelect 组件文档页：单选、多选、父子关联、尺寸、禁用与表单字段示例，输出用 JsonViewer 展示。
 */

import React, { useEffect, useMemo, useState } from 'react';
import { AppPage } from '@components/layout/AppPage';
import { PageHeader } from '@components/layout/PageLayout/PageHeader';
import { HrsSwitch, JsonViewer, OrgTreeSelect } from '@components';
import { organizationApi } from '@/api/system/organization';
import type { OrganizationTreeItemDef } from '@/types/systemOrganization';
import { useUiLanguage } from '../../../contexts/UiLanguageContext';
import { DocsSection } from '../DocsSection';

/** 初始值案例预先选中的组织数量。 */
const PRESET_ORGANIZATION_COUNT = 3;

/**
 * 停用节点不可选的示例规则：模块级常量保证引用稳定，
 * 避免每次渲染都重建整棵组织节点树。
 * @param organizationNodeData - 组织节点
 * @returns 停用节点返回 true
 */
const isOrgNodeDisabledFn = (organizationNodeData: OrganizationTreeItemDef): boolean =>
  organizationNodeData.status !== 1;

/**
 * 按层级拍平组织树，供初始值案例挑选前若干节点。
 * @param organizationNodesData - 组织树节点
 * @returns 先序排列的组织节点
 */
function flattenOrganizationNodesFn(organizationNodesData: OrganizationTreeItemDef[]): OrganizationTreeItemDef[] {
  return organizationNodesData.reduce<OrganizationTreeItemDef[]>((organizationFlatNodesData, organizationNodeData) => [
    ...organizationFlatNodesData,
    organizationNodeData,
    ...flattenOrganizationNodesFn(organizationNodeData.children),
  ], []);
}

/**
 * 组织选择器组件文档演示页。
 *
 * OrgTreeSelect 自带组织树请求：点击触发器展开弹层，弹层顶部为搜索框，
 * 下方为组织树。selectionMode 切换单选与多选，onChange 回传组织主键数组、节点快照和 nodeCascade。
 * 单选和多选都使用复选框，默认父子独立，可将 nodeCascade 设为 true 开启节点级联。
 */
export const DocsOrgTreeSelectPage: React.FC = () => {  const { t } = useUiLanguage();
  // 单选（受控）
  const [singleIds, setSingleIds] = useState<number[]>([]);
  const [singleNodes, setSingleNodes] = useState<OrganizationTreeItemDef[]>([]);
  // 多选（受控）
  const [multipleIds, setMultipleIds] = useState<number[]>([]);
  const [multipleNodes, setMultipleNodes] = useState<OrganizationTreeItemDef[]>([]);
  // 多选（初始值：默认选中三个树节点，主键由组织树就绪后填充）
  const [presetIds, setPresetIds] = useState<number[]>([]);
  const [presetNodes, setPresetNodes] = useState<OrganizationTreeItemDef[]>([]);
  const [linksParentAndChild, setLinksParentAndChild] = useState(false);
  const [parentChildSelections, setParentChildSelections] = useState<Partial<Record<'single' | 'multiple', {
    nodeCascade: boolean;
    value: number[];
    selectedOrganizations: Pick<OrganizationTreeItemDef, 'organizationId' | 'name'>[];
  }>>>({});

  /**
   * 初始值案例需要真实存在的主键：读取组织树后取前三个节点作为初始选中值。
   * 组件内部仍按受控 value 渲染，所以这里同时回填节点快照用于 JSON 展示。
   */
  useEffect(() => {
    let isCanceledState = false;
    organizationApi.getParentCandidates()
      .then(organizationTreeData => {
        if (isCanceledState) return;
        const organizationPresetNodesData = flattenOrganizationNodesFn(organizationTreeData).slice(0, PRESET_ORGANIZATION_COUNT);
        setPresetIds(organizationPresetNodesData.map(organizationNodeData => organizationNodeData.organizationId));
        setPresetNodes(organizationPresetNodesData);
      })
      .catch(() => {
        // 文档页只演示交互，接口失败时保持空值，避免页面报错。
      });
    return () => {
      isCanceledState = true;
    };
  }, []);

  /** 输出只保留对接业务需要的字段，避免整棵组织树刷屏。 */
  const singleOutputData = useMemo(() => ({
    selectionMode: 'single',
    value: singleIds,
    selectedOrganizations: singleNodes.map(organizationNode => ({
      organizationId: organizationNode.organizationId,
      name: organizationNode.name,
    })),
  }), [singleIds, singleNodes]);

  const multipleOutputData = useMemo(() => ({
    selectionMode: 'multiple',
    value: multipleIds,
    selectedOrganizations: multipleNodes.map(organizationNode => ({
      organizationId: organizationNode.organizationId,
      name: organizationNode.name,
    })),
  }), [multipleIds, multipleNodes]);

  const presetOutputData = useMemo(() => ({
    selectionMode: 'multiple',
    value: presetIds,
    selectedOrganizations: presetNodes.map(organizationNode => ({
      organizationId: organizationNode.organizationId,
      name: organizationNode.name,
    })),
  }), [presetIds, presetNodes]);

  return (
    <AppPage>
      <div className="flex flex-col gap-6">
        <PageHeader
          title={t('layout.nav.development.docsOrgTreeSelect.title')}
          description="组织选择器组件（OrgTreeSelect）：示例覆盖单选、多选与初始值、等高 JSON、父子关联、尺寸、禁用与表单字段。"
        />

        {/* 1. 单选 */}
        <DocsSection
          title="示例一：单选（selectionMode='single'）"
          description={
            <>
              单选使用复选框，选中或取消后自动收起弹层。<code>value</code> 可传单个主键、
              单元素数组或 <code>null</code>，<code>onChange</code> 回传 0 或 1 个主键。
            </>
          }
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            <div className="shrink-0">
              <OrgTreeSelect
                selectionMode="single"
                label="所属组织（单选）"
                placeholder="请选择组织"
                value={singleIds}
                onChange={(organizationIds, organizationNodes) => {
                  setSingleIds(organizationIds);
                  setSingleNodes(organizationNodes);
                }}
                className="max-w-sm"
              />
            </div>
            <div className="min-w-0 flex-1">
              <JsonViewer data={singleOutputData} isNullVisibleState maxHeight="200px" size="xs" />
            </div>
          </div>
        </DocsSection>

        {/* 2. 多选与初始值 */}
        <DocsSection
          title="示例二：多选（默认与初始值）"
          description={
            <>
              多选时树显示复选框，勾选后弹层保持展开以便连续操作；触发器回显与 HrsSelect 一致：
              首个选中项为带 × 的 Chip，其余项折叠为「+ N」。受控模式下给 <code>value</code>
              传主键数组即可预选，右侧示例在组织树加载完成后自动选中前三个节点。
            </>
          }
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-3">
              <span className="text-xs text-secondary-text">默认多选</span>
              <OrgTreeSelect
                className="w-80"
                label="负责组织（多选）"
                placeholder="请选择组织"
                value={multipleIds}
                onChange={(organizationIds, organizationNodes) => {
                  setMultipleIds(organizationIds);
                  setMultipleNodes(organizationNodes);
                }}
              />
              <JsonViewer
                className="h-[200px] [&>div]:h-full"
                data={multipleOutputData}
                isNullVisibleState
                maxHeight="200px"
                size="xs"
              />
            </div>
            <div className="flex min-w-0 flex-col gap-3">
              <span className="text-xs text-secondary-text">多选带初始值</span>
              <OrgTreeSelect
                className="w-80"
                label="负责组织（初始已选三个）"
                placeholder="请选择组织"
                value={presetIds}
                onChange={(organizationIds, organizationNodes) => {
                  setPresetIds(organizationIds);
                  setPresetNodes(organizationNodes);
                }}
              />
              <JsonViewer
                className="h-[200px] [&>div]:h-full"
                data={presetOutputData}
                isNullVisibleState
                maxHeight="200px"
                size="xs"
              />
            </div>
          </div>
        </DocsSection>

        {/* 3. 父子关联 */}
        <DocsSection
          title="示例三：父子关联"
          description={(
            <>
              开启 <code>nodeCascade</code> 后，勾选父级会带选所有可用后代，回传的主键数组只保留父级主键。
              单选只保留一个显式选中项，选择后收起，重新打开可查看带选项。多选可连续勾选多个组织。
              两组选择独立，切换关联开关时会同时清空。<code>onChange</code> 的第三个参数是当前 <code>nodeCascade</code>。
            </>
          )}
        >
          <div className="flex flex-col items-start gap-4">
            <HrsSwitch
              value={linksParentAndChild}
              label={linksParentAndChild ? '父子节点选择关联' : '父子节点选择不关联'}
              aria-label="父子节点选择关联"
              onChange={isLinked => {
                setLinksParentAndChild(isLinked);
                setParentChildSelections({});
              }}
            />
            {/* 共用关联开关，单选和多选分别保存提交值。 */}
            <div className="grid w-full gap-4 lg:grid-cols-2">
              {(['single', 'multiple'] as const).map(selectionMode => {
                const label = selectionMode === 'single' ? '父子关联单选' : '父子关联多选';
                const selection = parentChildSelections[selectionMode] ?? {
                  nodeCascade: linksParentAndChild,
                  value: [],
                  selectedOrganizations: [],
                };

                return (
                  <div key={selectionMode} className="flex min-w-0 flex-col gap-3" role="group" aria-label={label}>
                    <OrgTreeSelect
                      className="w-80 max-w-full"
                      value={selection.value}
                      label={label}
                      selectionMode={selectionMode}
                      nodeCascade={linksParentAndChild}
                      onChange={(value, organizations, nodeCascade) => setParentChildSelections(current => ({
                        ...current,
                        [selectionMode]: {
                          nodeCascade,
                          value,
                          selectedOrganizations: organizations.map(({ organizationId, name }) => ({ organizationId, name })),
                        },
                      }))}
                    />
                    <JsonViewer
                      className="h-[240px] [&>div]:h-full"
                      data={{ selectionMode, ...selection }}
                      size="xs"
                      maxHeight="240px"
                      isNullVisibleState
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </DocsSection>

        {/* 4. 尺寸 */}
        <DocsSection
          title="示例四：尺寸对比"
          description="size 四档控制触发器高度、字号与圆角：xs / sm（默认）/ md / lg。"
        >
          <div className="flex flex-wrap items-end gap-4">
            {(['xs', 'sm', 'md', 'lg'] as const).map(size => (
              <div key={size} className="flex flex-col gap-1">
                <span className="text-xs text-secondary-text">{size}</span>
                <OrgTreeSelect
                  ariaLabel={`选择组织（${size}）`}
                  size={size}
                  value={[]}
                  onChange={() => undefined}
                  placeholder={`组织选择（${size}）尺寸`}
                />
              </div>
            ))}
          </div>
        </DocsSection>

        {/* 5. 禁用 */}
        <DocsSection
          title="示例五：禁用态"
          description={
            <>
              <code>isDisabled</code> 同时禁用触发器与树；禁用时无法展开弹层。
              需要按节点禁用时传 <code>isNodeDisabledFn</code>（如停用组织不可选），
              该函数必须保持稳定引用，返回 true 的节点及其后代在树中不可选。
            </>
          }
        >
          <div className="flex flex-wrap items-start gap-4">
            <OrgTreeSelect
              ariaLabel="选择组织（禁用）"
              isDisabled
              placeholder="已禁用"
              className="w-64"
            />
            <OrgTreeSelect
              ariaLabel="选择组织（停用节点不可选）"
              isNodeDisabledFn={isOrgNodeDisabledFn}
              placeholder="停用节点不可选"
              className="w-64"
            />
          </div>
        </DocsSection>

        {/* 6. 表单字段 */}
        <DocsSection
          title="示例六：表单字段（label / description / errorMessage）"
          description={
            <>
              与 HrsSelect 一致：<code>label</code> 位于触发器上方，<code>description</code> 位于下方；
              传入 <code>errorMessage</code> 时优先展示错误文案，配合 <code>isInvalid</code> 切换字段的无效态样式。
            </>
          }
        >
          <div className="flex flex-wrap items-start gap-6">
            <OrgTreeSelect
              label="所属组织"
              description="可多选；勾选父节点不会自动包含下级"
              value={[]}
              onChange={() => undefined}
              placeholder="请选择组织"
              className="w-64"
            />
            <OrgTreeSelect
              label="负责组织"
              isRequired
              isInvalid
              errorMessage="请至少选择一个组织"
              value={[]}
              onChange={() => undefined}
              placeholder="请选择组织"
              className="w-64"
            />
          </div>
        </DocsSection>

      </div>
    </AppPage>
  );
};

export default DocsOrgTreeSelectPage;
