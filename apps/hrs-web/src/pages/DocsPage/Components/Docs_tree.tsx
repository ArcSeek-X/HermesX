/**
 * @file Docs_tree.tsx
 * @description Tree组件交互示例：嵌套数据、图标、尺寸、checkbox、操作菜单与树内拖放。
 * @author Lensgcx (GaoCangxiong)
 */
import { useRef, useState } from 'react';
import type { Selection } from 'react-aria-components';
import { AppPage } from '@components/layout/AppPage';
import { HrsButton, Tree, type TreeNodeDef, type TreeMenuSectionDef } from '@components';
import { useUiLanguage } from '../../../contexts/UiLanguageContext';
import { DocsSection } from '../DocsSection';

/** 初始示例数据；节点id独立于名称，编辑名称不会破坏选择或展开。 */
const treeExampleNodesData: TreeNodeDef[] = [
  { id: 'system', label: '系统管理', icon: 'Folder', expandedIcon: 'FolderOpen', children: [
    { id: 'organization', label: '组织人事', icon: 'Users', children: [
      { id: 'org-record', label: '组织档案', icon: 'FileText' },
      { id: 'approval', label: '审批流程', icon: 'FileCode' },
    ] },
    { id: 'accounts', label: '用户与账号', icon: 'Shield' },
  ] },
  { id: 'research', label: '证券投研', icon: 'Folder', expandedIcon: 'FolderOpen', children: [
    { id: 'market', label: '证券基础', icon: 'Database' },
    { id: 'reports', label: '研究报告', icon: 'FileText' },
  ] },
  { id: 'archive', label: '归档资料（禁用）', icon: 'Archive', isDisabled: true },
];

/** 独立拖拽示例：分类节点可调整顺序，也可移动到其他分组。 */
const treeDragExampleData: TreeNodeDef[] = [
  { id: 'platform', label: '系统平台', icon: 'Folder', expandedIcon: 'FolderOpen', children: [
    { id: 'users', label: '用户管理', icon: 'Users' },
    { id: 'departments', label: '组织管理', icon: 'Building2' },
    { id: 'dictionary', label: '数据字典', icon: 'Database' },
  ] },
  { id: 'investment', label: '投研平台', icon: 'Folder', expandedIcon: 'FolderOpen', children: [
    { id: 'quotes', label: '行情分析', icon: 'Globe' },
    { id: 'documents', label: '研究资料', icon: 'FileText' },
  ] },
];

/** 从当前树读取名称，供拖拽结果展示；不存在的节点返回undefined。 */
function queryTreeNodeLabelFn(treeNodesData: TreeNodeDef[], treeIdCode: string | number): string | undefined {
  for (const treeNodeData of treeNodesData) {
    if (treeNodeData.id === treeIdCode) return treeNodeData.label;
    const treeChildLabelMsg = queryTreeNodeLabelFn(treeNodeData.children ?? [], treeIdCode);
    if (treeChildLabelMsg !== undefined) return treeChildLabelMsg;
  }
  return undefined;
}

/** 本地示例编辑工具；只替换命中的节点，不请求接口或修改原数组。 */
function updateTreeExampleFn(treeNodesData: TreeNodeDef[], treeIdCode: string | number, changeTreeNodeFn: (treeNodeData: TreeNodeDef) => TreeNodeDef | null): TreeNodeDef[] {
  return treeNodesData.flatMap(treeNodeData => {
    if (treeNodeData.id === treeIdCode) {
      const treeNextNodeData = changeTreeNodeFn(treeNodeData);
      return treeNextNodeData ? [treeNextNodeData] : [];
    }
    return [{ ...treeNodeData, children: treeNodeData.children ? updateTreeExampleFn(treeNodeData.children, treeIdCode, changeTreeNodeFn) : undefined }];
  });
}

/** 可直接操作的示例页；数据改变、选择和最近动作均在页面中可见。 */
export default function DocsTreePage() {
  const { t } = useUiLanguage();
  const [treeDemoNodesData, setTreeDemoNodesFn] = useState(treeExampleNodesData);
  const [treeSelectedIdsData, setTreeSelectedIdsFn] = useState<Selection>(new Set(['org-record']));
  const [treeSingleIdsData, setTreeSingleIdsFn] = useState<Selection>(new Set(['accounts']));
  const [treeActionMsg, setTreeActionMsgFn] = useState('拖动节点手柄调整顺序或上级，也可用键盘操作。');
  const treeNextIdRefData = useRef(1);
  /** 拖拽区域使用独立数据，不影响上方的选择和编辑示例。 */
  const [treeDragNodesData, setTreeDragNodesFn] = useState(treeDragExampleData);
  const [treeDragFeedbackMsg, setTreeDragFeedbackMsgFn] = useState('尚未移动节点。');

  /** 菜单只修改本页示例数据；真实业务应在对应Hook中校验并提交接口。 */
  function queryTreeDemoActionsFn(treeNodeData: TreeNodeDef): TreeMenuSectionDef[] {
    return [
      { title: '常规操作', content: [
        { code: 'add', label: '新增下级', actionFn: () => {
          const treeNewIdCode = `new-${treeNextIdRefData.current++}`;
          setTreeDemoNodesFn(treeNodesData => updateTreeExampleFn(treeNodesData, treeNodeData.id, treeParentData => ({ ...treeParentData,
            children: [...(treeParentData.children ?? []), { id: treeNewIdCode, label: `新增分组 ${treeNewIdCode}`, icon: 'FileText' }],
          })));
          setTreeActionMsgFn(`已在「${treeNodeData.label}」下新增节点；展开该节点查看。`);
        } },
        { code: 'edit', label: '编辑名称', actionFn: () => {
          setTreeDemoNodesFn(treeNodesData => updateTreeExampleFn(treeNodesData, treeNodeData.id, treeCurrentData => ({ ...treeCurrentData, label: `${treeCurrentData.label}（已编辑）` })));
          setTreeActionMsgFn(`已编辑「${treeNodeData.label}」。`);
        } },
      ] },
      { title: '危险操作', content: [
        { code: 'delete', label: '删除', variant: 'danger', actionFn: () => {
          const treeRemovedIdsData = new Set<string | number>();
          /** 同时清除被移除子树的选择，避免页面保留失效标识。 */
          function queryTreeRemovedIdsFn(treeRemovedNodeData: TreeNodeDef) {
            treeRemovedIdsData.add(treeRemovedNodeData.id);
            treeRemovedNodeData.children?.forEach(queryTreeRemovedIdsFn);
          }
          queryTreeRemovedIdsFn(treeNodeData);
          setTreeDemoNodesFn(treeNodesData => updateTreeExampleFn(treeNodesData, treeNodeData.id, () => null));
          setTreeSelectedIdsFn(treeIdsData => treeIdsData === 'all' ? new Set() : new Set([...treeIdsData].filter(treeIdCode => !treeRemovedIdsData.has(treeIdCode))));
          setTreeActionMsgFn(`已删除「${treeNodeData.label}」及其下级。`);
        } },
        { code: 'code', label: '查看节点标识', actionFn: () => setTreeActionMsgFn(`节点标识：${treeNodeData.id}`) },
      ] },
    ];
  }

  return (
    <AppPage>
      <div className="flex flex-col gap-6">
        <header>
          <h1 className="text-lg font-semibold text-primary-text">{t('layout.nav.development.docsTree.title')}</h1>
          <p className="mt-1 text-xs text-secondary-text">基于 HeroUI Pro FileTree。节点数据采用递归数组，交互状态由页面按需控制。</p>
        </header>
        <DocsSection title="嵌套数据、操作菜单、多选与拖放" description="悬停或键盘聚焦节点后打开“…”菜单；选中多项可一起移动。拖放只更新本页，不会写入字典接口。">
          <div className="flex justify-end">
            <HrsButton variant="secondary" onClick={() => {
              setTreeDemoNodesFn(treeExampleNodesData);
              setTreeSelectedIdsFn(new Set(['org-record']));
              setTreeActionMsgFn('示例数据已重置。');
            }}>重置示例</HrsButton>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Tree aria-label="可拖放多选树" items={treeDemoNodesData} size="md" selectionMode="multiple"
              selectedKeys={treeSelectedIdsData} onSelectionChange={setTreeSelectedIdsFn}
              defaultExpandedKeys={['system', 'organization', 'research']}
              nodeActionsFn={queryTreeDemoActionsFn} isDraggable
              onItemsChange={(treeNextData, treeMoveData) => {
                setTreeDemoNodesFn(treeNextData);
                setTreeActionMsgFn(`已移动 ${treeMoveData.nodeIdsData.join('、')}，目标 ${treeMoveData.targetIdCode}，位置 ${treeMoveData.positionCode}。`);
              }} />
            <div className="flex min-w-0 flex-col gap-3 text-xs text-secondary-text">
              <p aria-live="polite">{treeActionMsg}</p>
              <p>选中标识：{treeSelectedIdsData === 'all' ? '全部' : [...treeSelectedIdsData].join('、') || '无'}</p>
              <pre className="max-h-80 overflow-auto rounded-lg bg-muted p-3" aria-label="当前嵌套数据">{JSON.stringify(treeDemoNodesData, null, 2)}</pre>
            </div>
          </div>
        </DocsSection>
        <DocsSection title="拖拽示例：同级排序与调整上级" description="从节点左侧的六点手柄开始拖动；放到行间调整顺序，放到节点上移入其下级。">
          <div className="flex justify-end">
            <HrsButton variant="secondary" onClick={() => {
              setTreeDragNodesFn(treeDragExampleData);
              setTreeDragFeedbackMsgFn('已恢复初始层级和顺序。');
            }}>重置拖拽</HrsButton>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Tree aria-label="拖拽排序与层级树" items={treeDragNodesData} size="md" isDraggable
              defaultExpandedKeys={['platform', 'investment']}
              className="[&_[data-slot=file-tree-drag-handle]]:!opacity-60"
              onItemsChange={(treeNextData, treeMoveData) => {
                const treeMovingLabelsMsg = treeMoveData.nodeIdsData.map(treeIdCode => queryTreeNodeLabelFn(treeDragNodesData, treeIdCode) ?? String(treeIdCode)).join('、');
                const treeTargetLabelMsg = queryTreeNodeLabelFn(treeDragNodesData, treeMoveData.targetIdCode) ?? String(treeMoveData.targetIdCode);
                const treeDropPositionMsg = { before: '之前', after: '之后', on: '的下级' }[treeMoveData.positionCode];
                setTreeDragNodesFn(treeNextData);
                setTreeDragFeedbackMsgFn(`已将「${treeMovingLabelsMsg}」移动到「${treeTargetLabelMsg}」${treeDropPositionMsg}。`);
              }} />
            <div className="flex min-w-0 flex-col gap-3 text-xs text-secondary-text">
              <ol className="list-decimal space-y-2 pl-4">
                <li>同级排序：把「用户管理」拖到「组织管理」下方的行间。</li>
                <li>调整上级：把「数据字典」拖到「投研平台」节点上。</li>
                <li>键盘操作：聚焦拖动手柄，按 Enter 开始，方向键选择位置，Enter 放下，Esc 取消。</li>
              </ol>
              <p role="status">{treeDragFeedbackMsg}</p>
              <pre className="max-h-64 overflow-auto rounded-lg bg-muted p-3" aria-label="拖拽后的树数据">{JSON.stringify(treeDragNodesData, null, 2)}</pre>
            </div>
          </div>
        </DocsSection>
        <DocsSection title="尺寸：sm / md / lg" description="size同时控制文字、节点间距、缩进、图标及操作菜单；默认sm，与表格单元格字号一致。">
          <div className="grid gap-4 md:grid-cols-3">
            {(['sm', 'md', 'lg'] as const).map(treeSizeCode => <div key={treeSizeCode} className="min-w-0 rounded-lg border border-border p-3">
              <p className="mb-2 text-xs text-secondary-text">size={treeSizeCode}</p>
              <Tree aria-label={`${treeSizeCode}尺寸树`} items={treeExampleNodesData} size={treeSizeCode} defaultExpandedKeys={['system']} />
            </div>)}
          </div>
        </DocsSection>
        <DocsSection title="单选与行选择" description="单选checkbox不级联父子；隐藏checkbox后可直接点击行，适合字典分组筛选。">
          <div className="grid gap-4 md:grid-cols-2">
            <Tree aria-label="单选复选框树" items={treeExampleNodesData} selectionMode="single"
              selectedKeys={treeSingleIdsData} onSelectionChange={setTreeSingleIdsFn} defaultExpandedKeys={['system']} />
            <Tree aria-label="单选行树" items={treeExampleNodesData} selectionMode="single" showCheckboxes={false}
              selectedKeys={treeSingleIdsData} onSelectionChange={setTreeSingleIdsFn} defaultExpandedKeys={['system']} />
          </div>
        </DocsSection>
      </div>
    </AppPage>
  );
}
