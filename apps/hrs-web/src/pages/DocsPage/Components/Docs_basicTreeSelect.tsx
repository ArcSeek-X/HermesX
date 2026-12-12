/**
 * @file Docs_basicTreeSelect.tsx
 * @description 开发调试中的基础树选择器示例，使用本地节点演示受控选择和搜索。
 * @author Lensgcx (GaoCangxiong)
 */
import { useState } from 'react';
import type { Key } from 'react-aria-components';
import { HrsSwitch } from '@components/basic/HrsSwitch';
import { JsonViewer } from '@components/basic/JsonViewer';
import type { TreeNodeDef } from '@components/basic/Tree';
import { queryTreeIndexFn } from '@components/basic/Tree/treeDataFactory';
import type { FormSize } from '@components/config/formSize';
import { BasicTreeSelect, type TreeSelectSearchConfig } from '@components/common/TreeSelect/basicTreeSelect';
import { AppPage } from '@components/layout/AppPage';
import { PageHeader } from '@components/layout/PageLayout/PageHeader';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { DocsSection } from '../DocsSection';

const TREE_NODES: TreeNodeDef[] = [
  {
    id: 'design', label: '设计资源', children: [
      { id: 'icons', label: '图标库' },
      { id: 'templates', label: '页面模板' },
    ],
  },
  {
    id: 'docs', label: '项目文档', children: [
      { id: 'guides', label: '开发指南', children: [{ id: 'getting-started', label: '快速开始' }] },
      { id: 'changelog', label: '更新记录' },
    ],
  },
];

/**
 * 按节点名称搜索，并保留命中节点的祖先路径。
 * @param nodes - 待搜索的树节点
 * @param query - 去除首尾空白的搜索词
 * @returns 包含命中节点及其祖先的树
 */
function filterNodes(nodes: TreeNodeDef[], query: string): TreeNodeDef[] {
  return nodes.flatMap(node => {
    if (node.label.includes(query)) return [node];
    const children = node.children ? filterNodes(node.children, query) : [];
    return children.length > 0 ? [{ ...node, children }] : [];
  });
}

const NODE_INDEX = queryTreeIndexFn(TREE_NODES);
const FORM_SIZES: FormSize[] = ['xs', 'sm', 'md', 'lg'];
const CASCADE_MODES = ['single', 'multiple'] as const;
type CascadeMode = (typeof CASCADE_MODES)[number];
const PRESET_KEYS = ['icons', 'changelog', 'getting-started'];
const NODE_SEARCH_CONFIG: TreeSelectSearchConfig = {
  placeholder: '搜索节点名称',
  clearLabel: '清除节点搜索',
  noMatchMessage: '暂无匹配节点',
  filterNodes: query => filterNodes(TREE_NODES, query),
};

/**
 * 生成示例的触发器文案与 JSON 数据。
 * @param selectionMode - 单选或多选模式
 * @param selectedKeys - 当前选中的节点 ID
 * @returns 选中项文案和数据
 */
function describeSelection(selectionMode: 'single' | 'multiple', selectedKeys: Key[]) {
  const selectedNodes = selectedKeys.map(id => ({ id, label: NODE_INDEX.get(id)?.nodeData.label }));
  return {
    label: selectedNodes.map(node => node.label).join('、') || undefined,
    data: { selectionMode, selectedKeys, selectedNodes },
  };
}

/**
 * 展开显式选择，得到弹层内要勾选的节点 ID。
 * @param selectedKeys - 用户显式选择的节点 ID
 * @param nodeCascade - 是否带选可用后代
 * @returns 弹层勾选集合
 */
function getCheckedKeys(selectedKeys: Key[], nodeCascade: boolean) {
  const checkedKeys = new Set(selectedKeys);
  if (nodeCascade) {
    for (const [id, { ancestorsData, isDisabledState }] of NODE_INDEX) {
      if (!isDisabledState && ancestorsData.some(ancestor => checkedKeys.has(ancestor))) checkedKeys.add(id);
    }
  }
  return checkedKeys;
}

/**
 * 从弹层勾选变化提取显式选择。已选父级覆盖其后代。
 * @param selectionMode - 示例的业务选择模式
 * @param selectedKeys - 变更前的显式选择
 * @param checkedKeys - 变更前的弹层勾选集合
 * @param nextCheckedKeys - 弹层回传的勾选集合
 * @returns 变更后的显式选择
 */
function resolveCascadeSelection(
  selectionMode: CascadeMode,
  selectedKeys: Key[],
  checkedKeys: Set<Key>,
  nextCheckedKeys: Set<Key>,
) {
  const addedKeys = [...nextCheckedKeys].filter(key => !checkedKeys.has(key));
  if (selectionMode === 'single' && addedKeys.length > 0) return addedKeys.slice(0, 1);

  const nextSelectedKeys = new Set([...selectedKeys.filter(key => nextCheckedKeys.has(key)), ...addedKeys]);
  return [...nextSelectedKeys].filter(key =>
    !NODE_INDEX.get(key)?.ancestorsData.some(ancestor => nextSelectedKeys.has(ancestor)),
  );
}

/** 基础树选择器 Demo 页。 */
export default function DocsBasicTreeSelectPage() {
  const { t } = useUiLanguage();
  const [singleKeys, setSingleKeys] = useState<Key[]>([]);
  const [multipleKeys, setMultipleKeys] = useState<Key[]>([]);
  const [presetKeys, setPresetKeys] = useState<Key[]>(PRESET_KEYS);
  const [linksParentAndChild, setLinksParentAndChild] = useState(false);
  const [cascadeSelections, setCascadeSelections] = useState<Partial<Record<CascadeMode, Key[]>>>({});
  const [sizeSelections, setSizeSelections] = useState<Partial<Record<FormSize, Key[]>>>({});
  const singleSelection = describeSelection('single', singleKeys);
  const multipleSelection = describeSelection('multiple', multipleKeys);
  const presetSelection = describeSelection('multiple', presetKeys);

  return (
    <AppPage>
      <div className="flex flex-col gap-6">
        <PageHeader
          title={t('layout.nav.development.docsBasicTreeSelect.title')}
          description="使用本地树节点演示 BasicTreeSelect 的受控选择。"
        />

        {/* 示例一：单选与搜索 */}
        <DocsSection
          title="示例一：单选与搜索"
          description="搜索「快速开始」可查看命中的节点及其祖先。选中后弹层自动收起。"
        >
          <div className="flex flex-col gap-4">
            <BasicTreeSelect
              className="w-80 max-w-full shrink-0"
              nodes={TREE_NODES}
              selectedKeys={singleKeys}
              selectedLabel={singleSelection.label}
              label="选择一个节点"
              placeholder="请选择节点"
              selectionMode="single"
              nodeSearchConfig={NODE_SEARCH_CONFIG}
              onSelectionChange={keys => setSingleKeys([...keys])}
            />
            <div className="grid gap-4 lg:grid-cols-2 mt-3">
              <section className="flex min-w-0 flex-col gap-2">
                <h3 className="text-sm text-foreground-dim font-medium">选中结果</h3>
                <JsonViewer
                  className="h-[200px] [&>div]:h-full"
                  data={singleSelection.data}
                  size="xs"
                  maxHeight="200px"
                />
              </section>
              <section className="flex min-w-0 flex-col gap-2">
                <h3 className="text-sm text-foreground-dim font-medium"><code>nodes</code> 下拉树的节点渲染数据结构示例</h3>
                <JsonViewer
                  className="h-[200px] [&>div]:h-full"
                  data={TREE_NODES}
                  size="xs"
                  maxHeight="200px"
                />
              </section>
            </div>
          </div>
        </DocsSection>

        {/* 示例二：多选与初始值 */}
        <DocsSection
          title="示例二：多选与初始值"
          description={<>多选时弹层保持展开，可以连续勾选。右侧示例通过 <code>selectedKeys</code> 预选三个节点，两组选择独立更新。</>}
        >
          <div className="grid gap-4 lg:grid-cols-2">
            {/* 默认多选：初始选中集合为空。 */}
            <div className="flex min-w-0 flex-col gap-3">
              <BasicTreeSelect
                className="w-80 max-w-full shrink-0"
                nodes={TREE_NODES}
                selectedKeys={multipleKeys}
                selectedLabel={multipleSelection.label}
                label="默认多选"
                placeholder="请选择节点（多选）"
                selectionMode="multiple"
                nodeSearchConfig={NODE_SEARCH_CONFIG}
                onSelectionChange={keys => setMultipleKeys([...keys])}
              />
              <JsonViewer className="h-[200px] [&>div]:h-full" data={multipleSelection.data} size="xs" maxHeight="200px" />
            </div>

            {/* 多选带初始值：首屏回显三个预选节点。 */}
            <div className="flex min-w-0 flex-col gap-3">
              <BasicTreeSelect
                className="w-80 max-w-full shrink-0"
                nodes={TREE_NODES}
                selectedKeys={presetKeys}
                selectedLabel={presetSelection.label}
                label="多选带初始值"
                placeholder="请选择节点（多选）"
                selectionMode="multiple"
                nodeSearchConfig={NODE_SEARCH_CONFIG}
                onSelectionChange={keys => setPresetKeys([...keys])}
              />
              <JsonViewer className="h-[200px] [&>div]:h-full" data={presetSelection.data} size="xs" maxHeight="200px" />
            </div>
          </div>
        </DocsSection>

        {/* 示例三：父子关联 */}
        <DocsSection
          title="示例三：父子关联"
          description={<>开启关联后，选中父级会带选可用后代。JSON 中的 <code>selectedKeys</code> 是显式选择，<code>checkedKeys</code> 是弹层中的勾选集合。单选后弹层收起，重新打开可查看带选项。切换开关会清空两组选择。</>}
        >
          <div className="flex flex-col items-start gap-4">
            <HrsSwitch
              value={linksParentAndChild}
              label="父子节点选择关联"
              onChange={isLinked => {
                setLinksParentAndChild(isLinked);
                setCascadeSelections({});
              }}
            />
            <div className="grid w-full gap-4 lg:grid-cols-2">
              {CASCADE_MODES.map(selectionMode => {
                const label = selectionMode === 'single' ? '父子关联单选' : '父子关联多选';
                const selectedKeys = cascadeSelections[selectionMode] ?? [];
                const checkedKeys = getCheckedKeys(selectedKeys, linksParentAndChild);
                const selection = describeSelection(selectionMode, selectedKeys);

                return (
                  <div key={selectionMode} className="flex min-w-0 flex-col gap-3" role="group" aria-label={label}>
                    <BasicTreeSelect
                      className="w-80 max-w-full"
                      nodes={TREE_NODES}
                      selectedKeys={checkedKeys}
                      selectedLabel={selection.label}
                      label={label}
                      selectionMode={linksParentAndChild ? 'multiple' : selectionMode}
                      closeOnSelection={selectionMode === 'single'}
                      nodeSearchConfig={NODE_SEARCH_CONFIG}
                      onSelectionChange={nextCheckedKeys => {
                        const nextSelectedKeys = linksParentAndChild
                          ? resolveCascadeSelection(selectionMode, selectedKeys, checkedKeys, nextCheckedKeys)
                          : [...nextCheckedKeys];
                        if (nextSelectedKeys.length === selectedKeys.length && nextSelectedKeys.every((key, index) => key === selectedKeys[index])) {
                          return false;
                        }
                        setCascadeSelections(current => ({ ...current, [selectionMode]: nextSelectedKeys }));
                      }}
                    />
                    <JsonViewer
                      className="h-[240px] [&>div]:h-full"
                      data={{
                        selectionMode,
                        nodeCascade: linksParentAndChild,
                        selectedKeys,
                        selectedNodes: selection.data.selectedNodes,
                        checkedKeys: [...checkedKeys],
                      }}
                      size="xs"
                      maxHeight="240px"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </DocsSection>

        {/* 示例四：尺寸对比 */}
        <DocsSection
          title="示例四：尺寸对比"
          description={<> <code>size</code> 四档控制触发器高度、字号与圆角：xs / sm（默认）/ md / lg。</>}
        >
          <div className="flex flex-wrap items-end gap-4">
            {FORM_SIZES.map(size => {
              const selectedKeys = sizeSelections[size] ?? [];
              const selectedKey = selectedKeys[0];
              return (
                <BasicTreeSelect
                  key={size}
                  className="w-48 max-w-full"
                  nodes={TREE_NODES}
                  selectedKeys={selectedKeys}
                  selectedLabel={selectedKey === undefined ? undefined : NODE_INDEX.get(selectedKey)?.nodeData.label}
                  label={size === 'sm' ? 'sm（默认）' : size}
                  size={size}
                  onSelectionChange={keys => setSizeSelections(current => ({ ...current, [size]: [...keys] }))}
                />
              );
            })}
          </div>
        </DocsSection>

        {/* 示例五：禁用态 */}
        <DocsSection
          title="示例五：禁用态"
          description={<>启用 <code>isDisabled</code> 后仍会回显已有选择，触发器无法打开弹层。</>}
        >
          <BasicTreeSelect
            className="w-64 max-w-full"
            nodes={TREE_NODES}
            selectedKeys={['icons']}
            selectedLabel="图标库"
            label="已禁用"
            isDisabled
            onSelectionChange={() => undefined}
          />
        </DocsSection>
      </div>
    </AppPage>
  );
}
