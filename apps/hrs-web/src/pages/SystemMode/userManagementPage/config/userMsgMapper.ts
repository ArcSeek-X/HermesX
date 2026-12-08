/**
 * 用户管理错误码到文案的映射：把 API 抛出的业务码转换为可展示的提示。
 * 不在映射内的错误码与非 API 异常统一按连接失败处理。
 */

import { UserApiError } from '../../../../api/system/userManagement';
import type { UiTextKey } from '../../../../i18n/uiText-zh';

/** 服务端业务码 -> i18n key；多个码可映射到同一文案。 */
const userErrorKeys: Record<string, UiTextKey> = {
  USER_NOT_FOUND: 'userManagement.error.missing',
  USERNAME_EXISTS: 'userManagement.error.accountExists',
  ORGANIZATION_NOT_FOUND: 'userManagement.error.organizationMissing',
  ORGANIZATION_DISABLED: 'userManagement.error.organizationDisabled',
  DEPARTMENT_IN_USE: 'userManagement.error.organizationInUse',
  INVALID_REQUEST: 'userManagement.error.validation',
  UNAUTHENTICATED: 'userManagement.error.authentication',
  FORBIDDEN: 'userManagement.error.forbidden',
  CSRF_INVALID: 'userManagement.error.csrf',
  INVALID_RESPONSE: 'userManagement.error.contract',
};

/**
 * 把错误对象转换为可展示的用户管理提示文案。
 * 只有 UserApiError 且业务码在映射表内才取对应文案；其余（含网络异常）回退到连接失败提示。
 *
 * @param userError - 捕获到的异常对象
 * @param translate - 当前语言的文案翻译函数
 * @returns 可直接展示的提示文案
 */
export function userErrorMessage(userError: unknown, translate: (translationKey: UiTextKey) => string): string {
  const translationKey = userError instanceof UserApiError
    ? userErrorKeys[userError.resultCode]
    : undefined;
  return translate(translationKey ?? 'userManagement.error.connection');
}
