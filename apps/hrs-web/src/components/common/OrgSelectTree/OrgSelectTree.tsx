/**
 * OrgSelectTree —— 组织树下拉选择控件。
 * 触发器与弹层复用 form.scss 的字段外观与 formSize 的尺寸规范，外观与 HrsSelect 一致。
 * 弹层内为「搜索框 + 组织树」，支持单选与多选。数据与选中值全部由 useOrgSelectTree 提供，
 * 单选和多选均显示复选框，可按需开启父子关联。
 *
 * 说明：HeroUI Select 的弹层依赖 ListBox 集合，空树/加载态下无法保持展开，
 * 因此这里用 Popover + Dialog 承载「树形弹层」，触发器复用 HrsSelect 的字段表面样式。
 *
 * @author Lensgcx (GaoCangxiong)
 */

import { memo, useCallback, useDeferredValue, useId, useMemo, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { Button as AriaButton } from 'react-aria-components';
import { Popover } from '@heroui/react';
import { Tree } from '@components/basic/Tree';
import { ScrollShadow } from '@components/basic/ScrollShadow';
import { HrsInput } from '@components/basic/HrsInput';
import { HrsButton } from '@components/basic/HrsButton';
import { Chip } from '@components/basic/Chip';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import {
  useOrgSelectTree,
  type OrgLoadStateCode,
  type OrgNodeDisabledFn,
  type OrgSelectValue,
  type OrgSelectChangeFn,
  type OrgTreeNodeDef,
} from './hooks/useOrgSelectTree';
import { cn } from '../../../utils/cn';
import { FORM_FIELD_TRIGGER_PADDING_SIZE, FORM_HEIGHT_SIZE, FORM_RADIUS_SIZE, FORM_TEXT_SIZE, type FormSize } from '../../config/formSize';

export type { OrgNodeDisabledFn, OrgSelectValue, OrgTreeNodeDef };

/** 树节点标识，与 Tree 的 id 取值域一致（字符串或数字）。 */
type OrgTreeKey = string | number;

/** 组织树下拉选择属性。 */
export interface OrgSelectTreeProps {
  /** 已选组织主键（受控）：多选传数组，单选可传单个主键或 null；不传时由组件内部维护。 */
  value?: OrgSelectValue;
  /** 非受控模式的初始已选组织主键。 */
  defaultValue?: OrgSelectValue;
  /** 选中变化：回传组织主键数组（单选 0 或 1 个元素）、对应节点快照和当前 nodeCascade。 */
  onChange?: OrgSelectChangeFn;
  /** 选择模式：single 单选、multiple 多选，均显示复选框，默认 multiple。 */
  selectionMode?: 'single' | 'multiple';
  /** 是否开启节点级联。默认 false，父子独立。开启后勾选父级会勾选可用后代，只回传父级。 */
  nodeCascade?: boolean;
  /** 节点禁用规则；必须传稳定引用（useCallback 或模块级常量），否则每次渲染都会重建整棵节点树。 */
  isNodeDisabledFn?: OrgNodeDisabledFn;
  /** 触发器上方标签。 */
  label?: string;
  /** 触发器下方说明；存在 errorMessage 时让位给错误提示。 */
  description?: string;
  /** 校验失败提示。 */
  errorMessage?: string;
  /** 未选组织时的占位文案，默认「请选择组织」。 */
  placeholder?: string;
  /** 触发器、搜索框与树的尺寸档位，默认 sm。 */
  size?: FormSize;
  /** 是否禁用整个控件。 */
  isDisabled?: boolean;
  /** 是否标记为校验失败。 */
  isInvalid?: boolean;
  /** 是否标记为必填。 */
  isRequired?: boolean;
  /** 是否占满父容器宽度，默认 false（固定 w-50，与 HrsSelect 一致）。 */
  fullWidth?: boolean;
  /** 触发器与弹层的可访问名称，默认「选择组织」。 */
  ariaLabel?: string;
  /** 外部标题的 id，替代 ariaLabel；由调用方自行渲染标题时使用。 */
  ariaLabelledBy?: string;
  /** 根容器样式类。 */
  className?: string;
  /** 弹层附加样式类。 */
  popoverClassName?: string;
}

/** 弹层内容入参：只承载渲染所需的数据与稳定回调，搜索与展开由弹层自己管理。 */
interface OrgTreePanelProps {
  /** 已适配为 Tree 节点、带 isDisabled 标记的组织树。 */
  treeNodesData: OrgTreeNodeDef[];
  /** 受控选中集合，直接交给 Tree。 */
  selectedKeysData: Set<number>;
  /** 尺寸档位，搜索框直接用，树内部把 xs 归一到 sm。 */
  size: FormSize;
  /** Tree 的集合选择模式，关联单选也需要同时显示多个勾选。 */
  treeSelectionMode: 'single' | 'multiple';
  /** 是否允许键盘全选。 */
  allowsSelectAll: boolean;
  /** 是否禁用交互。 */
  isDisabled: boolean;
  /** 加载状态：loading 加载中、error 展示重试、ready 展示树。 */
  loadStateCode: OrgLoadStateCode;
  /** 树与弹层的可访问名称。 */
  labelMsg: string;
  /** 勾选变化：回传 Tree 勾选集合。 */
  onChangeCheckedKeysFn: (checkedKeysData: Set<number>) => void;
  /** 重新加载组织树。 */
  onRetryFn: () => void;
}

/**
 * 按名称过滤树节点：保留命中节点的祖先，命中节点保留完整子树。
 * @param treeNodesData - 待过滤的树节点
 * @param keywordText - 已去空白的搜索关键词
 * @returns 过滤后的树节点；关键词为空时原样返回同一引用
 */
function filterTreeNodesFn(treeNodesData: OrgTreeNodeDef[], keywordText: string): OrgTreeNodeDef[] {
  if (!keywordText) return treeNodesData;
  const lowerKeywordText = keywordText.toLowerCase();
  const filteredNodesData: OrgTreeNodeDef[] = [];
  for (const treeNodeData of treeNodesData) {
    const childNodesData = filterTreeNodesFn(treeNodeData.children ?? [], keywordText);
    if (treeNodeData.label.toLowerCase().includes(lowerKeywordText)) {
      filteredNodesData.push(treeNodeData);
    } else if (childNodesData.length > 0) {
      filteredNodesData.push({ ...treeNodeData, children: childNodesData });
    }
  }
  return filteredNodesData;
}

/**
 * 收集所有有子节点的标识，搜索时用于展开命中路径。
 * @param treeNodesData - 待遍历的树节点
 * @returns 需要展开的节点标识
 */
function collectParentIdsFn(treeNodesData: OrgTreeNodeDef[]): OrgTreeKey[] {
  const parentIdsData: OrgTreeKey[] = [];
  for (const treeNodeData of treeNodesData) {
    if (!treeNodeData.children?.length) continue;
    parentIdsData.push(treeNodeData.id);
    parentIdsData.push(...collectParentIdsFn(treeNodeData.children));
  }
  return parentIdsData;
}

/**
 * 弹层内容：搜索框 + 组织树。
 * 搜索词与展开集合只在本层变化，因此逐字输入不会重渲染触发器与根容器。
 * 按 props 记忆后，父级因其他实例选中而重渲染时，未变化的弹层不再跟着更新。
 * @param props - 树数据、选中集合与稳定回调
 */
const OrgTreePanel = memo(function OrgTreePanel({
  treeNodesData,
  selectedKeysData,
  size,
  treeSelectionMode,
  allowsSelectAll,
  isDisabled,
  loadStateCode,
  labelMsg,
  onChangeCheckedKeysFn,
  onRetryFn,
}: OrgTreePanelProps) {
  const { t } = useUiLanguage();
  const [searchMsg, setSearchFn] = useState('');
  /** 用户调整过的展开集合；未操作时按顶层节点派生，避免用 effect 反向同步。 */
  const [expandedIdsState, setExpandedIdsFn] = useState<Set<OrgTreeKey> | null>(null);

  /** 搜索输入跟手更新，树的过滤与重渲染让出主线程，组织量大时打字也不卡顿。 */
  const keywordText = useDeferredValue(searchMsg).trim();
  const isSearchingState = keywordText.length > 0;
  const filteredNodesData = useMemo(
    () => filterTreeNodesFn(treeNodesData, keywordText),
    [treeNodesData, keywordText],
  );

  /** 默认展开顶层节点，让用户打开弹层即可看到一级组织。 */
  const rootIdsData = useMemo(
    () => new Set<OrgTreeKey>(treeNodesData.map(treeNodeData => treeNodeData.id)),
    [treeNodesData],
  );
  /** 搜索时展开命中路径；未搜索时沿用顶层默认展开或用户手动调整的结果。 */
  const searchExpandedIdsData = useMemo(
    () => new Set<OrgTreeKey>(collectParentIdsFn(filteredNodesData)),
    [filteredNodesData],
  );
  const expandedIdsData = isSearchingState ? searchExpandedIdsData : expandedIdsState ?? rootIdsData;

  /** 树节点尺寸不含 xs，xs 档沿用 sm 的节点密度。 */
  const treeSizeData: 'sm' | 'md' | 'lg' = size === 'xs' ? 'sm' : size;

  /**
   * 转发勾选变化。键盘全选只勾选当前展开且符合搜索条件的节点，保留已有选择。
   * @param treeSelectionData - Tree 回传的勾选集合或全选标记
   */
  const changeSelectionFn = useCallback((treeSelectionData: Iterable<OrgTreeKey> | 'all') => {
    if (treeSelectionData !== 'all') {
      onChangeCheckedKeysFn(new Set([...treeSelectionData].map(Number)));
      return;
    }
    if (!allowsSelectAll) return;
    const checkedKeysData = new Set(selectedKeysData);
    const pendingNodesData = [...filteredNodesData];
    for (const nodeData of pendingNodesData) {
      checkedKeysData.add(Number(nodeData.id));
      if (expandedIdsData.has(nodeData.id)) pendingNodesData.push(...(nodeData.children ?? []));
    }
    onChangeCheckedKeysFn(checkedKeysData);
  }, [allowsSelectAll, expandedIdsData, filteredNodesData, onChangeCheckedKeysFn, selectedKeysData]);

  const changeExpandedFn = useCallback((nextExpandedIdsData: Set<OrgTreeKey>) => {
    setExpandedIdsFn(nextExpandedIdsData);
  }, []);

  if (loadStateCode === 'loading') {
    return <p role="status" className="px-2 py-3 text-center text-xs text-muted-text">{t('common.loading')}</p>;
  }
  if (loadStateCode === 'error') {
    return (
      <div role="status" className="flex flex-col items-center gap-2 px-2 py-3 text-center text-xs text-muted-text">
        <span>{t('component.orgSelectTree.loadError')}</span>
        <HrsButton size="xs" variant="ghost" type="button" onClick={onRetryFn}>
          {t('common.retry')}
        </HrsButton>
      </div>
    );
  }

  return (
    <>
      <HrsInput
        size={size}
        autoFocus
        aria-label={t('component.orgSelectTree.search')}
        placeholder={t('component.orgSelectTree.search')}
        prefixNode={<Search size={14} aria-hidden="true" />}
        clearLabel={t('component.orgSelectTree.clearSearch')}
        value={searchMsg}
        onChange={searchEventData => setSearchFn(searchEventData.target.value)}
        className="w-full"
      />
      <ScrollShadow className="min-h-0 flex-auto">
        {filteredNodesData.length === 0 ? (
          <p role="status" className="px-2 py-3 text-center text-xs text-muted-text">
            {isSearchingState
              ? t('component.orgSelectTree.noMatch')
              : t('component.orgSelectTree.empty')}
          </p>
        ) : (
          <Tree
            aria-label={labelMsg}
            items={filteredNodesData}
            size={treeSizeData}
            selectionMode={treeSelectionMode}
            showCheckboxes
            selectedKeys={selectedKeysData}
            onSelectionChange={changeSelectionFn}
            expandedKeys={expandedIdsData}
            onExpandedChange={changeExpandedFn}
            isDisabled={isDisabled}
          />
        )}
      </ScrollShadow>
    </>
  );
});

/**
 * 组织树下拉选择：点击触发器展开弹层，弹层顶部搜索组织名称，下方为组织树。
 * @param props - 见 OrgSelectTreeProps，表单字段与 HrsSelect 保持一致
 */
export function OrgSelectTree({
  value,
  defaultValue,
  onChange,
  selectionMode = 'multiple',
  nodeCascade = false,
  isNodeDisabledFn,
  label,
  description,
  errorMessage,
  placeholder,
  size = 'sm',
  isDisabled = false,
  isInvalid = false,
  isRequired = false,
  fullWidth = false,
  ariaLabel,
  ariaLabelledBy,
  className,
  popoverClassName,
}: OrgSelectTreeProps) {
  const { t } = useUiLanguage();
  const triggerId = useId();
  const labelIdData = `${triggerId}-label`;
  const descriptionIdData = useId();
  const errorMessageIdData = useId();
  const [isOpenState, setOpenFn] = useState(false);

  const {
    orgTreeNodesData,
    orgLoadStateCode,
    orgSelectedKeysData,
    orgFirstSelectedNameMsg,
    restSelectedCountData,
    queryOrgTreeFn,
    orgCheckedKeysData,
    changeOrgCheckedKeysFn,
    removeOrgFirstFn,
  } = useOrgSelectTree({ isDisabled, selectionMode, nodeCascade, value, defaultValue, isNodeDisabledFn, onChange });

  const isSingleState = selectionMode === 'single';
  const triggerLabelMsg = ariaLabel ?? t('component.orgSelectTree.triggerAria');
  const placeholderMsg = placeholder || t('component.orgSelectTree.placeholder');
  const describedByIdMsg = [
    description && !errorMessage ? descriptionIdData : null,
    errorMessage ? errorMessageIdData : null,
  ].filter((idCode): idCode is string => Boolean(idCode)).join(' ') || undefined;

  /** 弹层开合；关闭时弹层内容卸载，搜索词与临时展开集合随之重置。 */
  const changeOpenFn = useCallback((isOpenNextState: boolean) => {
    setOpenFn(isOpenNextState);
  }, []);

  /** 单选值改变后收起弹层，多选保持展开。 */
  const handleChangeCheckedKeysFn = useCallback((checkedKeysData: Set<number>) => {
    if (changeOrgCheckedKeysFn(checkedKeysData) && isSingleState) setOpenFn(false);
  }, [changeOrgCheckedKeysFn, isSingleState]);

  /** 重试入口保持稳定引用，避免无关渲染击穿弹层 memo。 */
  const retryQueryOrgTreeFn = useCallback(() => { void queryOrgTreeFn(); }, [queryOrgTreeFn]);

  return (
    <div
      // .select 让无效态、禁用态等规则与 HrsSelect 走同一套 CSS（.select[data-invalid] .select__trigger）。
      className={cn('select flex min-w-0 flex-col gap-1', fullWidth ? 'w-full' : 'w-50', className)}
      data-invalid={isInvalid || undefined}
      aria-invalid={isInvalid || undefined}
      data-required={isRequired || undefined}
    >
      {label && <label id={labelIdData} htmlFor={triggerId} className="form-field-label">{label}</label>}

      <Popover isOpen={isOpenState} onOpenChange={changeOpenFn}>
        <AriaButton
          // 显式 button 语义：控件常嵌在 form 内，默认 type 会让点击触发器提交表单。
          type="button"
          id={triggerId}
          aria-label={label || ariaLabelledBy ? undefined : triggerLabelMsg}
          aria-labelledby={label ? labelIdData : ariaLabelledBy}
          aria-describedby={describedByIdMsg}
          aria-haspopup="dialog"
          aria-expanded={isOpenState}
          data-invalid={isInvalid || undefined}
          isDisabled={isDisabled}
          className={cn(
            // 与 HrsSelect 触发器共用同一套外观：form-field-trigger-surface 提供字段表面、布局与状态反馈。
            'select__trigger form-field-trigger-surface',
            FORM_HEIGHT_SIZE[size],
            FORM_RADIUS_SIZE[size],
            FORM_FIELD_TRIGGER_PADDING_SIZE[size],
            FORM_TEXT_SIZE[size],
            'items-center justify-between gap-2',
          )}
        >
          {orgSelectedKeysData.size === 0 ? (
            <span className={cn(FORM_TEXT_SIZE[size], 'min-w-0 flex-1 truncate text-left text-field-placeholder')}>
              {placeholderMsg}
            </span>
          ) : isSingleState ? (
            <span className="min-w-0 flex-1 truncate text-left">{orgFirstSelectedNameMsg}</span>
          ) : (
            <span className="flex min-w-0 flex-1 items-center gap-1">
              <Chip size={size} radius="sm" variant="secondary" onClose={removeOrgFirstFn}>
                <span className="min-w-0 truncate text-field-foreground">{orgFirstSelectedNameMsg}</span>
              </Chip>
              {restSelectedCountData > 0 && (
                <Chip size={size} radius="sm" variant="secondary">
                  + {restSelectedCountData}
                </Chip>
              )}
            </span>
          )}
          <ChevronDown
            size={14}
            aria-hidden="true"
            // 与 HrsSelect 的 Select.Indicator 完全一致：同一套类名与 data-open 旋转约定。
            className="select__indicator transition-transform duration-200 data-[open=true]:rotate-180"
            data-open={isOpenState || undefined}
          />
        </AriaButton>

        <Popover.Content
          placement="bottom start"
          offset={4}
          // 高度跟随内容，不设固定值；真正超出可视空间时由 react-aria 写入 max-height，内部再滚动。
          style={{ minWidth: 'max(var(--trigger-width, 0px), 18rem)' }}
          className={cn('form-popover-surface', FORM_RADIUS_SIZE[size], 'flex flex-col overflow-hidden', popoverClassName)}
        >
          <Popover.Dialog
            aria-label={triggerLabelMsg}
            className="flex max-h-full min-h-0 flex-auto flex-col gap-2 p-1"
          >
            <OrgTreePanel
              treeNodesData={orgTreeNodesData}
              selectedKeysData={orgCheckedKeysData}
              size={size}
              treeSelectionMode={nodeCascade ? 'multiple' : selectionMode}
              allowsSelectAll={!isSingleState}
              isDisabled={isDisabled}
              loadStateCode={orgLoadStateCode}
              labelMsg={triggerLabelMsg}
              onChangeCheckedKeysFn={handleChangeCheckedKeysFn}
              onRetryFn={retryQueryOrgTreeFn}
            />
          </Popover.Dialog>
        </Popover.Content>
      </Popover>

      {description && !errorMessage && (
        <p id={descriptionIdData} className="form-field-description">{description}</p>
      )}
      {errorMessage && (
        <p id={errorMessageIdData} className="form-field-error-message">{errorMessage}</p>
      )}
    </div>
  );
}
