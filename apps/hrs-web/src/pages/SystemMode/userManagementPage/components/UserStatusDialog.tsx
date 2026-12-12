/**
 * 账号启停确认弹窗：展示目标账号与即将切换到的状态，确认后调用启停接口。
 * 与删除确认框分离，避免把单字段状态变更伪装成资料编辑。
 */

import { ArrowRight } from 'lucide-react';
import { Modal } from '@components/basic/Modal';
import { HrsButton } from '@components/basic/HrsButton';
import { Chip } from '@components/basic/Chip';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import type { UserRowDef } from '@/types/systemUser';
import { userErrorMessage } from '../config/userMsgMapper';

interface UserStatusDialogProps {
  /** 输入：待启停用户行 */
  userStatusDialogData: UserRowDef;
  /** 输入：启停进行中，禁用按钮并显示加载态 */
  isUserChangingStatusState: boolean;
  /** 输入：服务端返回的操作错误，在弹窗内联展示 */
  userActionErrorData: unknown;
  /** 输出：确认启停 */
  onConfirmUserStatusChange: () => void;
  /** 输出：关闭弹窗 */
  onCloseUserStatusDialog: () => void;
}

export function UserStatusDialog(props: UserStatusDialogProps) {
  const { t } = useUiLanguage();
  /** 目标状态：当前启用则停用，当前停用则启用。 */
  const isUserDisablingState = props.userStatusDialogData.userStatus === 1;

  return (
    <Modal isOpen onClose={props.onCloseUserStatusDialog} isDismissable={!props.isUserChangingStatusState}>
      <Modal.Header>
        <Modal.Heading>
          {t(isUserDisablingState ? 'userManagement.disable' : 'userManagement.enable')}
        </Modal.Heading>
      </Modal.Header>
      <Modal.Body>
        <p>
          {t(isUserDisablingState ? 'userManagement.disableConfirm' : 'userManagement.enableConfirm', {
            userAccount: props.userStatusDialogData.userAccount,
          })}
        </p>
        {/* 当前状态与目标状态同处一行：文字、两个 Chip 与箭头都按垂直居中排布，Chip 不参与压缩。 */}
        <div className="mt-3 flex flex-nowrap items-center gap-2 text-xs text-muted-text">
          <span className="shrink-0 leading-none">{t('userManagement.column.userStatus')}</span>
          <Chip className="shrink-0" size="xs" color={isUserDisablingState ? 'success' : 'danger'} variant="soft">
            {t(isUserDisablingState ? 'userManagement.enabled' : 'userManagement.disabled')}
          </Chip>
          <ArrowRight aria-hidden="true" className="size-3 shrink-0" />
          <Chip className="shrink-0" size="xs" color={isUserDisablingState ? 'danger' : 'success'} variant="soft">
            {t(isUserDisablingState ? 'userManagement.disabled' : 'userManagement.enabled')}
          </Chip>
        </div>
        <p className="mt-2 text-xs text-muted-text">{t('userManagement.statusHint')}</p>
        {props.userActionErrorData != null && (
          <p role="alert" className="mt-2 text-sm text-danger">
            {userErrorMessage(props.userActionErrorData, t)}
          </p>
        )}
      </Modal.Body>
      <Modal.Footer>
        <HrsButton
          variant={isUserDisablingState ? 'danger' : 'primary'}
          isLoading={props.isUserChangingStatusState}
          onClick={props.onConfirmUserStatusChange}
        >
          {t('common.confirm')}
        </HrsButton>
        <HrsButton variant="outline" isDisabled={props.isUserChangingStatusState} onClick={props.onCloseUserStatusDialog}>
          {t('common.cancel')}
        </HrsButton>
      </Modal.Footer>
    </Modal>
  );
}
