/**
 * @file BasicTreeSelect.tsx
 * @description 为各业务下拉树选择器提供统一的触发器、弹层和节点交互（复用 HrsSelect 的字段外观）
 * @author Lensgcx (GaoCangxiong)
 */
import { memo, useCallback, useDeferredValue, useId, useMemo, useState } from 'react';
import { Popover } from '@heroui/react';
import { ChevronDown, Search } from 'lucide-react';
import { Button as AriaButton, type Key, type Selection } from 'react-aria-components';
import { Chip } from '@components/basic/Chip';
import { HrsButton } from '@components/basic/HrsButton';
import { HrsInput } from '@components/basic/HrsInput';
import { ScrollShadow } from '@components/basic/ScrollShadow';
import { Tree, type TreeNodeDef } from '@components/basic/Tree';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { cn } from '@/utils/cn';
import { FORM_FIELD_TRIGGER_PADDING_SIZE, FORM_HEIGHT_SIZE, FORM_RADIUS_SIZE, FORM_SELECT_SURFACE, FORM_TEXT_SIZE, type FormSize } from '../../../config/formSize';

/** 业务树选择器共用的表单字段属性。 */
export interface BasicTreeSelectFieldProps {
  /** 触发器上方标签，默认省略。 */
  label?: string;
  /** 字段说明，有错误提示时隐藏。 */
  description?: string;
  /** 字段校验提示，默认省略。 */
  errorMessage?: string;
  /** 未选中时的占位提示，默认使用通用选择文案。 */
  placeholder?: string;
  /** 字段尺寸，默认 sm。 */
  size?: FormSize;
  /** 是否禁用，默认 false。 */
  isDisabled?: boolean;
  /** 是否标记为校验失败，默认 false。 */
  isInvalid?: boolean;
  /** 是否展示必填标记，默认 false。 */
  isRequired?: boolean;
  /** 是否占满父容器，默认 false。 */
  fullWidth?: boolean;
  /** 无可见标签时的可访问名称，默认使用通用选择文案。 */
  ariaLabel?: string;
  /** 外部标签 ID，优先于无可见标签时的 ariaLabel。 */
  ariaLabelledBy?: string;
  /** 根容器附加样式。 */
  className?: string;
  /** 弹层附加样式。 */
  popoverClassName?: string;
}

/** 弹层内本地搜索的文案与过滤规则，由业务组件按自己的匹配语义提供。 */
export interface TreeSelectSearchConfig {
  /** 搜索框占位文案，同时作为搜索框的可访问名称。 */
  placeholder: string;
  /** 清除按钮的可访问名称。 */
  clearLabel: string;
  /** 过滤结果为空且关键词非空时展示的提示。 */
  noMatchMessage: string;
  /** 将输入框原始文本转为匹配用关键词，默认仅去首尾空白。 */
  normalize?: (query: string) => string;
  /** 按关键词返回仍需展示的节点；业务方决定是否保留祖先与子树。 */
  filterNodes: (query: string) => TreeNodeDef[];
}

/** 受控的基础树选择器，由业务层提供节点、选中集合和请求结果。 */
export interface BasicTreeSelectProps extends BasicTreeSelectFieldProps {
  /** 已转换成通用结构的树节点。 */
  nodes: TreeNodeDef[];
  /** 当前勾选的主键数组，可包含业务级联带选的节点 ID；省略视为未选。 */
  value?: readonly Key[];
  /**
   * 触发器显示的文字，通常是首个显式选中项的名称。省略时显示占位提示。
   * 级联时由调用方区分显式选中和级联带选。例如选中「总部」后，
   * `value` 可包含下属部门，触发器仍显示「总部」，折叠数量只按显式选中项计算。
   * 无级联时，调用方可用 `value` 从 `nodes` 取名称，也可传入自定义文案。
   */
  selectedLabel?: string;
  /** 首个显式选中项之外的显式选中数量，默认 0。 */
  additionalSelectedCount?: number;
  /** 树自身的选择模式，默认 single。 */
  selectionMode?: 'single' | 'multiple';
  /** 确认选中后是否收起，默认在单选模式下收起。 */
  closeOnSelection?: boolean;
  /** 是否允许取消最后一个选中项，默认允许。 */
  disallowEmptySelection?: boolean;
  /** 是否允许键盘全选当前可见节点，默认 false。 */
  allowsSelectAll?: boolean;
  /** 初始展开的附加节点，顶层节点始终默认展开。 */
  initialExpandedKeys?: Iterable<Key>;
  /** 弹层内搜索配置；省略时隐藏搜索框。需保持引用稳定，否则每次渲染都会重新过滤。 */
  nodeSearchConfig?: TreeSelectSearchConfig;
  /** 数据加载状态，默认 ready。 */
  loadStatus?: 'loading' | 'error' | 'ready';
  /** 加载失败提示，默认使用通用请求失败文案。 */
  loadErrorMessage?: string;
  /** 空树时的提示，默认使用通用无数据文案。 */
  emptyMessage?: string;
  /**
   * 回传当前勾选的节点标识、本次新增选中的节点和全部选中节点，前两者不含 `children`。
   * 本次没有新增节点（取消勾选）或一次新增多个节点时，`currentNode` 为 null。
   * 返回 false 时保留弹层。
   */
  onChange: (
    ids: Key[],
    currentNode: Omit<TreeNodeDef, 'children'> | null,
    selectedNodes: Omit<TreeNodeDef, 'children'>[],
  ) => boolean | void;
  /** 加载失败后可调用的重试操作。 */
  onRetry?: () => void;
  /** 传入时用可移除的 Chip 回显首项，适合多选字段。 */
  onRemoveFirst?: () => void;
}

/** 未传选择值时共用的空数组。 */
const EMPTY_SELECTED_KEYS: Key[] = [];

/** 避免搜索输入尚未改变过滤结果时重渲染树。 */
const SelectableTree = memo(Tree);

/**
 * 按树顺序一次收集符合条件的节点标识。
 * @param nodes - 待遍历的树节点
 * @param includeNode - 判断节点标识是否应加入结果
 * @param expandedKeys - 传入时只遍历已展开的子树
 * @returns 收集到的节点标识
 */
function collectTreeKeys(
  nodes: TreeNodeDef[],
  includeNode: (node: TreeNodeDef) => boolean,
  expandedKeys?: ReadonlySet<Key>,
): Set<Key> {
  const keys = new Set<Key>();

  /** 直接写入结果集合，避免为每个子树分配中间数组。 */
  function visit(children: TreeNodeDef[]) {
    for (const node of children) {
      if (includeNode(node)) keys.add(node.id);
      if (node.children && (!expandedKeys || expandedKeys.has(node.id))) visit(node.children);
    }
  }

  visit(nodes);
  return keys;
}

/** 数据就绪后交给弹层的树交互配置。 */
type TreeSelectPanelProps = Pick<BasicTreeSelectProps,
  'nodes' | 'selectionMode' | 'disallowEmptySelection' | 'allowsSelectAll' | 'initialExpandedKeys' |
  'nodeSearchConfig'
> & {
  selectedKeys: Iterable<Key>;
  emptyMessage: string;
  size: FormSize;
  accessibleName: string;
  onSelectionChange: (keys: Set<Key>) => void;
};

/** 将临时搜索与展开状态限制在弹层内，关闭后恢复默认状态。 */
const TreeSelectPanel = memo(function TreeSelectPanel({
  nodes, // 数据就绪后的完整候选树。
  selectedKeys, // 当前受控勾选标识，包含业务层带选的后代。
  selectionMode, // 底层树的单选或多选模式。
  disallowEmptySelection, // 是否禁止取消最后一个勾选项。
  allowsSelectAll, // 是否允许通过键盘勾选当前可见节点。
  initialExpandedKeys, // 除根节点外默认展开的附加节点。
  nodeSearchConfig, // 搜索框文案、关键词归一化及节点过滤规则。
  emptyMessage, // 候选树为空时展示的提示。
  size, // 字段尺寸，树的 xs 沿用 sm。
  accessibleName, // 树在辅助技术中的名称。
  onSelectionChange, // 将底层勾选集合交回上层处理。
}: TreeSelectPanelProps) {
  const [searchText, setSearchText] = useState('');
  const [browseExpansion, setBrowseExpansion] = useState<Set<Key>>();
  const [searchExpansion, setSearchExpansion] = useState<{ query: string; keys: Set<Key> }>();
  const deferredSearch = useDeferredValue(searchText);
  const normalizeSearch = nodeSearchConfig?.normalize;
  const filterNodes = nodeSearchConfig?.filterNodes;
  const query = useMemo(() => normalizeSearch ? normalizeSearch(deferredSearch) : deferredSearch.trim(), [deferredSearch, normalizeSearch]);
  const displayedNodes = useMemo(() => query && filterNodes ? filterNodes(query) : nodes, [filterNodes, nodes, query]);
  const expandedKeys = useMemo(() => {
    if (!query) return browseExpansion ?? new Set([...nodes.map(node => node.id), ...(initialExpandedKeys ?? [])]);
    if (searchExpansion?.query === query) return searchExpansion.keys;
    return collectTreeKeys(displayedNodes, node => Boolean(node.children?.length));
  }, [browseExpansion, displayedNodes, initialExpandedKeys, nodes, query, searchExpansion]);

  /** 普通浏览和搜索结果分别保留展开集合。 */
  const changeExpansion = useCallback((keys: Set<Key>) => {
    if (query) setSearchExpansion({ query, keys });
    else setBrowseExpansion(keys);
  }, [query]);

  /** 将键盘全选限制在当前可见的可选节点，并保留已选项。 */
  const changeSelection = useCallback((selection: Selection) => {
    if (selection !== 'all') {
      onSelectionChange(selection);
    } else if (allowsSelectAll) {
      const visibleKeys = collectTreeKeys(displayedNodes, node => !node.isDisabled, expandedKeys);
      onSelectionChange(new Set([...selectedKeys, ...visibleKeys]));
    }
  }, [allowsSelectAll, displayedNodes, expandedKeys, onSelectionChange, selectedKeys]);
  return (
    <>
      {nodeSearchConfig && (
        <HrsInput
          className="w-full"
          value={searchText}
          size={size}
          placeholder={nodeSearchConfig.placeholder}
          prefixNode={<Search size={14} aria-hidden="true" />}
          clearLabel={nodeSearchConfig.clearLabel}
          autoFocus
          aria-label={nodeSearchConfig.placeholder}
          onChange={event => setSearchText(event.target.value)}
        />
      )}
      <ScrollShadow className="min-h-0 flex-auto">
        {displayedNodes.length > 0 ? (
          <SelectableTree
            items={displayedNodes}
            selectedKeys={selectedKeys}
            expandedKeys={expandedKeys}
            size={size === 'xs' ? 'sm' : size}
            selectionMode={selectionMode}
            showCheckboxes
            disallowEmptySelection={disallowEmptySelection}
            aria-label={accessibleName}
            onSelectionChange={changeSelection}
            onExpandedChange={changeExpansion}
          />
        ) : (
          <p className="px-2 py-3 text-center text-xs text-muted-text" role="status">
            {query ? nodeSearchConfig?.noMatchMessage : emptyMessage}
          </p>
        )}
      </ScrollShadow>
    </>
  );
});

/**
 * 显示基于 HrsSelect 字段样式的树选择器。Popover 承载树的键盘语义和焦点管理。
 * @param props - 表单外观、树数据、搜索和选择回调
 * @returns 带树弹层的选择字段
 */
export function BasicTreeSelect({
  className, // 表单字段容器的附加样式。
  popoverClassName, // 弹层表面的附加样式。
  nodes, // 业务层提供的完整候选树。
  value, // 当前勾选的主键数组，省略视为未选。
  selectedLabel, // 触发器的回显文字，级联场景由调用方按显式选中项提供。
  additionalSelectedCount = 0, // 首项之外折叠显示的选中数量。
  label, // 触发器上方的可见标签。
  description, // 字段提示，有错误时隐藏。
  errorMessage, // 优先显示的字段校验错误。
  placeholder, // 未选择时的触发器文案。
  size = 'sm', // 触发器、搜索框和树节点的尺寸。
  fullWidth = false, // 是否占满父容器宽度。
  isDisabled = false, // 是否禁止打开弹层及更改选择。
  isInvalid = false, // 是否展示无效字段样式和可访问状态。
  isRequired = false, // 是否展示必填标记。
  selectionMode = 'single', // 树的勾选模式，可与弹层关闭策略独立设置。
  closeOnSelection = selectionMode === 'single', // 接受选择后是否收起弹层。
  disallowEmptySelection = false, // 是否禁止取消最后一项。
  allowsSelectAll = false, // 是否允许通过键盘全选可见节点。
  initialExpandedKeys, // 根节点之外需要默认展开的节点标识。
  nodeSearchConfig, // 搜索框文案与本地树过滤逻辑，省略时隐藏搜索框。
  loadStatus = 'ready', // 数据加载阶段，决定弹层展示反馈还是树。
  loadErrorMessage, // 加载失败时弹层内的提示。
  emptyMessage, // 数据就绪但候选树为空时的提示。
  ariaLabel, // 未提供可见标签时的辅助名称。
  ariaLabelledBy, // 控件外部标签的元素 ID。
  onChange, // 应用勾选变化，返回 false 时保持弹层打开。
  onRetry, // 点击失败提示中的重试按钮时调用。
  onRemoveFirst, // 删除首个已选标签时调用，启用多选标签回显。
}: BasicTreeSelectProps) {
  const { t } = useUiLanguage();
  const triggerId = useId();
  const labelId = `${triggerId}-label`;
  const fieldMessageId = `${triggerId}-field-message`;
  const [isOpen, setOpen] = useState(false);
  const expanded = isOpen && !isDisabled;
  const placeholderText = placeholder ?? t('common.selectPlaceholder');
  const accessibleName = ariaLabel ?? label ?? placeholderText;
  /** 字段下方的提示文案：存在校验错误时优先展示错误，否则展示说明。 */
  const fieldMessage = errorMessage || description;
  /** 未传 value 时复用同一空数组，避免弹层重复渲染。 */
  const selectedKeys = value ?? EMPTY_SELECTED_KEYS;

  /** 勾选标识到节点数据的索引，回传时去掉子节点，避免带出整棵子树。 */
  const nodeIndex = useMemo(() => {
    const index = new Map<Key, Omit<TreeNodeDef, 'children'>>();
    const visit = (treeNodesData: TreeNodeDef[]) => {
      for (const node of treeNodesData) {
        const { children, ...nodeData } = node;
        index.set(node.id, nodeData);
        if (children) visit(children);
      }
    };
    visit(nodes);
    return index;
  }, [nodes]);

  /** 业务层确认选中后，按字段策略收起弹层。 */
  const changeSelection = useCallback((keys: Set<Key>) => {
    if (isDisabled) return;
    const nextKeys = [...keys];
    const selectedNodes = nextKeys.flatMap(key => {
      const node = nodeIndex.get(key);
      return node ? [node] : [];
    });
    // 只有本次恰好新增一个节点时，才能确定「当前选中的节点」。
    const addedKeys = nextKeys.filter(key => !selectedKeys.includes(key));
    const currentNode = addedKeys.length === 1 ? nodeIndex.get(addedKeys[0]) ?? null : null;
    if (onChange(nextKeys, currentNode, selectedNodes) !== false && closeOnSelection) setOpen(false);
  }, [closeOnSelection, isDisabled, nodeIndex, onChange, selectedKeys]);

  return (
    <div
      className={cn('select flex min-w-0 flex-col gap-1', fullWidth ? 'w-full' : 'w-50', className)}
      data-invalid={isInvalid || undefined}
      data-required={isRequired || undefined}
      aria-invalid={isInvalid || undefined}
    >
      {label && <label className="form-field-label" id={labelId} htmlFor={triggerId}>{label}</label>}
      <Popover isOpen={expanded} onOpenChange={setOpen}>
        <AriaButton
          className={cn('select__trigger items-center justify-between gap-2', FORM_SELECT_SURFACE.trigger, FORM_HEIGHT_SIZE[size], FORM_RADIUS_SIZE[size], FORM_FIELD_TRIGGER_PADDING_SIZE[size], FORM_TEXT_SIZE[size])}
          data-invalid={isInvalid || undefined}
          id={triggerId}
          type="button"
          isDisabled={isDisabled}
          aria-label={label || ariaLabelledBy ? undefined : accessibleName}
          aria-labelledby={label ? labelId : ariaLabelledBy}
          aria-describedby={fieldMessage ? fieldMessageId : undefined}
          aria-haspopup="dialog"
          aria-expanded={expanded}
        >
          {selectedLabel && onRemoveFirst ? (
            <span className="flex min-w-0 flex-1 items-center gap-1">
              <Chip size={size} radius="sm" variant="secondary" isDisabled={isDisabled} onClose={onRemoveFirst}>
                <span className="min-w-0 truncate text-field-foreground">{selectedLabel}</span>
              </Chip>
              {additionalSelectedCount > 0 && <Chip size={size} radius="sm" variant="secondary">+ {additionalSelectedCount}</Chip>}
            </span>
          ) : (
            <span className={cn('min-w-0 flex-1 truncate text-left', !selectedLabel && 'text-field-placeholder')}>
              {selectedLabel ?? placeholderText}
            </span>
          )}
          <ChevronDown
            className={cn('select__indicator', FORM_SELECT_SURFACE.indicator)}
            data-open={expanded || undefined}
            size={14}
            aria-hidden="true"
          />
        </AriaButton>
        <Popover.Content
          className={cn(FORM_SELECT_SURFACE.popover, FORM_RADIUS_SIZE[size], 'flex flex-col overflow-hidden', popoverClassName)}
          style={{ minWidth: 'max(var(--trigger-width, 0px), 18rem)' }}
          placement="bottom start"
          offset={4}
        >
          <Popover.Dialog className="flex max-h-full min-h-0 flex-auto flex-col gap-2 p-1" aria-label={accessibleName}>
            {loadStatus === 'loading' && (
              <p className="px-2 py-3 text-center text-xs text-muted-text" role="status">{t('common.loading')}</p>
            )}
            {loadStatus === 'error' && (
              <div className="flex flex-col items-center gap-2 px-2 py-3 text-center text-xs text-muted-text" role="status">
                <span>{loadErrorMessage ?? t('common.failure')}</span>
                {onRetry && (
                  <HrsButton type="button" size="xs" variant="ghost" onClick={onRetry}>{t('common.retry')}</HrsButton>
                )}
              </div>
            )}
            {loadStatus === 'ready' && (
              <TreeSelectPanel
                nodes={nodes}
                selectedKeys={selectedKeys}
                initialExpandedKeys={initialExpandedKeys}
                size={size}
                nodeSearchConfig={nodeSearchConfig}
                selectionMode={selectionMode}
                allowsSelectAll={allowsSelectAll}
                disallowEmptySelection={disallowEmptySelection}
                emptyMessage={emptyMessage ?? t('common.noData')}
                accessibleName={accessibleName}
                onSelectionChange={changeSelection}
              />
            )}
          </Popover.Dialog>
        </Popover.Content>
      </Popover>
      {fieldMessage && <p className={errorMessage ? 'form-field-error-message' : 'form-field-description'} id={fieldMessageId}>{fieldMessage}</p>}
    </div>
  );
}
