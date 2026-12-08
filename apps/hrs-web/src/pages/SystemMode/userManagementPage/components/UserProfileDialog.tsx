/**
 * 用户资料弹窗：新增、编辑、详情共用一个表单。
 * - 详情：全部字段只读；
 * - 新增：显示初始密码，账号与密码必填；
 * - 编辑：账号只读，密码不进入请求。
 * 停用组织不可作为新归属，原有停用归属仍可显示和保留。
 */

import { useMemo, useState } from 'react';
import { Modal } from '@components/basic/Modal';
import { HrsInput } from '@components/basic/HrsInput';
import { HrsSelect } from '@components/basic/HrsSelect';
import { HrsButton } from '@components/basic/HrsButton';
import { HrsNumberField } from '@components/basic/NumberField';
import { HrsTextArea } from '@components/basic/HrsTextArea';
import { PasswordInput } from '@components/basic/PasswordInput';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import type { UiTextKey } from '@/i18n/uiText-zh';
import type { UserEditorDef, UserOrganizationNodeDef, UserWriteDef } from '@/types/systemUser';
import { userErrorMessage } from '../config/userMsgMapper';

const MAX_USER_AGE = 150;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 64;
/** 新增模式下密码校验失败时使用的提示键。 */
const PASSWORD_VALIDATION_KEY: UiTextKey = 'userManagement.error.password';

interface UserProfileDialogProps {
  /** 输入：弹窗上下文，userId 为 null 表示新增 */
  userEditorDialogData: UserEditorDef;
  /** 输入：保存中，禁用表单与取消按钮，提交按钮显示加载态 */
  isUserSavingState: boolean;
  /** 输入：服务端返回的操作错误，在表单顶部展示 */
  userActionErrorData: unknown;
  /** 输出：提交写入字段与初始密码，由页面 Hook 决定走新增还是编辑 */
  onSaveUser: (userFields: UserWriteDef, userPassword?: string) => void;
  /** 输出：关闭弹窗（保存成功或放弃修改） */
  onCloseUserEditorDialog: () => void;
}

/**
 * 判断组织是否可作为用户归属：启用节点始终可选，原有停用归属只对当前编辑用户可选。
 *
 * @param organizationData - 组织节点
 * @param userCurrentOrganizationId - 当前用户原有组织主键
 * @returns 可选时为 true
 */
function isUserOrganizationSelectableFn(
  organizationData: UserOrganizationNodeDef,
  userCurrentOrganizationId: number | null,
): boolean {
  return organizationData.status === 1 || organizationData.organizationId === userCurrentOrganizationId;
}

export function UserProfileDialog(props: UserProfileDialogProps) {
  const { t } = useUiLanguage();
  const { userId, initialFields, organizationCandidates, auditDetails, isReadOnlyState } = props.userEditorDialogData;
  const [userDraft, setUserDraft] = useState<UserWriteDef>(initialFields);
  const [userPasswordDraft, setUserPasswordDraft] = useState('');
  const [userValidationKey, setUserValidationKey] = useState<UiTextKey | null>(null);
  const [isDiscardConfirmationVisible, setIsDiscardConfirmationVisible] = useState(false);

  const isUserCreateState = userId === null;
  /** 详情视图与保存中都不允许编辑。 */
  const isUserFormDisabledState = isReadOnlyState || props.isUserSavingState;

  // 草稿与初始字段完全一致才允许直接关闭；新增时密码也算草稿的一部分。
  // 每次按键都会判断，缓存结果避免重复序列化两份草稿。
  const userHasChanges = useMemo(
    () => JSON.stringify(userDraft) !== JSON.stringify(initialFields) || userPasswordDraft.length > 0,
    [userDraft, initialFields, userPasswordDraft],
  );

  /**
   * 组织候选项：只保留可归属节点，值为组织主键字符串，标签为完整路径。
   * 当前归属即使已停用也保留，避免编辑时把用户的组织意外清空。
   */
  const userOrganizationOptionData = useMemo(() => {
    const userOptionData: { value: string; label: string }[] = [];

    /**
     * 递归收集可选组织，label 用 ' / ' 连接完整层级路径以区分同名节点。
     * @param organizationNodesData - 当前层节点
     * @param organizationParentNames - 从根到当前层父节点的名称路径
     */
    function collectUserOrganizationOptions(
      organizationNodesData: UserOrganizationNodeDef[],
      organizationParentNames: string[],
    ): void {
      for (const organizationNodeData of organizationNodesData) {
        const organizationPathNames = [...organizationParentNames, organizationNodeData.name];
        if (isUserOrganizationSelectableFn(organizationNodeData, initialFields.organizationId)) {
          userOptionData.push({
            value: String(organizationNodeData.organizationId),
            label: organizationPathNames.join(' / '),
          });
        }
        collectUserOrganizationOptions(organizationNodeData.children, organizationPathNames);
      }
    }

    collectUserOrganizationOptions(organizationCandidates, []);
    return userOptionData;
  }, [organizationCandidates, initialFields.organizationId]);

  /** 关闭前判断是否有未保存修改：保存中不允许关闭，有改动则弹确认框。 */
  function closeProfileDialog() {
    if (props.isUserSavingState) return;
    if (!isReadOnlyState && userHasChanges) setIsDiscardConfirmationVisible(true);
    else props.onCloseUserEditorDialog();
  }

  /**
   * 提交前校验必填与数值范围；通过后去掉首尾空格再交给页面保存。
   * 校验失败只更新表单内的提示，不清空用户已填内容。
   *
   * @param event - 表单提交事件，需阻止默认刷新
   */
  function submitUserProfile(event: React.FormEvent) {
    event.preventDefault();
    if (isReadOnlyState) return;
    const isValidAccount = !isUserCreateState
      || (userDraft.userAccount.trim().length > 0 && userDraft.userAccount.trim().length <= 64);
    const isValidName = userDraft.userName.trim().length > 0;
    const isValidPassword = !isUserCreateState
      || (userPasswordDraft.length >= MIN_PASSWORD_LENGTH && userPasswordDraft.length <= MAX_PASSWORD_LENGTH);
    if (!isValidAccount || !isValidName) {
      setUserValidationKey('userManagement.error.validation');
      return;
    }
    if (!isValidPassword) {
      setUserValidationKey(PASSWORD_VALIDATION_KEY);
      return;
    }
    setUserValidationKey(null);
    const normalizedFieldsData: UserWriteDef = {
      ...userDraft,
      userAccount: userDraft.userAccount.trim(),
      userName: userDraft.userName.trim(),
    };
    props.onSaveUser(normalizedFieldsData, isUserCreateState ? userPasswordDraft : undefined);
  }

  const userTextFields: {
    property: 'userNickname' | 'userPhone' | 'userEmail' | 'userAvatar' | 'userPosition' | 'userJob';
    labelKey: UiTextKey;
    maximumLength: number;
    inputType: 'text' | 'email';
  }[] = [
    { property: 'userNickname', labelKey: 'userManagement.field.userNickname', maximumLength: 64, inputType: 'text' },
    { property: 'userPhone', labelKey: 'userManagement.field.userPhone', maximumLength: 32, inputType: 'text' },
    { property: 'userEmail', labelKey: 'userManagement.field.userEmail', maximumLength: 128, inputType: 'email' },
    { property: 'userAvatar', labelKey: 'userManagement.field.userAvatar', maximumLength: 500, inputType: 'text' },
    { property: 'userPosition', labelKey: 'userManagement.field.userPosition', maximumLength: 100, inputType: 'text' },
    { property: 'userJob', labelKey: 'userManagement.field.userJob', maximumLength: 100, inputType: 'text' },
  ];

  return (
    <>
      <Modal
        isOpen
        onClose={closeProfileDialog}
        isDismissable={!props.isUserSavingState}
        hideCloseButton={props.isUserSavingState}
        size="lg"
      >
        <Modal.Header>
          <Modal.Heading>
            {t(isReadOnlyState
              ? 'userManagement.detail'
              : isUserCreateState ? 'userManagement.add' : 'userManagement.edit')}
          </Modal.Heading>
        </Modal.Header>

        <Modal.Body>
          <form id="user-profile-form" onSubmit={submitUserProfile} className="space-y-4">
            {props.userActionErrorData != null && (
              <p role="alert" className="text-sm text-danger">
                {userErrorMessage(props.userActionErrorData, t)}
              </p>
            )}
            {userValidationKey && (
              <p role="alert" className="text-sm text-danger">{t(userValidationKey)}</p>
            )}

            <fieldset disabled={isUserFormDisabledState} className="grid min-w-0 gap-4 sm:grid-cols-2">
              {/* 账号创建后不可改：新增可填，编辑与详情只读。 */}
              <label className="flex min-w-0 flex-col gap-2 text-xs font-medium text-muted-text">
                {t('userManagement.field.userAccount')}
                {isUserCreateState ? ' *' : ''}
                <HrsInput
                  className="w-full"
                  name="user-account"
                  value={userDraft.userAccount}
                  autoFocus={isUserCreateState}
                  maxLength={64}
                  required={isUserCreateState}
                  readOnly={!isUserCreateState}
                  onChange={userEventData => setUserDraft({ ...userDraft, userAccount: userEventData.target.value })}
                />
              </label>

              <label className="flex min-w-0 flex-col gap-2 text-xs font-medium text-muted-text">
                {t('userManagement.field.userName')} *
                <HrsInput
                  className="w-full"
                  name="user-name"
                  value={userDraft.userName}
                  maxLength={64}
                  required
                  onChange={userEventData => setUserDraft({ ...userDraft, userName: userEventData.target.value })}
                />
              </label>

              {/* 初始密码只在新增时出现，编辑与详情不展示密码字段。 */}
              {isUserCreateState && (
                <label className="flex min-w-0 flex-col gap-2 text-xs font-medium text-muted-text">
                  {t('userManagement.field.userPassword')} *
                  <PasswordInput
                    name="user-password"
                    value={userPasswordDraft}
                    minLength={MIN_PASSWORD_LENGTH}
                    maxLength={MAX_PASSWORD_LENGTH}
                    required
                    onChange={userPasswordEventData => setUserPasswordDraft(userPasswordEventData.target.value)}
                  />
                </label>
              )}

              {userTextFields.map(userFieldData => (
                <label
                  key={userFieldData.property}
                  className="flex min-w-0 flex-col gap-2 text-xs font-medium text-muted-text"
                >
                  {t(userFieldData.labelKey)}
                  <HrsInput
                    className="w-full"
                    name={`user-${userFieldData.property}`}
                    value={userDraft[userFieldData.property] ?? ''}
                    type={userFieldData.inputType}
                    maxLength={userFieldData.maximumLength}
                    onChange={userEventData => setUserDraft({
                      ...userDraft,
                      // 选填字段清空时归一为 null，与后端写入契约一致。
                      [userFieldData.property]: userEventData.target.value || null,
                    })}
                  />
                </label>
              ))}

              <HrsSelect
                className="w-full"
                label={t('userManagement.field.organization')}
                value={userDraft.organizationId === null ? '' : String(userDraft.organizationId)}
                options={userOrganizationOptionData}
                isDisabled={isUserFormDisabledState}
                placeholder={t('userManagement.unassignedOrganization')}
                onChange={userOrganizationOption => setUserDraft({
                  ...userDraft,
                  organizationId: userOrganizationOption ? Number(userOrganizationOption) : null,
                })}
              />

              {/* 性别与证件类型依赖数据字典，本期只呈现禁用态，不提供选项。 */}
              <HrsSelect
                className="w-full"
                label={t('userManagement.field.userSex')}
                value={userDraft.userSex === null ? '' : String(userDraft.userSex)}
                options={[]}
                isDisabled
                placeholder={t('userManagement.dictionaryPending')}
              />
              <label className="flex min-w-0 flex-col gap-2 text-xs font-medium text-muted-text">
                {t('userManagement.field.userCertificateType')}
                <HrsInput
                  className="w-full"
                  name="user-certificate-type"
                  value={auditDetails?.userCertificateType ?? ''}
                  disabled
                  placeholder={t('userManagement.dictionaryPending')}
                />
              </label>
              <label className="flex min-w-0 flex-col gap-2 text-xs font-medium text-muted-text">
                {t('userManagement.field.userCertificateNumber')}
                <HrsInput
                  className="w-full"
                  name="user-certificate-number"
                  value={auditDetails?.userCertificateNumber ?? ''}
                  disabled
                  placeholder={t('userManagement.dictionaryPending')}
                />
              </label>

              <HrsNumberField
                label={t('userManagement.field.userAge')}
                value={userDraft.userAge ?? Number.NaN}
                minValue={0}
                maxValue={MAX_USER_AGE}
                isDisabled={isUserFormDisabledState}
                onChange={userAgeValue => setUserDraft({
                  ...userDraft,
                  userAge: Number.isNaN(userAgeValue) ? null : userAgeValue,
                })}
              />

              <HrsSelect
                className="w-full"
                label={t('userManagement.field.userEmploymentState')}
                value={String(userDraft.userEmploymentState)}
                options={[
                  { value: '1', label: t('userManagement.employed') },
                  { value: '0', label: t('userManagement.resigned') },
                ]}
                isDisabled={isUserFormDisabledState}
                onChange={userEmploymentStateOption => setUserDraft({
                  ...userDraft,
                  userEmploymentState: Number(userEmploymentStateOption) === 1 ? 1 : 0,
                })}
              />

              {/* 账号状态与在职状态解耦：完全由管理员手动维护。 */}
              <HrsSelect
                className="w-full"
                label={t('userManagement.field.userStatus')}
                value={String(userDraft.userStatus)}
                options={[
                  { value: '1', label: t('userManagement.enabled') },
                  { value: '0', label: t('userManagement.disabled') },
                ]}
                isDisabled={isUserFormDisabledState}
                onChange={userStatusOption => setUserDraft({
                  ...userDraft,
                  userStatus: Number(userStatusOption) === 1 ? 1 : 0,
                })}
              />

              <label className="flex min-w-0 flex-col gap-2 text-xs font-medium text-muted-text sm:col-span-2">
                {t('userManagement.field.userRemark')}
                <HrsTextArea
                  className="w-full"
                  value={userDraft.userRemark ?? ''}
                  rows={3}
                  maxLength={500}
                  onChange={userEventData => setUserDraft({
                    ...userDraft,
                    userRemark: userEventData.target.value || null,
                  })}
                />
              </label>
            </fieldset>
          </form>
        </Modal.Body>

        <Modal.Footer>
          <HrsButton variant="outline" isDisabled={props.isUserSavingState} onClick={closeProfileDialog}>
            {t(isReadOnlyState ? 'userManagement.close' : 'common.cancel')}
          </HrsButton>
          {!isReadOnlyState && (
            <HrsButton type="submit" form="user-profile-form" isLoading={props.isUserSavingState}>
              {t('userManagement.save')}
            </HrsButton>
          )}
        </Modal.Footer>
      </Modal>

      {/* 未保存修改时二次确认，避免误关丢失草稿 */}
      <Modal
        isOpen={isDiscardConfirmationVisible}
        onClose={() => setIsDiscardConfirmationVisible(false)}
        size="sm"
      >
        <Modal.Header><Modal.Heading>{t('userManagement.discardTitle')}</Modal.Heading></Modal.Header>
        <Modal.Body>{t('userManagement.discardDescription')}</Modal.Body>
        <Modal.Footer>
          <HrsButton variant="outline" onClick={() => setIsDiscardConfirmationVisible(false)}>
            {t('common.cancel')}
          </HrsButton>
          <HrsButton variant="danger" onClick={props.onCloseUserEditorDialog}>
            {t('userManagement.discard')}
          </HrsButton>
        </Modal.Footer>
      </Modal>
    </>
  );
}
