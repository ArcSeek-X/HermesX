/**
 * 用户删除确认弹窗：展示待删账号与姓名，确认后调用删除接口。
 * 失败原因在弹窗内联展示，避免用户关闭弹窗后失去上下文。
 */

import { Modal } from '@components/basic/Modal';
import { HrsButton } from '@components/basic/HrsButton';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import type { UserRowDef } from '@/types/systemUser';
import { userErrorMessage } from '../config/userMsgMapper';

interface UserDeleteDialogProps {
  /** 输入：待删除用户行 */
  userDeleteDialogData: UserRowDef;
  /** 输入：删除进行中，禁用按钮并显示加载态 */
  isUserDeletingState: boolean;
  /** 输入：服务端返回的操作错误，在弹窗内联展示 */
  userActionErrorData: unknown;
  /** 输出：确认删除 */
  onConfirmUserDeletion: () => void;
  /** 输出：关闭弹窗 */
  onCloseUserDeletion: () => void;
}

export function UserDeleteDialog(props: UserDeleteDialogProps) {
  const { t } = useUiLanguage();

  return (
    <Modal isOpen onClose={props.onCloseUserDeletion} isDismissable={!props.isUserDeletingState}>
      <Modal.Header><Modal.Heading>{t('userManagement.delete')}</Modal.Heading></Modal.Header>
      <Modal.Body>
        <p>{t('userManagement.deleteConfirm', { userAccount: props.userDeleteDialogData.userAccount })}</p>
        <p className="mt-2 text-xs text-muted-text">{t('userManagement.deleteHint')}</p>
        {props.userActionErrorData != null && (
          <p role="alert" className="mt-2 text-sm text-danger">
            {userErrorMessage(props.userActionErrorData, t)}
          </p>
        )}
      </Modal.Body>
      <Modal.Footer>
        <HrsButton isDisabled={props.isUserDeletingState} onClick={props.onCloseUserDeletion}>
          {t('common.cancel')}
        </HrsButton>
        <HrsButton variant="danger" isLoading={props.isUserDeletingState} onClick={props.onConfirmUserDeletion}>
          {t('userManagement.delete')}
        </HrsButton>
      </Modal.Footer>
    </Modal>
  );
}
