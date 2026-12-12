/**
  * 数据字典分组树组件：自请求分组数据、自管理分组增删改，对外只发选择/变更通知。
  * 多根数据统一放到“全部”虚拟根节点下展示；虚拟根承载筛选与新增一级分组入口，
  * 自身不是业务记录，不会被读写到服务端。
  */
import { memo, useCallback, useDeferredValue, useMemo, useState } from 'react';
import type { Key } from 'react-aria-components';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { getParsedApiError } from '@/api/error/error';
import { Tree, type TreeNodeDef, type TreeMenuSectionDef, type TreeProps } from '@components/basic/Tree';
import { ScrollShadow } from '@components/basic/ScrollShadow';
import { HrsInput } from '@components/basic/HrsInput';
import { InlineToast } from '@components/basic/InlineToast';
import { filterDictCategoriesFn, normalizeDictSearchFn, queryDictExpandedIdsFn, queryDictSearchIndexFn, queryDictTreeNodesFn } from './dictTreeSearch';
import { HrsButton } from '@components/basic/HrsButton';
import { Modal } from '@components/basic/Modal';
import { useDictTree } from './hooks/useDictTree';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { cn } from '@/utils/cn';
import type { DictCategoryDef } from './dictCategoryTree.types';
import { DictCategoryEditorDialog } from './dictCategoryEditorDialog';
import { dictCategoryErrorMessageFn } from './dictCategoryMessages';
import type { DictCategoryTreeProps } from './dictCategoryTree.types';

export type { DictCategoryTreeProps, DictCategoryTreeChangeDef } from './dictCategoryTree.types';

/**
  * 虚拟“全部”节点的 ID。
  * 真实分组 ID 均为正整数，故用 0 作保留值；它只用于清空筛选、作为新增一级分组的入口。
  */
const DICT_ALL_ID_CODE = 0;
const DictTreeView = memo(Tree<DictCategoryDef>);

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
  const { dictCategoriesData, dictCategoryId, openDictEditorFn, openDictDeletionFn, changeDictCategoryFn } = dictTreeHook;
  const isDictQueryFailedState = dictTreeHook.dictQueryErrorData != null;
  /** 删除树节点失败提示：标题用删除专用文案，明细由字典错误映射提供，原始报错留给详情面板。 */
  const dictTreeNodeDeletionErrorContentData = useMemo(() => {
    if (!dictTreeHook.dictDeletionData || dictTreeHook.dictActionErrorData == null) return null;
    return {
      ...getParsedApiError(dictTreeHook.dictActionErrorData),
      title: t('component.dictCategoryTree.delete.error'),
      message: dictCategoryErrorMessageFn(dictTreeHook.dictActionErrorData, t),
    };
  }, [dictTreeHook.dictDeletionData, dictTreeHook.dictActionErrorData, t]);
  /** 外部禁用、写入中、详情准备中都不允许交互，避免写入过程中状态与结果不一致。 */
  const isDictInteractionDisabledState = isDictDisabledState || dictTreeHook.isDictWritingState || dictTreeHook.isDictPreparingState;
  /** 是否包装“全部”以完整接口数据为准，搜索结果减少时仍保留原有层级。 */
  const hasDictAllRootState = dictCategoriesData.length > 1;

  /** 搜索只作用于树展示；不改变选择、右侧分类条件或接口快照。 */
  const [dictSearchMsg, setDictSearchFn] = useState('');
  const dictSearchInputCode = normalizeDictSearchFn(dictSearchMsg);
  const dictDeferredSearchCode = useDeferredValue(dictSearchInputCode);
  const dictSearchCode = dictSearchInputCode ? dictDeferredSearchCode : '';
  const isDictSearching = Boolean(dictSearchCode);
  const dictSearchIndexData = useMemo(
    () => isDictSearching ? queryDictSearchIndexFn(dictCategoriesData) : null,
    [dictCategoriesData, isDictSearching],
  );
  const dictFilteredCategoriesData = useMemo(
    () => dictSearchIndexData ? filterDictCategoriesFn(dictCategoriesData, dictSearchCode, dictSearchIndexData) : dictCategoriesData,
    [dictCategoriesData, dictSearchCode, dictSearchIndexData],
  );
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

  const dictTreeStructureCode = hasDictAllRootState ? 'with-all-root' : 'without-all-root';
  const dictExpansionContextCode = `${dictTreeStructureCode}:${dictSearchCode}`;
  const dictExpansionData = isDictSearching ? dictSearchExpansionData : dictNormalExpansionData;
  const dictFirstRootId = dictCategoriesData[0]?.id;
  const dictExpandedIdsData = useMemo(() => {
    if (dictExpansionData?.context === dictExpansionContextCode) return dictExpansionData.keys;
    const dictExpandedIds = new Set<Key>(hasDictAllRootState ? [DICT_ALL_ID_CODE] : []);
    if (isDictSearching) {
      queryDictExpandedIdsFn(dictFilteredCategoriesData, dictExpandedIds);
    } else if (dictFirstRootId !== undefined) {
      dictExpandedIds.add(dictFirstRootId);
    }
    return dictExpandedIds;
  }, [dictExpansionData, dictExpansionContextCode, hasDictAllRootState, isDictSearching, dictFilteredCategoriesData, dictFirstRootId]);

  const dictSelectedIdsData = useMemo(
    () => hasDictAllRootState || dictCategoryId !== DICT_ALL_ID_CODE ? [dictCategoryId] : [],
    [hasDictAllRootState, dictCategoryId],
  );
  const changeDictExpansionFn = useCallback((dictKeysData: Set<Key>) => {
    const setExpansion = isDictSearching ? setDictSearchExpansionFn : setDictNormalExpansionFn;
    setExpansion({ context: dictExpansionContextCode, keys: new Set(dictKeysData) });
  }, [isDictSearching, dictExpansionContextCode]);
  const changeDictSelectionFn = useCallback<NonNullable<TreeProps<DictCategoryDef>['onSelectionChange']>>(dictKeysData => {
    if (isDictInteractionDisabledState || dictKeysData === 'all' || !dictKeysData.size) return;
    changeDictCategoryFn(Number(dictKeysData.values().next().value));
  }, [isDictInteractionDisabledState, changeDictCategoryFn]);
  const queryDictActionLabelFn = useCallback((dictNodeData: TreeNodeDef<DictCategoryDef>) =>
    `${dictNodeData.label} · ${t('component.dictCategoryTree.actions')}`, [t]);

  /**
   * 按节点生成操作菜单：虚拟根只提供“新增分组”（作为一级分组），
   * 真实分组分两块展示：常规操作（新增下级、编辑）与危险操作（删除），块间用分隔线隔开。
   */
  const queryDictTreeActionsFn = useCallback((dictNodeData: TreeNodeDef<DictCategoryDef>): TreeMenuSectionDef[] => {
    if (dictNodeData.id === DICT_ALL_ID_CODE) {
      return [{
        content: [{
          code: 'add', label: t('component.dictCategoryTree.editor.create'),
          iconNode: <Plus size={14} aria-hidden="true" />,
          actionFn: () => { void openDictEditorFn(undefined, DICT_ALL_ID_CODE); },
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
            actionFn: () => { void openDictEditorFn(); },
          }] : []),
          {
            code: 'add',
            label: t('component.dictCategoryTree.add'),
            description: t('component.dictCategoryTree.dropMenu.addDescription'),
            iconNode: <Plus size={14} aria-hidden="true" />,
            actionFn: () => { void openDictEditorFn(undefined, dictCategoryData.id); },
          },
          {
            code: 'edit', label: t('component.dictCategoryTree.dropMenu.edit'),
            iconNode: <Pencil size={12} aria-hidden="true" />,
            actionFn: () => { void openDictEditorFn(dictCategoryData); },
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
            actionFn: () => openDictDeletionFn(dictCategoryData),
          },
        ],

      },
    ];
  }, [hasDictAllRootState, openDictEditorFn, openDictDeletionFn, t]);

  return (
    <>
      <div className="mb-2 flex shrink-0 items-center gap-2">
        <h2 className="text-base font-semibold text-foreground">{t('component.dictCategoryTree.category')}</h2>
        <span className="text-xs text-muted-text">({dictCategoriesData.length})</span>
      </div>
      <ScrollShadow className={cn('min-h-0 flex-1', className)} aria-busy={dictTreeHook.isDictFetchingState}>
        <div className="mb-2 flex items-center gap-1">
          <HrsInput
            className="min-w-0 flex-1"
            value={dictSearchMsg}
            placeholder={t('component.dictCategoryTree.search')}
            prefixNode={<Search size={14} aria-hidden="true" />}
            clearLabel={t('component.dictCategoryTree.clearSearch')}
            disabled={isDictInteractionDisabledState}
            aria-label={t('component.dictCategoryTree.search')}
            onChange={dictEventData => setDictSearchFn(dictEventData.target.value)}
          />
          {isDictQueryFailedState && (
            <HrsButton size="xs" variant="ghost" isDisabled={isDictInteractionDisabledState || dictTreeHook.isDictFetchingState}
              onClick={() => { void dictTreeHook.queryDictCategoriesFn(); }}>
              {t('component.dictCategoryTree.retry')}
            </HrsButton>
          )}
        </div>
        {!dictTreeHook.isDictFetchingState && !isDictQueryFailedState && dictTreeNodesData.length === 0 && (
          dictCategoriesData.length === 0
            ? <HrsButton variant="ghost" isDisabled={isDictInteractionDisabledState} onClick={() => { void openDictEditorFn(); }}>{t('component.dictCategoryTree.createFirst')}</HrsButton>
            : <p className="px-2 py-4 text-center text-xs text-muted-text" role="status">{t('component.dictCategoryTree.noMatch')}</p>
        )}
        {/** 有结果时渲染树，搜索只改变可见节点，不清空业务选择。 */}
        {dictTreeNodesData.length > 0 && (
          <DictTreeView
            key={dictTreeStructureCode}
            items={dictTreeNodesData}
            expandedKeys={dictExpandedIdsData}
            selectedKeys={dictSelectedIdsData}
            size={size}
            showCheckboxes={false}
            selectionMode="single"
            disallowEmptySelection
            isDisabled={isDictInteractionDisabledState}
            aria-label={t('component.dictCategoryTree.category')}
            nodeActionsFn={queryDictTreeActionsFn}
            nodeActionsLabelFn={queryDictActionLabelFn}
            onExpandedChange={changeDictExpansionFn}
            onSelectionChange={changeDictSelectionFn}
          />
        )}
      </ScrollShadow>

      {/** 新增/编辑弹窗：key 随记录 id 变化，切换编辑对象时重新初始化表单字段。 */}
      {dictTreeHook.dictEditorData && (
        <DictCategoryEditorDialog
          key={`category-${dictTreeHook.dictEditorData.id}`}
          dictEditorData={dictTreeHook.dictEditorData}
          dictCategoriesData={dictCategoriesData}
          dictErrorData={dictTreeHook.dictActionErrorData}
          isDictWritingState={dictTreeHook.isDictWritingState}
          submitDictFormFn={dictFieldsData => { void dictTreeHook.submitDictActionFn(dictFieldsData); }}
          closeDictEditorFn={dictTreeHook.closeDictEditorFn}
        />
      )}
      {/** 删除确认弹窗：写入中禁止点外部关闭，错误原因以 alert 形式内联展示。 */}
      {dictTreeHook.dictDeletionData && (
        <Modal isOpen isDismissable={!dictTreeHook.isDictWritingState} onClose={() => openDictDeletionFn(null)}>
          <Modal.Header><Modal.Heading>{t('component.dictCategoryTree.dropMenu.delete')}</Modal.Heading></Modal.Header>
          <Modal.Body>
            {t('component.dictCategoryTree.removeConfirm')}
            {dictTreeNodeDeletionErrorContentData && (
              <InlineToast className="mt-3" content={dictTreeNodeDeletionErrorContentData} variant="danger" />
            )}
          </Modal.Body>
          <Modal.Footer>
            <HrsButton isDisabled={dictTreeHook.isDictWritingState} onClick={() => openDictDeletionFn(null)}>{t('component.dictCategoryTree.cancel')}</HrsButton>
            <HrsButton variant="danger" isLoading={dictTreeHook.isDictWritingState}
              onClick={() => { void dictTreeHook.submitDictActionFn(); }}>{t('component.dictCategoryTree.dropMenu.delete')}</HrsButton>
          </Modal.Footer>
        </Modal>
      )}
    </>
  );
}
