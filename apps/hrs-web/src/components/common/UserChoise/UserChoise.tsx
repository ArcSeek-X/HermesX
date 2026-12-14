/**
 * @file UserChoise.tsx
 * @description 表单选人字段，通过组织树和分页表格选择用户，确认后提交用户主键与选中行。
 * @author Lensgcx (GaoCangxiong)
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Chip } from '@components/basic/Chip';
import { HrsButton } from '@components/basic/HrsButton';
import { HrsCheckbox } from '@components/basic/HrsCheckbox';
import { Modal } from '@components/basic/Modal';
import { Table, type TableColumnDef } from '@components/basic/Table';
import { UserIdentityCard } from '@components/common/Card/UserIdentityCard';
import { ConfirmDialog } from '@components/common/ConfirmDialog';
import { OrgTree } from '@components/common/OrgTree';
import { SearchConditions } from '@components/common/SearchConditions';
import {
  FORM_FIELD_TRIGGER_PADDING_SIZE, FORM_HEIGHT_SIZE, FORM_RADIUS_SIZE,
  FORM_SELECT_SURFACE, FORM_TEXT_SIZE, type FormSize,
} from '@components/config/formSize';
import { userApi } from '@/api/system/userManagement';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { useUserManagement } from '@/hooks/pages/System/useUserManagement';
import { createUserSearchConditionsFn } from '@/pages/SystemMode/userManagementPage/config/userSearchConditionsData';
import type { UserFilterDef, UserRowDef } from '@/types/systemUser';
import { cn } from '@/utils/cn';

/** 可空字段无值时的占位文案，与用户管理表格保持一致。 */
const EMPTY_TEXT = '—';

/** 选中用户以完整表格行回传，调用方可直接读取列表字段。 */
export type UserChoiseValue = UserRowDef;

/** 单选和多选统一使用用户主键数组，单选最多保留一项。 */
export interface UserChoiseProps {
  /** 受控选中用户主键。 */
  value?: readonly number[];
  /** 非受控初始用户主键。 */
  defaultValue?: readonly number[];
  /** 原生表单字段名。传入后每个选中 ID 对应一个同名表单项。 */
  name?: string;
  label?: string;
  placeholder?: string;
  description?: string;
  errorMessage?: string;
  size?: FormSize;
  selectionMode?: 'single' | 'multiple';
  fullWidth?: boolean;
  isDisabled?: boolean;
  isRequired?: boolean;
  isInvalid?: boolean;
  className?: string;
  /** 确认后回传用户主键、本次操作的行和全部选中行，后两者顺序与主键一致。 */
  onChange?: (
    userIds: number[],
    currentRow: UserChoiseValue | null,
    selectedRows: UserChoiseValue[],
  ) => void;
}

/**
 * 按主键去重，并在单选时保留第一项。
 * @param userIds - 当前值或初始值
 * @param selectionMode - 选择模式
 * @returns 用于回显和编辑的主键顺序
 */
function normalizeSelection(userIds: readonly number[], selectionMode: UserChoiseProps['selectionMode']) {
  if (selectionMode === 'single') return userIds.slice(0, 1);
  const seen = new Set<number>();
  return userIds.filter(userId => {
    if (seen.has(userId)) return false;
    seen.add(userId);
    return true;
  });
}

/**
 * 按主键读取完整用户行。
 * @param userIds - 待解析的用户主键
 * @returns 成功解析的行，失败的请求被跳过
 */
async function loadUserRows(userIds: number[]): Promise<UserRowDef[]> {
  const results = await Promise.allSettled(userIds.map(userId => userApi.getUser(userId)));
  return results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
}

/** 弹窗按打开会话挂载，筛选和选中草稿随取消或关闭丢弃。 */
function UserChoiseDialog({
  title, selectedIds, setSelectedIds, rowsById, cacheRows, selectionMode, isDisabled, onClose, onConfirm,
}: {
  title: string;
  selectedIds: number[];
  setSelectedIds: (nextIds: number[]) => void;
  rowsById: Map<number, UserRowDef>;
  cacheRows: (rows: UserRowDef[]) => void;
  selectionMode: NonNullable<UserChoiseProps['selectionMode']>;
  isDisabled: boolean;
  onClose: () => void;
  onConfirm: (userIds: number[], currentRow: UserRowDef | null, selectedUsers: UserRowDef[]) => void;
}) {
  const { t } = useUiLanguage();
  const [isResolvingState, setResolvingState] = useState(false);
  const [isResolveFailedState, setResolveFailedState] = useState(false);
  /** 本次会话最后一次单独勾选或取消的表格行；全选、清空等批量操作会重置为空。 */
  const lastTouchedRowRef = useRef<UserRowDef | null>(null);
  const {
    userTableData, isUserFetchingState, userQueryErrorData, queryUserTableFn,
    changeUserOrganizationSelectionFn, changeUserTablePageFn, retryUserQueryFn,
  } = useUserManagement();
  const conditions = useMemo(() => createUserSearchConditionsFn(t), [t]);
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const usersOnPage = useMemo(() => new Map(userTableData.list.map(user => [user.userId, user])), [userTableData.list]);
  const selectedOnPageCount = userTableData.list.filter(user => selectedIdSet.has(user.userId)).length;
  const isPageSelected = userTableData.list.length > 0 && selectedOnPageCount === userTableData.list.length;
  const isSelectionDisabled = isDisabled || isUserFetchingState || Boolean(userQueryErrorData);

  /** 浏览过的行进入缓存，跨页勾选和确认时仍能拿到完整行。 */
  useEffect(() => {
    cacheRows(userTableData.list);
  }, [cacheRows, userTableData.list]);

  const columns = useMemo<TableColumnDef<UserRowDef>[]>(() => [
    {
      key: 'selection', title: t('component.userChoise.selection'), align: 'center',
      minWidth: 44, defaultWidth: '5%', isRowHeader: false, fixed: 'left',
      headerContent: selectionMode === 'multiple' ? (
        <div className="grid place-items-center" title={t('common.selectAllCurrent')}>
          <HrsCheckbox
            slot={null}
            size="sm"
            isSelected={isPageSelected}
            isIndeterminate={selectedOnPageCount > 0 && !isPageSelected}
            isDisabled={isSelectionDisabled || usersOnPage.size === 0}
            aria-label={t('common.selectAllCurrent')}
            onChange={checked => {
              lastTouchedRowRef.current = null;
              if (!checked) {
                setSelectedIds(selectedIds.filter(userId => !usersOnPage.has(userId)));
                return;
              }
              const additions = [...usersOnPage.keys()].filter(userId => !selectedIdSet.has(userId));
              setSelectedIds([...selectedIds, ...additions]);
            }}
          />
        </div>
      ) : undefined,
      render: row => (
        <div className="grid place-items-center">
          <HrsCheckbox
            size="sm"
            isSelected={selectedIdSet.has(row.userId)}
            isDisabled={isSelectionDisabled}
            aria-label={row.organizationName ? `${row.userName} · ${row.organizationName}` : row.userName}
            onChange={checked => {
              lastTouchedRowRef.current = row;
              if (!checked) {
                setSelectedIds(selectedIds.filter(selectedId => selectedId !== row.userId));
                return;
              }
              cacheRows([row]);
              if (selectionMode === 'single') {
                setSelectedIds([row.userId]);
                return;
              }
              if (!selectedIdSet.has(row.userId)) setSelectedIds([...selectedIds, row.userId]);
            }}
          />
        </div>
      ),
    },
    {
      key: 'userAccount', title: t('userManagement.column.userNameAndAccount'),
      minWidth: 140, defaultWidth: '18%', isRowHeader: true, fixed: 'left',
      render: ({ userAvatar, userName, userAccount, userSex }) => (
        <UserIdentityCard userAvatar={userAvatar} userName={userName} userAccount={userAccount} userSex={userSex} />
      ),
    },
    { key: 'organizationName', title: t('userManagement.column.organizationName'), minWidth: 96, defaultWidth: '20%' },
    { key: 'userPosition', title: t('userManagement.column.userPosition'), align: 'center', minWidth: 72, defaultWidth: '12%' },
    { key: 'userJob', title: t('userManagement.column.userJob'), align: 'center', minWidth: 72, defaultWidth: '12%' },
    {
      key: 'userAge', title: t('userManagement.column.userAge'), align: 'center', minWidth: 56, defaultWidth: '7%',
      render: ({ userAge }) => userAge ?? EMPTY_TEXT,
    },
    {
      key: 'userPhone', title: t('userManagement.column.userPhone'), align: 'center', minWidth: 108, defaultWidth: '12%',
      render: ({ userPhone }) => userPhone || EMPTY_TEXT,
    },
    {
      key: 'userEmploymentState', title: t('userManagement.column.userEmploymentState'), align: 'center',
      minWidth: 80, defaultWidth: '7%',
      render: ({ userEmploymentState }) => (
        <Chip size="xs" color={userEmploymentState === 1 ? 'success' : 'danger'} variant="soft">
          {t(userEmploymentState === 1 ? 'userManagement.employed' : 'userManagement.resigned')}
        </Chip>
      ),
    },
    {
      key: 'userStatus', title: t('userManagement.column.userStatus'), align: 'center', minWidth: 80, defaultWidth: '7%',
      render: ({ userStatus }) => (
        <Chip size="xs" color={userStatus === 1 ? 'success' : 'danger'} variant="soft">
          {t(userStatus === 1 ? 'userManagement.enabled' : 'userManagement.disabled')}
        </Chip>
      ),
    },
  ], [cacheRows, isPageSelected, isSelectionDisabled, selectedIdSet, selectedIds, selectedOnPageCount, selectionMode, setSelectedIds, t, usersOnPage]);

  /** 确认前补齐缺失的表格行，全部解析成功才回传。 */
  async function confirmSelection() {
    const missingIds = selectedIds.filter(userId => !rowsById.has(userId));
    if (missingIds.length === 0) {
      onConfirm(selectedIds, lastTouchedRowRef.current, selectedIds.map(userId => rowsById.get(userId)!));
      return;
    }

    setResolveFailedState(false);
    setResolvingState(true);
    const loadedRows = await loadUserRows(missingIds);
    setResolvingState(false);
    cacheRows(loadedRows);
    const resolvedRows = new Map(rowsById);
    for (const row of loadedRows) resolvedRows.set(row.userId, row);
    const selectedRows = selectedIds.flatMap(userId => {
      const row = resolvedRows.get(userId);
      return row ? [row] : [];
    });
    if (selectedRows.length !== selectedIds.length) {
      setResolveFailedState(true);
      return;
    }
    onConfirm(selectedIds, lastTouchedRowRef.current, selectedRows);
  }

  return (
    <>
      <Modal.Header>
        <Modal.Heading>
          {title}
          <span className="text-xs text-foreground-dim">
            {selectionMode === 'single' ? '（单选）' : '（多选）'}
          </span>
        </Modal.Heading>
        <Modal.CloseTrigger />
      </Modal.Header>
      <Modal.Body className="!flex min-h-0 flex-1 flex-col">
        <div className="grid flex-1 gap-4 pb-4 lg:min-h-0 lg:grid-cols-[minmax(13rem,16rem)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
          <div className="flex h-60 min-w-0 flex-col overflow-hidden rounded-xl border border-subtle p-3 lg:h-auto lg:min-h-0">
            <OrgTree isDisabledState={isDisabled} onOrgSelectionChangeFn={changeUserOrganizationSelectionFn} />
          </div>
          <div
            className="flex min-w-0 flex-col gap-3 lg:min-h-0 lg:overflow-y-auto"
            onSubmit={event => event.stopPropagation()}
            onReset={event => event.stopPropagation()}
          >
            <SearchConditions
              conditionsData={conditions}
              isDisabledState={isDisabled || isUserFetchingState}
              onQueryFn={filters => queryUserTableFn(filters as UserFilterDef[])}
            />
            {Boolean(userQueryErrorData) && (
              <div className="flex items-center justify-between gap-3 rounded-md border border-subtle px-3 py-2" role="alert">
                <span>{t('component.userChoise.queryError')}</span>
                <HrsButton
                  type="button"
                  size="xs"
                  variant="secondary"
                  isDisabled={isDisabled}
                  onClick={retryUserQueryFn}
                >
                  {t('common.retry')}
                </HrsButton>
              </div>
            )}
            <Table
              wrapperClassName="min-h-72 lg:min-h-48"
              rowKey="userId"
              columns={columns}
              rows={userTableData.list}
              pagination={{
                total: userTableData.total,
                pages: userTableData.pages,
                pageNum: userTableData.pageNum,
                pageSize: userTableData.pageSize,
                onPageChange: page => {
                  if (!isDisabled && !isUserFetchingState) changeUserTablePageFn(page);
                },
              }}
              fillHeight
              isLoading={isUserFetchingState}
            />
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <span className="text-sm text-foreground-dim" role="status">
                {t('component.userChoise.selectedCount', { count: selectedIds.length })}
              </span>
              {selectedIds.length > 0 && (
                <HrsButton
                  type="button"
                  size="xs"
                  variant="danger"
                  isDisabled={isDisabled}
                  onClick={() => {
                    lastTouchedRowRef.current = null;
                    setSelectedIds([]);
                  }}
                >
                  {t('common.allClear')}
                </HrsButton>
              )}
            </div>
            {isResolveFailedState && (
              <p className="text-xs text-danger" role="alert">{t('component.userChoise.resolveError')}</p>
            )}
            {selectedIds.length > 0 && (
              <ul className="flex max-h-24 flex-wrap gap-2 overflow-auto">
                {[...selectedIds].reverse().map(userId => {
                  const identity = rowsById.get(userId);
                  const userName = identity?.userName ?? `#${userId}`;
                  return (
                    <li key={userId} className="min-w-[9rem] max-w-full">
                      <UserIdentityCard
                        userAvatar={identity?.userAvatar ?? null}
                        userName={userName}
                        userAccount={identity?.userAccount ?? ''}
                        userSex={identity?.userSex}
                        type="noteCard"
                        isCloseDisabled={isDisabled}
                        closeLabel={`${t('component.userChoise.remove')} ${userName}`}
                        onClose={() => {
                          lastTouchedRowRef.current = null;
                          setSelectedIds(selectedIds.filter(selectedId => selectedId !== userId));
                        }}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </Modal.Body>
      <Modal.Footer>
        <HrsButton
          type="button"
          size="sm"
          isDisabled={isDisabled || isResolvingState}
          onClick={() => { void confirmSelection(); }}
        >
          {t('common.confirm')}
        </HrsButton>
        <HrsButton type="button" variant="secondary" size="sm" onClick={onClose}>{t('common.cancel')}</HrsButton>
      </Modal.Footer>
    </>
  );
}

/** 表单选人字段，单击触发器打开只读选人弹窗。 */
export function UserChoise({
  className,
  value,
  defaultValue = [],
  name,
  label,
  placeholder,
  description,
  errorMessage,
  size = 'sm',
  selectionMode = 'multiple',
  fullWidth = false,
  isDisabled = false,
  isRequired = false,
  isInvalid = false,
  onChange,
}: UserChoiseProps) {
  const { t } = useUiLanguage();
  const triggerId = useId();
  const labelId = `${triggerId}-label`;
  const messageId = `${triggerId}-message`;
  const [internalIds, setInternalIds] = useState(() => normalizeSelection(defaultValue, selectionMode));
  const [rowsById, setRowsById] = useState<Map<number, UserRowDef>>(() => new Map());
  const [isOpen, setOpen] = useState(false);
  const [draftIds, setDraftIds] = useState<number[]>([]);
  const [isDiscardOpen, setDiscardOpen] = useState(false);
  const attemptedIdsRef = useRef(new Set<number>());
  const selectedIds = useMemo(
    () => normalizeSelection(value ?? internalIds, selectionMode),
    [internalIds, selectionMode, value],
  );
  const dialogTitle = t('component.userChoise.title');
  const placeholderText = placeholder ?? dialogTitle;
  const message = errorMessage || description;
  const showInvalid = isInvalid || Boolean(errorMessage);
  const firstSelectedRow = selectedIds.length > 0 ? rowsById.get(selectedIds[0]) : undefined;

  /** 合并已解析的表格行，供触发器、已选区域和确认回传共用。 */
  const cacheRows = useCallback((rows: UserRowDef[]) => {
    if (rows.length === 0) return;
    setRowsById(current => {
      const next = new Map(current);
      for (const row of rows) next.set(row.userId, row);
      return next;
    });
  }, []);

  /** 主键缺少行数据时按需解析；失败后不再重复请求，避免反复触发。 */
  useEffect(() => {
    const pendingIds = selectedIds.filter(userId => !rowsById.has(userId) && !attemptedIdsRef.current.has(userId));
    if (pendingIds.length === 0) return;
    for (const userId of pendingIds) attemptedIdsRef.current.add(userId);
    void loadUserRows(pendingIds).then(cacheRows);
  }, [cacheRows, rowsById, selectedIds]);

  /** 关闭选人弹窗并释放本次草稿。 */
  function closePicker() {
    setDiscardOpen(false);
    setOpen(false);
    setDraftIds([]);
  }

  /** 有已选项或清空了原值时，关闭前请求确认。 */
  function requestClose() {
    if (draftIds.length > 0 || selectedIds.length > 0) {
      setDiscardOpen(true);
    } else {
      closePicker();
    }
  }

  /** 从表单值初始化弹窗，并统一处理遮罩、关闭按钮与 Escape。 */
  function changeOpen(open: boolean) {
    if (open) {
      setDraftIds([...selectedIds]);
      setOpen(true);
    } else {
      requestClose();
    }
  }

  return (
    <div
      className={cn('select flex min-w-0 flex-col gap-1', fullWidth ? 'w-full' : 'w-50', className)}
      data-invalid={showInvalid || undefined}
      data-required={isRequired || undefined}
    >
      {label && (
        <label className="form-field-label" id={labelId} htmlFor={triggerId}>
          {label}
          {isRequired && <span aria-hidden="true" className="ms-0.5 text-danger">*</span>}
        </label>
      )}
      {name && selectedIds.map(userId => (
        <input key={userId} type="hidden" name={name} value={userId} disabled={isDisabled} />
      ))}
      <Modal.Root isOpen={isOpen} onOpenChange={changeOpen}>
        <HrsButton
          className={cn('select__trigger w-full justify-between gap-2', FORM_SELECT_SURFACE.trigger,
            FORM_HEIGHT_SIZE[size], FORM_RADIUS_SIZE[size], FORM_FIELD_TRIGGER_PADDING_SIZE[size], FORM_TEXT_SIZE[size])}
          data-invalid={showInvalid || undefined}
          id={triggerId}
          type="button"
          variant="ghost"
          size={size}
          isDisabled={isDisabled}
          aria-label={label ? undefined : placeholderText}
          aria-labelledby={label ? labelId : undefined}
          aria-describedby={message ? messageId : undefined}
          aria-invalid={showInvalid || undefined}
        >
          <span className={cn('min-w-0 flex-1 truncate text-left', selectedIds.length === 0 && 'text-field-placeholder')}>
            {firstSelectedRow?.userName ?? (selectedIds.length > 0 ? `#${selectedIds[0]}` : placeholderText)}
          </span>
          {selectedIds.length > 1 && <span className="shrink-0">+ {selectedIds.length - 1}</span>}
          <ChevronDown className={FORM_SELECT_SURFACE.indicator} data-open={isOpen || undefined} size={14} aria-hidden="true" />
        </HrsButton>
        <Modal.Backdrop variant="blur">
          <Modal.Container size="cover" placement="center" scroll="inside">
            <Modal.Dialog className="hrs-modal-dialog">
              {isOpen && (
                <UserChoiseDialog
                  selectedIds={draftIds}
                  title={dialogTitle}
                  selectionMode={selectionMode}
                  isDisabled={isDisabled}
                  rowsById={rowsById}
                  cacheRows={cacheRows}
                  setSelectedIds={setDraftIds}
                  onClose={requestClose}
                  onConfirm={(userIds, currentRow, selectedUsers) => {
                    const selection = normalizeSelection(userIds, selectionMode);
                    const rowsByIdMap = new Map(selectedUsers.map(row => [row.userId, row]));
                    const selectionRows = selection.flatMap(userId => {
                      const row = rowsByIdMap.get(userId);
                      return row ? [row] : [];
                    });
                    if (value === undefined) setInternalIds(selection);
                    closePicker();
                    onChange?.(selection, currentRow, selectionRows);
                  }}
                />
              )}
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>
      <ConfirmDialog
        title={t('component.userChoise.discardTitle')}
        message={t('component.userChoise.discardDescription')}
        confirmText={t('component.userChoise.discardConfirm')}
        cancelText={t('component.userChoise.keepSelecting')}
        isOpen={isDiscardOpen}
        isDanger
        onConfirm={closePicker}
        onCancel={() => setDiscardOpen(false)}
      />
      {message && <p className={errorMessage ? 'form-field-error-message' : 'form-field-description'} id={messageId}>{message}</p>}
    </div>
  );
}
