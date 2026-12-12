/**
 * @file UserChoise.tsx
 * @description 表单选人字段，通过组织树和分页表格选择用户，确认后提交表单值。
 * @author Lensgcx (GaoCangxiong)
 */
import { useId, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { HrsButton } from '@components/basic/HrsButton';
import { HrsCheckbox } from '@components/basic/HrsCheckbox';
import { Modal } from '@components/basic/Modal';
import { Table, type TableColumnDef } from '@components/basic/Table';
import { OrgTree } from '@components/common/OrgTree';
import { SearchConditions } from '@components/common/SearchConditions';
import {
  FORM_FIELD_TRIGGER_PADDING_SIZE, FORM_HEIGHT_SIZE, FORM_RADIUS_SIZE,
  FORM_SELECT_SURFACE, FORM_TEXT_SIZE, type FormSize,
} from '@components/config/formSize';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { useUserManagement } from '@/hooks/pages/System/useUserManagement';
import { createUserSearchConditionsFn } from '@/pages/SystemMode/userManagementPage/config/userSearchConditionsData';
import type { UserFilterDef, UserRowDef } from '@/types/systemUser';
import { cn } from '@/utils/cn';

/** 用户主键用于提交，姓名用于已选值回显。 */
export type UserChoiseValue = Pick<UserRowDef, 'userId' | 'userName'>;

/** 单选和多选统一使用用户摘要数组，单选最多保留一项。 */
export interface UserChoiseProps {
  /** 受控选中值。 */
  value?: readonly UserChoiseValue[];
  /** 非受控初始值。 */
  defaultValue?: readonly UserChoiseValue[];
  /** 原生表单字段名。传入后每个选中 ID 对应一个同名表单项。 */
  name?: string;
  label?: string;
  placeholder?: string;
  dialogTitle?: string;
  description?: string;
  errorMessage?: string;
  size?: FormSize;
  selectionMode?: 'single' | 'multiple';
  fullWidth?: boolean;
  isDisabled?: boolean;
  isRequired?: boolean;
  isInvalid?: boolean;
  className?: string;
  /** 点击确定时提交选中用户。调用方可通过 userId 取得主键。 */
  onChange?: (users: UserChoiseValue[]) => void;
}

/**
 * 按主键去重，并在单选时保留第一项。
 * @param users - 当前值或初始值
 * @param selectionMode - 选择模式
 * @returns 用于回显和编辑的选择
 */
function normalizeSelection(users: readonly UserChoiseValue[], selectionMode: UserChoiseProps['selectionMode']) {
  if (selectionMode === 'single') return users.slice(0, 1);
  const seen = new Set<number>();
  return users.filter(({ userId }) => {
    if (seen.has(userId)) return false;
    seen.add(userId);
    return true;
  });
}

/** 弹窗按打开会话挂载，筛选和选中草稿随取消或关闭丢弃。 */
function UserChoiseDialog({ title, initialSelection, selectionMode, isDisabled, onClose, onConfirm }: {
  title: string;
  initialSelection: UserChoiseValue[];
  selectionMode: NonNullable<UserChoiseProps['selectionMode']>;
  isDisabled: boolean;
  onClose: () => void;
  onConfirm: (selection: UserChoiseValue[]) => void;
}) {
  const { t } = useUiLanguage();
  const [draft, setDraft] = useState(initialSelection);
  const {
    userTableData, isUserFetchingState, userQueryErrorData, queryUserTableFn,
    changeUserOrganizationSelectionFn, changeUserTablePageFn, retryUserQueryFn,
  } = useUserManagement();
  const conditions = useMemo(() => createUserSearchConditionsFn(t), [t]);
  const selectedIds = useMemo(() => new Set(draft.map(user => user.userId)), [draft]);
  const isSelectionDisabled = isDisabled || isUserFetchingState || Boolean(userQueryErrorData);

  const columns = useMemo<TableColumnDef<UserRowDef>[]>(() => [
    {
      key: 'selection', title: t('component.userChoise.selection'), align: 'center',
      minWidth: 54, defaultWidth: 64, isRowHeader: false,
      render: ({ userId, userName, organizationName }) => (
        <HrsCheckbox
          size="sm"
          isSelected={selectedIds.has(userId)}
          isDisabled={isSelectionDisabled}
          aria-label={organizationName ? `${userName} · ${organizationName}` : userName}
          onChange={checked => setDraft(current => {
            if (!checked) return current.filter(user => user.userId !== userId);
            const user = { userId, userName };
            if (selectionMode === 'single') return [user];
            return current.some(item => item.userId === userId) ? current : [...current, user];
          })}
        />
      ),
    },
    { key: 'userName', title: t('userManagement.field.userName'), minWidth: 100, defaultWidth: '30%', isRowHeader: true },
    { key: 'organizationName', title: t('userManagement.field.organizationName'), minWidth: 120, defaultWidth: '40%' },
    { key: 'userPosition', title: t('userManagement.field.userPosition'), minWidth: 96, defaultWidth: '30%' },
  ], [isSelectionDisabled, selectedIds, selectionMode, t]);

  return (
    <>
      <Modal.Header>
        <Modal.Heading>{title}</Modal.Heading>
        <Modal.CloseTrigger />
      </Modal.Header>
      <Modal.Body>
        <div className="grid gap-4 pb-4 lg:grid-cols-[minmax(13rem,16rem)_minmax(0,1fr)]">
          <div className="flex h-60 min-w-0 flex-col overflow-hidden rounded-xl border border-subtle p-3 lg:h-[30rem]">
            <OrgTree isDisabledState={isDisabled} onOrgSelectionChangeFn={changeUserOrganizationSelectionFn} />
          </div>
          <div className="flex min-w-0 flex-col gap-3">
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
              height={320}
              isLoading={isUserFetchingState}
            />
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-text" role="status">{t('common.selectedCount', { count: draft.length })}</span>
              {draft.length > 0 && (
                <HrsButton
                  type="button"
                  size="xs"
                  variant="ghost"
                  isDisabled={isDisabled}
                  onClick={() => setDraft([])}
                >
                  {t('common.clear')}
                </HrsButton>
              )}
            </div>
            {draft.length > 0 && (
              <ul className="flex max-h-24 flex-wrap gap-2 overflow-auto">
                {draft.map(user => (
                  <li key={user.userId}>
                    <HrsButton
                      type="button"
                      size="xs"
                      variant="secondary"
                      isDisabled={isDisabled}
                      aria-label={`${t('component.userChoise.remove')} ${user.userName}`}
                      onClick={() => setDraft(current => current.filter(item => item.userId !== user.userId))}
                    >
                      {user.userName} <span aria-hidden="true">×</span>
                    </HrsButton>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Modal.Body>
      <Modal.Footer>
        <HrsButton type="button" variant="secondary" size="sm" onClick={onClose}>{t('common.cancel')}</HrsButton>
        <HrsButton type="button" size="sm" isDisabled={isDisabled} onClick={() => onConfirm(draft)}>{t('common.confirm')}</HrsButton>
      </Modal.Footer>
    </>
  );
}

/** 表单选人字段，单击触发器打开只读选人弹窗。 */
export function UserChoise({
  value, defaultValue = [], name, label, placeholder, dialogTitle, description, errorMessage,
  size = 'sm', selectionMode = 'multiple', fullWidth = false, isDisabled = false,
  isRequired = false, isInvalid = false, className, onChange,
}: UserChoiseProps) {
  const { t } = useUiLanguage();
  const triggerId = useId();
  const labelId = `${triggerId}-label`;
  const messageId = `${triggerId}-message`;
  const [internalSelection, setInternalSelection] = useState(() => normalizeSelection(defaultValue, selectionMode));
  const [initialSelection, setInitialSelection] = useState<UserChoiseValue[] | null>(null);
  const selectedUsers = normalizeSelection(value ?? internalSelection, selectionMode);
  const title = dialogTitle ?? t('component.userChoise.title');
  const placeholderText = placeholder ?? title;
  const message = errorMessage || description;
  const showInvalid = isInvalid || Boolean(errorMessage);
  const isOpen = initialSelection !== null;

  return (
    <div
      className={cn('select flex min-w-0 flex-col gap-1', fullWidth ? 'w-full' : 'w-50', className)}
      data-invalid={showInvalid || undefined}
      data-required={isRequired || undefined}
    >
      {label && <label className="form-field-label" id={labelId} htmlFor={triggerId}>{label}</label>}
      {name && selectedUsers.map(user => (
        <input key={user.userId} type="hidden" name={name} value={user.userId} disabled={isDisabled} />
      ))}
      <Modal.Root isOpen={isOpen} onOpenChange={open => setInitialSelection(open ? selectedUsers : null)}>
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
          <span className={cn('min-w-0 flex-1 truncate text-left', selectedUsers.length === 0 && 'text-field-placeholder')}>
            {selectedUsers[0]?.userName ?? placeholderText}
          </span>
          {selectedUsers.length > 1 && <span className="shrink-0">+ {selectedUsers.length - 1}</span>}
          <ChevronDown className={FORM_SELECT_SURFACE.indicator} data-open={isOpen || undefined} size={14} aria-hidden="true" />
        </HrsButton>
        <Modal.Backdrop variant="blur">
          <Modal.Container size="lg" placement="center" scroll="inside">
            <Modal.Dialog className="hrs-modal-dialog !w-[min(72rem,calc(100vw_-_2rem))] !max-w-none">
              {initialSelection && (
                <UserChoiseDialog
                  initialSelection={initialSelection}
                  title={title}
                  selectionMode={selectionMode}
                  isDisabled={isDisabled}
                  onClose={() => setInitialSelection(null)}
                  onConfirm={draft => {
                    const selection = normalizeSelection(draft, selectionMode);
                    if (value === undefined) setInternalSelection(selection);
                    setInitialSelection(null);
                    onChange?.(selection);
                  }}
                />
              )}
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>
      {message && <p className={errorMessage ? 'form-field-error-message' : 'form-field-description'} id={messageId}>{message}</p>}
    </div>
  );
}
