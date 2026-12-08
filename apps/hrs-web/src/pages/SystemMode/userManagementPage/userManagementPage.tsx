/**
 * 用户管理页：标题、组织树、筛选工具栏、用户表格与新增/详情/编辑/删除弹窗。
 * 只负责页面布局与错误提示；数据请求、选中组织、筛选与弹窗状态由 useUserManagement 管理。
 */

import { useCallback, useEffect, useMemo } from 'react';
import { Plus } from 'lucide-react';
import { AnimCard } from '@components';
import { SearchConditions } from '@components/common/SearchConditions';
import { AppPage } from '@components/layout/AppPage';
import { PageHeader } from '@components/layout/PageLayout/PageHeader';
import { HrsButton } from '@components/basic/HrsButton';
import { dismissToast, showToast } from '@components/basic/Toast';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { useUserManagement } from '@/hooks/useUserManagement';
import type { UserFilterDef, UserRowDef } from '@/types/systemUser';
import { UserOrganizationTree } from './components/UserOrganizationTree';
import { UserTable } from './components/UserTable';
import { UserProfileDialog } from './components/UserProfileDialog';
import { UserDeleteDialog } from './components/UserDeleteDialog';
import { UserStatusDialog } from './components/UserStatusDialog';
import { createUserSearchConditionsFn } from './config/userSearchConditionsData';
import { userErrorMessage } from './config/userMsgMapper';

const ERROR_TOAST_DURATION = 5000;

export default function UserManagementPage() {
  const { t } = useUiLanguage();
  const userSearchConditionsData = useMemo(() => createUserSearchConditionsFn(t), [t]);

  const {
    userTableData,
    userOrganizationTreeData,
    userFilterResetVersionCode,
    isUserFetchingState,
    userQueryErrorData,
    userActionErrorData,
    userActionFeedbackCode,
    userEditorDialogData,
    userDeleteDialogData,
    userStatusDialogData,
    userPreparingEditorIdState,
    isUserSavingState,
    isUserDeletingState,
    isUserChangingStatusState,
    queryUserTableFn,
    changeUserOrganizationSelectionFn,
    changeUserOrganizationTreeFn,
    retryUserQueryFn,
    changeUserTablePageFn,
    openUserEditorDialogFn,
    closeUserEditorDialogFn,
    submitUserFormFn,
    openUserDeletionFn,
    closeUserDeletionFn,
    confirmUserDeletionFn,
    openUserStatusDialogFn,
    closeUserStatusDialogFn,
    confirmUserStatusChangeFn,
  } = useUserManagement();

  // 查询失败提示常驻至重试触发；切换错误时销毁上一个 toast，避免重复。
  useEffect(() => {
    if (userQueryErrorData == null) return;
    const userQueryErrorToastId = showToast.danger({
      title: t('layout.nav.userManagement.title'),
      description: userErrorMessage(userQueryErrorData, t),
      action: (
        <HrsButton size="xs" variant="outline" onClick={retryUserQueryFn}>
          {t('userManagement.retry')}
        </HrsButton>
      ),
      duration: ERROR_TOAST_DURATION,
    });
    return () => dismissToast(userQueryErrorToastId);
  }, [userQueryErrorData, retryUserQueryFn, t]);

  // 增删改操作失败时提示；弹窗打开时由弹窗自身展示错误，不重复弹 toast。
  useEffect(() => {
    if (userActionErrorData == null || userEditorDialogData || userDeleteDialogData) return;
    const userActionErrorToastId = showToast.danger({
      title: t('layout.nav.userManagement.title'),
      description: userErrorMessage(userActionErrorData, t),
      duration: ERROR_TOAST_DURATION,
    });
    return () => dismissToast(userActionErrorToastId);
  }, [userActionErrorData, userEditorDialogData, userDeleteDialogData, t]);

  /** 写操作进行中才禁用全部写入口；详情加载只冻结被点中的那一行，避免整表冻结。 */
  const isUserActionInProgressState = isUserSavingState || isUserDeletingState || isUserChangingStatusState;

  /** 行内操作回调保持稳定，避免表格列定义因页面重渲染而失效。 */
  const openUserDetailFn = useCallback((user: UserRowDef) => {
    void openUserEditorDialogFn(user, true);
  }, [openUserEditorDialogFn]);
  const openUserEditFn = useCallback((user: UserRowDef) => {
    void openUserEditorDialogFn(user);
  }, [openUserEditorDialogFn]);

  return (
    /* 页面顶层容器：撑满可用高度，左右分栏（窄屏上下布局） */
    <AppPage fill className="flex flex-col gap-4">
      {/* 页头：模块标题/描述，右侧为新增用户入口（增删改进行中禁用） */}
      <PageHeader
        title={t('layout.nav.userManagement.title')}
        description={t('layout.nav.userManagement.description')}
        rightSlot={
          <HrsButton
            size="sm"
            isDisabled={isUserActionInProgressState}
            onClick={() => void openUserEditorDialogFn()}
          >
            <Plus size={16} />
            {t('userManagement.add')}
          </HrsButton>
        }
      />

      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(220px,280px)_minmax(0,1fr)]">
        {/* 左侧组织树：默认「全部组织」，可选择直属用户或包含下级 */}
        <AnimCard className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl bg-elevated px-3 py-3">
          <UserOrganizationTree
            isUserDisabledState={isUserActionInProgressState}
            onUserOrganizationChangeFn={changeUserOrganizationSelectionFn}
            onUserOrganizationTreeChangeFn={changeUserOrganizationTreeFn}
          />
        </AnimCard>

        <div className="flex min-h-0 min-w-0 flex-col gap-4">
          {/* 筛选区：查询和重置统一提交筛选条件；新增或编辑成功后通过 key 重新挂载清空草稿。 */}
          <AnimCard className="min-w-0 shrink-0 !min-h-0 px-3 py-2">
            <SearchConditions
              key={userFilterResetVersionCode}
              conditionsData={userSearchConditionsData}
              isDisabledState={isUserFetchingState || isUserSavingState}
              onQueryFn={userFiltersData => queryUserTableFn(userFiltersData as UserFilterDef[])}
            />
          </AnimCard>

          {/* 操作反馈：增删改成功后的结果提示（失败走 toast / 弹窗，见上方两个 effect） */}
          {userActionFeedbackCode && (
            <p role="status" className="text-sm text-muted-text">
              {t(`userManagement.feedback.${userActionFeedbackCode}`)}
            </p>
          )}

          {/* 用户表格：展示当前页平铺用户记录，支持翻页与行内操作 */}
          <UserTable
            userTableData={userTableData}
            onPageChange={changeUserTablePageFn}
            onViewUser={openUserDetailFn}
            onEditUser={openUserEditFn}
            onToggleUserStatus={openUserStatusDialogFn}
            onDeleteUser={openUserDeletionFn}
            isUserFetchingState={isUserFetchingState}
            areUserActionsDisabledState={isUserActionInProgressState}
            preparingUserId={userPreparingEditorIdState}
          />
        </div>
      </div>

      {/* 资料弹窗：存在编辑上下文时挂载，key 按用户 ID 区分以重置表单草稿 */}
      {userEditorDialogData && (
        <UserProfileDialog
          key={userEditorDialogData.userId ?? 'new-user'}
          userEditorDialogData={{ ...userEditorDialogData, organizationCandidates: userOrganizationTreeData }}
          isUserSavingState={isUserSavingState}
          userActionErrorData={userActionErrorData}
          onSaveUser={(userFieldsData, userPasswordText) => void submitUserFormFn(userFieldsData, userPasswordText)}
          onCloseUserEditorDialog={closeUserEditorDialogFn}
        />
      )}

      {/* 删除确认弹窗：存在待删用户时挂载，确认后调用删除接口 */}
      {userDeleteDialogData && (
        <UserDeleteDialog
          userDeleteDialogData={userDeleteDialogData}
          isUserDeletingState={isUserDeletingState}
          userActionErrorData={userActionErrorData}
          onConfirmUserDeletion={() => void confirmUserDeletionFn()}
          onCloseUserDeletion={closeUserDeletionFn}
        />
      )}

      {/* 启停确认弹窗：只切换账号状态，不复用资料编辑表单 */}
      {userStatusDialogData && (
        <UserStatusDialog
          userStatusDialogData={userStatusDialogData}
          isUserChangingStatusState={isUserChangingStatusState}
          userActionErrorData={userActionErrorData}
          onConfirmUserStatusChange={() => void confirmUserStatusChangeFn()}
          onCloseUserStatusDialog={closeUserStatusDialogFn}
        />
      )}
    </AppPage>
  );
}
