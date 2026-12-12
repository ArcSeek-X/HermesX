import { DictionaryApiError } from '@/api/system/dictionary';
import type { UiTextKey } from '@/i18n/uiText';

const DICT_CATEGORY_ERROR_KEYS: Readonly<Record<string, UiTextKey | undefined>> = {
  DICT_CATEGORY_EXISTS: 'component.dictCategoryTree.feedback.error.duplicate',
  DICT_CATEGORY_IN_USE: 'component.dictCategoryTree.delete.error.categoryInUse',
  DICT_CATEGORY_HAS_CHILDREN: 'component.dictCategoryTree.delete.error.hasChildren',
  DICT_CATEGORY_NOT_FOUND: 'component.dictCategoryTree.feedback.error.missing',
  DICT_IDENTITY_IMMUTABLE: 'component.dictCategoryTree.feedback.error.immutable',
  INVALID_REQUEST: 'component.dictCategoryTree.feedback.error.validation',
  INVALID_PARENT: 'component.dictCategoryTree.feedback.error.validation',
  TREE_TOO_DEEP: 'component.dictCategoryTree.feedback.error.validation',
  UNAUTHENTICATED: 'component.dictCategoryTree.feedback.error.authentication',
  FORBIDDEN: 'component.dictCategoryTree.feedback.error.authentication',
  CSRF_INVALID: 'component.dictCategoryTree.feedback.error.requestCheck',
  SERVICE_UNAVAILABLE: 'component.dictCategoryTree.feedback.error.unavailable',
  DATABASE_UNAVAILABLE: 'component.dictCategoryTree.feedback.error.unavailable',
  INVALID_RESPONSE: 'component.dictCategoryTree.feedback.error.invalidResponse',
};

export function dictCategoryErrorMessageFn(
  dictErrorData: unknown,
  translateFn: (key: UiTextKey) => string,
): string {
  const dictErrorKey = dictErrorData instanceof DictionaryApiError
    ? DICT_CATEGORY_ERROR_KEYS[dictErrorData.resultCode]
    : undefined;
  return translateFn(dictErrorKey ?? 'component.dictCategoryTree.feedback.error');
}
