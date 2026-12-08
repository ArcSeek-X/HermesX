/**
  * 数据字典分组树组件：自请求分组数据、自管理分组增删改，对外只发选择/变更通知。
  * 多根数据统一放到“全部”虚拟根节点下展示；虚拟根承载筛选与新增一级分组入口，
  * 自身不是业务记录，不会被读写到服务端。
  */
import { useMemo, useState } from 'react';
import type { Key } from 'react-aria-components';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Tree, type TreeNodeDef, type TreeMenuSectionDef } from '@components/basic/Tree';
import { ScrollShadow } from '@components/basic/ScrollShadow';
import { HrsInput } from '@components/basic/HrsInput';
import { filterDictCategoriesFn, normalizeDictSearchFn, queryDictExpandedIdsFn, queryDictSearchIndexFn } from './dictTreeSearch';
import { HrsButton } from '@components/basic/HrsButton';
import { Modal } from '@components';
import { useDictTree } from '@/hooks/components/useDictTree';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { cn } from '@/utils/cn';
import type { DictCategoryDef } from './dictCategoryTree.types';
import { DictEditorDialog } from '../dictEditorDialog';
import { dictionaryErrorMessageFn } from '../../config/dictMsgMapper';
import type { DictCategoryTreeProps } from './dictCategoryTree.types';

export type { DictCategoryTreeProps, DictCategoryTreeChangeDef } from './dictCategoryTree.types';

/**
  * 虚拟“全部”节点的 ID。
  * 真实分组 ID 均为正整数，故用 0 作保留值；它只用于清空筛选、作为新增一级分组的入口。
  */
const DICT_ALL_ID_CODE = 0;

/**
  * 把服务端分组记录递归适配成 Tree 的节点结构。
  * data 字段保留原始分组记录，供操作菜单读取 id 与业务字段，避免菜单再按 id 回查。
  */
function queryDictTreeNodesFn(dictCategoriesData: DictCategoryDef[]): TreeNodeDef<DictCategoryDef>[] {
  return dictCategoriesData.map(dictCategoryData => ({
    id: dictCategoryData.id,
    label: dictCategoryData.dictCategoryName,
    data: dictCategoryData,
    children: queryDictTreeNodesFn(dictCategoryData.children),
  }));
}

/**
  * 分组树入口：引入即自带请求与分组管理，调用方只需接收通知、传入禁用态。
  * @param onDictCategoryChangeFn 选中分组变化的通知，携带分组 ID 与业务编码
  * @param onDictTreeChangeFn 树加载/写入后的通知，携带只读快照与操作类型
  * @param isDictDisabledState 外部禁用态，如页面写入中，叠加内部写入/准备态
  * @param size 节点尺寸，默认 sm
  * @param className 根容器样式类
  */
export function DictCategoryTree({
  onDictCategoryChangeFn,
  onDictTreeChangeFn,
  isDictDisabledState = false,
  size = 'sm',
  className,
}: DictCategoryTreeProps) {
  const { t } = useUiLanguage();
  /** 请求、增删改、详情准备等状态全部收敛在 hook 内，组件只做展示与交互分发。 */
  const dictTreeHook = useDictTree({ onDictCategoryChangeFn, onDictTreeChangeFn });
  /** 查询失败时保留已有树展示，仅在工具栏额外给出重试入口。 */
  const isDictQueryFailedState = dictTreeHook.dictQueryErrorData != null;
  /** 外部禁用、写入中、详情准备中都不允许交互，避免写入过程中状态与结果不一致。 */
  const isDictInteractionDisabledState = isDictDisabledState || dictTreeHook.isDictWritingState || dictTreeHook.isDictPreparingState;
  /** 是否包装“全部”以完整接口数据为准，搜索结果减少时仍保留原有层级。 */
  const hasDictAllRootState = dictTreeHook.dictCategoriesData.length > 1;

  /** 搜索只作用于树展示；不改变选择、右侧分类条件或接口快照。 */
  const [dictSearchMsg, setDictSearchFn] = useState('');
  const dictSearchCode = normalizeDictSearchFn(dictSearchMsg);
  const dictSearchIndexData = useMemo(() => queryDictSearchIndexFn(dictTreeHook.dictCategoriesData), [dictTreeHook.dictCategoriesData]);
  const dictFilteredCategoriesData = useMemo(() => filterDictCategoriesFn(dictTreeHook.dictCategoriesData, dictSearchCode, dictSearchIndexData), [dictTreeHook.dictCategoriesData, dictSearchCode, dictSearchIndexData]);
  /** 搜索和普通浏览分别记录展开状态，清空搜索后恢复原来的展开状态。 */
  const [dictNormalExpansionData, setDictNormalExpansionFn] = useState<{ context: string; keys: Set<Key> } | null>(null);
  const [dictSearchExpansionData, setDictSearchExpansionFn] = useState<{ context: string; keys: Set<Key> } | null>(null);

  /**
  * 构造渲染用节点：多根才包一层“全部”虚拟根，单根直接用真实节点。
  * 注意这里只改变展示结构，hook 对外通知的 dictCategoriesData 始终是真实分组快照。
  */
  const dictTreeNodesData = useMemo(() => {
    const dictNodesData = queryDictTreeNodesFn(dictFilteredCategoriesData);
    return hasDictAllRootState && dictNodesData.length > 0
      ? [{ id: DICT_ALL_ID_CODE, label: t('component.dictCategoryTree.all'), children: dictNodesData }]
      : dictNodesData;
  }, [dictFilteredCategoriesData, hasDictAllRootState, t]);

  /** 默认展开“全部”虚拟根与第一个真实根，让用户直接看到分组入口；其余保持折叠。 */
  const dictDefaultExpandedIdsData = [
    ...(hasDictAllRootState ? [DICT_ALL_ID_CODE] : []),
    ...dictTreeHook.dictCategoriesData.slice(0, 1).map(dictCategoryData => dictCategoryData.id),
  ];
  /**
  * 用虚拟根的有无作为 Tree 的 key：增删根分组导致结构变化时重建组件以重置展开态；
  * 同结构下的数据刷新则保留用户手动展开/折叠的状态。
  */
  const dictTreeStructureCode = hasDictAllRootState ? 'with-all-root' : 'without-all-root';
  const dictExpansionContextCode = `${dictTreeStructureCode}:${dictSearchCode}`;
  const dictExpansionData = dictSearchCode ? dictSearchExpansionData : dictNormalExpansionData;
  const dictExpandedIdsData = dictExpansionData?.context === dictExpansionContextCode ? dictExpansionData.keys
    : new Set<Key>(dictSearchCode ? [...(hasDictAllRootState ? [DICT_ALL_ID_CODE] : []), ...queryDictExpandedIdsFn(dictFilteredCategoriesData)] : dictDefaultExpandedIdsData);

  /** 受控选中项：单根且未选中时为空集合，其余情况同步当前分组 ID（含虚拟根 0）。 */
  const dictSelectedIdsData = hasDictAllRootState || dictTreeHook.dictCategoryId !== DICT_ALL_ID_CODE
    ? [dictTreeHook.dictCategoryId]
    : [];

  /**
   * 按节点生成操作菜单：虚拟根只提供“新增分组”（作为一级分组），
   * 真实分组分两块展示：常规操作（新增下级、编辑）与危险操作（删除），块间用分隔线隔开。
   */
  function queryDictTreeActionsFn(dictNodeData: TreeNodeDef<DictCategoryDef>): TreeMenuSectionDef[] {
    if (dictNodeData.id === DICT_ALL_ID_CODE) {
      return [{
        content: [{
          code: 'add', label: `${t('component.dictCategoryTree.add')}${t('component.dictCategoryTree.category')}`,
          iconNode: <Plus size={14} aria-hidden="true" />,
          actionFn: () => { void dictTreeHook.openDictEditorFn(undefined, DICT_ALL_ID_CODE); },
        }],
      }];
    }
    const dictCategoryData = dictNodeData.data;
    if (!dictCategoryData) return [];
    return [
      {
        title: t('component.dictCategoryTree.dropMenu.sectionTitle'),
        content: [
          ...(!hasDictAllRootState && dictCategoryData.parentId === 0 ? [{
            code: 'add-root', label: t('component.dictCategoryTree.addRoot'),
            iconNode: <Plus size={14} aria-hidden="true" />,
            actionFn: () => { void dictTreeHook.openDictEditorFn(); },
          }] : []),
          {
            code: 'add',
            label: t('component.dictCategoryTree.add'),
            description: t('component.dictCategoryTree.dropMenu.addDescription'),
            iconNode: <Plus size={14} aria-hidden="true" />,
            actionFn: () => { void dictTreeHook.openDictEditorFn(undefined, dictCategoryData.id); },
          },
          {
            code: 'edit', label: t('component.dictCategoryTree.dropMenu.edit'),
            iconNode: <Pencil size={12} aria-hidden="true" />,
            actionFn: () => { void dictTreeHook.openDictEditorFn(dictCategoryData); },
          },
        ]
      },

      {
        title: t('component.dictCategoryTree.dropMenu.dangerTitle'),
        content: [
          {
            code: 'delete',
            label: t('component.dictCategoryTree.dropMenu.delete'),
            description: t('component.dictCategoryTree.dropMenu.deleteDescription'),
            iconNode: <Trash2 size={14} aria-hidden="true" />,
            variant: 'danger',
            actionFn: () => dictTreeHook.openDictDeletionFn(dictCategoryData),
          },
        ],

      },
    ];
  }

  return (
    <>
      <div className="mb-2 flex shrink-0 items-center gap-2">
        <h2 className="text-foreground-dim text-md font-semibold">{t('component.dictCategoryTree.category')}</h2>
        <span className="text-xs text-foreground-soft">({dictTreeHook.dictCategoriesData.length})</span>
      </div>
      <ScrollShadow className={cn('min-h-0 flex-1', className)} aria-busy={dictTreeHook.isDictFetchingState}>
        <div className="mb-2 flex items-center gap-1">
          <HrsInput
            className="min-w-0 flex-1"
            aria-label={t('component.dictCategoryTree.search')}
            value={dictSearchMsg}
            placeholder={t('component.dictCategoryTree.search')}
            prefixNode={<Search size={14} aria-hidden="true" />}
            disabled={isDictInteractionDisabledState}
            clearLabel={t('component.dictCategoryTree.clearSearch')}
            onChange={dictEventData => setDictSearchFn(dictEventData.target.value)} />
          {isDictQueryFailedState && (
            <HrsButton size="xs" variant="ghost" isDisabled={isDictInteractionDisabledState || dictTreeHook.isDictFetchingState}
              onClick={() => { void dictTreeHook.queryDictCategoriesFn(); }}>
              {t('common.retry')}
            </HrsButton>
          )}
        </div>
        {!dictTreeHook.isDictFetchingState && !isDictQueryFailedState && dictTreeNodesData.length === 0 && (
          dictTreeHook.dictCategoriesData.length === 0
            ? <HrsButton variant="ghost" isDisabled={isDictInteractionDisabledState} onClick={() => { void dictTreeHook.openDictEditorFn(); }}>{t('component.dictCategoryTree.createFirst')}</HrsButton>
            : <p role="status" className="px-2 py-4 text-center text-xs text-foreground-dim">{t('component.dictCategoryTree.noMatch')}</p>
        )}
        {/** 有结果时渲染树，搜索只改变可见节点，不清空业务选择。 */}
        {dictTreeNodesData.length > 0 && (
          <Tree
            key={dictTreeStructureCode}
            aria-label={t('component.dictCategoryTree.category')}
            items={dictTreeNodesData}
            size={size}
            showCheckboxes={false}
            selectionMode="single"
            disallowEmptySelection
            isDisabled={isDictInteractionDisabledState}
            nodeActionsFn={queryDictTreeActionsFn}
            nodeActionsLabelFn={dictNodeData => `${dictNodeData.label} · ${t('component.dictCategoryTree.actions')}`}
            expandedKeys={dictExpandedIdsData}
            onExpandedChange={dictKeysData => {
              (dictSearchCode ? setDictSearchExpansionFn : setDictNormalExpansionFn)({ context: dictExpansionContextCode, keys: new Set(dictKeysData) });
            }}
            selectedKeys={dictSelectedIdsData}
            onSelectionChange={dictKeysData => {
              // 空集合不是“全部”，只有ID=0的虚拟根才能清空筛选。
              if (!isDictInteractionDisabledState && dictKeysData !== 'all' && dictKeysData.size > 0) {
                dictTreeHook.changeDictCategoryFn(Number([...dictKeysData][0]));
              }
            }}
          />
        )}
      </ScrollShadow>

      {/** 详情准备中的加载弹窗：编辑已有分组需先拉取详情，期间给出反馈并允许取消。 */}
      {dictTreeHook.isDictPreparingState && (
        <Modal isOpen onClose={dictTreeHook.closeDictEditorFn}>
          <Modal.Header><Modal.Heading>{t('component.dictCategoryTree.dropMenu.edit')}{t('component.dictCategoryTree.category')}</Modal.Heading></Modal.Header>
          <Modal.Body>{t('common.loading')}</Modal.Body>
          <Modal.Footer><HrsButton onClick={dictTreeHook.closeDictEditorFn}>{t('component.dictCategoryTree.cancel')}</HrsButton></Modal.Footer>
        </Modal>
      )}
      {/** 新增/编辑弹窗：key 随记录 id 变化，切换编辑对象时重新初始化表单字段。 */}
      {dictTreeHook.dictEditorData && (
        <DictEditorDialog
          key={`category-${dictTreeHook.dictEditorData.id}`}
          dictEditorData={dictTreeHook.dictEditorData}
          dictCategoriesData={dictTreeHook.dictCategoriesData}
          isDictWritingState={dictTreeHook.isDictWritingState}
          dictErrorData={dictTreeHook.dictActionErrorData}
          submitDictFormFn={dictFieldsData => { void dictTreeHook.submitDictActionFn(dictFieldsData); }}
          closeDictEditorFn={dictTreeHook.closeDictEditorFn}
        />
      )}
      {/** 删除确认弹窗：写入中禁止点外部关闭，错误原因以 alert 形式内联展示。 */}
      {dictTreeHook.dictDeletionData && (
        <Modal isOpen onClose={() => dictTreeHook.openDictDeletionFn(null)} isDismissable={!dictTreeHook.isDictWritingState}>
          <Modal.Header><Modal.Heading>{t('component.dictCategoryTree.dropMenu.delete')}</Modal.Heading></Modal.Header>
          <Modal.Body>
            {t('component.dictCategoryTree.removeConfirm')}
            {dictTreeHook.dictActionErrorData != null && (
              <p role="alert" className="text-danger">{dictionaryErrorMessageFn(dictTreeHook.dictActionErrorData, t)}</p>
            )}
          </Modal.Body>
          <Modal.Footer>
            <HrsButton isDisabled={dictTreeHook.isDictWritingState} onClick={() => dictTreeHook.openDictDeletionFn(null)}>{t('component.dictCategoryTree.cancel')}</HrsButton>
            <HrsButton variant="danger" isLoading={dictTreeHook.isDictWritingState}
              onClick={() => { void dictTreeHook.submitDictActionFn(); }}>{t('component.dictCategoryTree.dropMenu.delete')}</HrsButton>
          </Modal.Footer>
        </Modal>
      )}
    </>
  );
}
