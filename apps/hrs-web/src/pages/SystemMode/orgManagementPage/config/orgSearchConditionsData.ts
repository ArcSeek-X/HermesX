import type { SearchConditionDef } from '@components/common/SearchConditions';
import type { UiTextKey } from '@/i18n/uiText-zh';
import type { DictOptionDef } from '@/types/systemDictionary';

export function createOrgSearchConditionsFn(
  t: (translationKey: UiTextKey) => string,
  natureOptions: readonly DictOptionDef[],
  typeOptions: readonly DictOptionDef[],
): SearchConditionDef[] {
  return [
    {
      fieldName: 'name',
      fieldLabel: t('orgManagement.field.name'),
      placeholder: t('orgManagement.search.name'),
      formType: 'text',
      maxLength: 100,
    },
    {
      fieldName: 'nature',
      fieldLabel: t('orgManagement.field.nature'),
      placeholder: t(natureOptions.length ? 'orgManagement.field.nature' : 'orgManagement.dictionaryPending'),
      formType: 'select',
      disabled: natureOptions.length === 0,
      option: [
        { value: '', label: t('userManagement.allNatures') },
        ...natureOptions.map(({ dictValue, dictLabel }) => ({ value: dictValue, label: dictLabel })),
      ],
    },
    {
      fieldName: 'type',
      fieldLabel: t('orgManagement.field.type'),
      placeholder: t(typeOptions.length ? 'orgManagement.field.type' : 'orgManagement.dictionaryPending'),
      formType: 'select',
      selectionMode: 'multiple',
      disabled: typeOptions.length === 0,
      option: typeOptions.map(({ dictValue, dictLabel }) => ({ value: dictValue, label: dictLabel })),
    },
    {
      fieldName: 'status',
      fieldLabel: t('orgManagement.field.status'),
      placeholder: t('orgManagement.allStatuses'),
      formType: 'select',
      option: [
        { value: '', label: t('orgManagement.allStatuses') },
        { value: 1, label: t('orgManagement.enabled') },
        { value: 0, label: t('orgManagement.disabled') },
      ],
    },
  ];
}
