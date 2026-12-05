/**
 * @file dictMsgMapper.ts
 * @description 将稳定业务码映射到页面三语提示，不把内部SQL异常或原始英文网络错误直接展示。
 * @author Lensgcx (GaoCangxiong)
 */
import { DictionaryApiError } from "@/api/system/dictionary";
import type { UiTextKey } from "@/i18n/uiText";
/** 只维护本页面实际处理的错误，其余错误使用安全通用提示。 */
const DICT_ERROR_KEYS: Record<string, UiTextKey> = {
  DICT_CATEGORY_EXISTS: "dictManagement.error.duplicate",
  DICT_TYPE_EXISTS: "dictManagement.error.duplicate",
  DICT_VALUE_EXISTS: "dictManagement.error.duplicate",
  DICT_CATEGORY_IN_USE: "dictManagement.error.linked",
  DICT_TYPE_HAS_DATA: "dictManagement.error.linked",
  DICT_DATA_IN_USE: "dictManagement.error.linked",
  DICT_CATEGORY_NOT_FOUND: "dictManagement.error.missing",
  DICT_TYPE_NOT_FOUND: "dictManagement.error.missing",
  DICT_DATA_NOT_FOUND: "dictManagement.error.missing",
  DICT_IDENTITY_IMMUTABLE: "dictManagement.error.immutable",
  INVALID_REQUEST: "dictManagement.error.validation",
  INVALID_PARENT: "dictManagement.error.validation",
  TREE_TOO_DEEP: "dictManagement.error.validation",
  UNAUTHENTICATED: "dictManagement.error.authentication",
  FORBIDDEN: "dictManagement.error.authentication",
  CSRF_INVALID: "dictManagement.error.requestCheck",
  SERVICE_UNAVAILABLE: "dictManagement.error.unavailable",
  DATABASE_UNAVAILABLE: "dictManagement.error.unavailable",
  INVALID_RESPONSE: "dictManagement.error.invalidResponse",
};
/** 获取用户可读错误文案；异常对象仍保留在Hook中，避免丢失业务码。 */
export function dictionaryErrorMessageFn(
  dictErrorData: unknown,
  translateDictMsgFn: (dictKeyCode: UiTextKey) => string,
): string {
  const dictKeyCode =
    dictErrorData instanceof DictionaryApiError
      ? DICT_ERROR_KEYS[dictErrorData.resultCode]
      : undefined;
  return translateDictMsgFn(dictKeyCode ?? "dictManagement.error");
}
