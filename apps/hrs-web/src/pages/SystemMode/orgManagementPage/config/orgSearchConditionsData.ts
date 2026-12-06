import type { SearchConditionDef } from '@components/common/SearchConditions';
import type { UiTextKey } from '@/i18n/uiText-zh';

export function createOrgSearchConditionsFn(t: (translationKey: UiTextKey) => string): SearchConditionDef[] {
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
      placeholder: t('orgManagement.dictionaryPending'),
      formType: 'select',
      disabled: true,
      option: [],
    },
    {
      fieldName: 'type',
      fieldLabel: t('orgManagement.field.type'),
      placeholder: t('orgManagement.dictionaryPending'),
      formType: 'select',
      selectionMode: 'multiple',
      disabled: true,
      option: [],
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
