import type { SearchConditionDef } from '@components/common/SearchConditions';
import type { UiTextKey } from '@/i18n/uiText-zh';

/**
 * 用户管理页筛选字段：关键词、在职状态、账号状态、岗位、职位、性别。
 * 组织条件由 Hook 合并进 filterList，不在此重复声明。
 *
 * @param t - 多语言取值函数
 * @returns 供 SearchConditions 消费的字段定义
 */
export function createUserSearchConditionsFn(t: (translationKey: UiTextKey) => string): SearchConditionDef[] {
  return [
    {
      fieldName: 'keyword',
      fieldLabel: t('userManagement.column.keyword'),
      placeholder: t('userManagement.search.keyword'),
      formType: 'text',
      maxLength: 128,
    },
    {
      fieldName: 'userEmploymentState',
      fieldLabel: t('userManagement.column.userEmploymentState'),
      placeholder: t('userManagement.allEmploymentStates'),
      formType: 'select',
      option: [
        { value: '', label: t('userManagement.allEmploymentStates') },
        { value: 1, label: t('userManagement.employed') },
        { value: 0, label: t('userManagement.resigned') },
      ],
    },
    {
      fieldName: 'userStatus',
      fieldLabel: t('userManagement.column.userStatus'),
      placeholder: t('userManagement.allStatuses'),
      formType: 'select',
      option: [
        { value: '', label: t('userManagement.allStatuses') },
        { value: 1, label: t('userManagement.enabled') },
        { value: 0, label: t('userManagement.disabled') },
      ],
    },
    {
      fieldName: 'userPosition',
      fieldLabel: t('userManagement.column.userPosition'),
      placeholder: t('userManagement.search.userPosition'),
      formType: 'text',
      maxLength: 100,
    },
    {
      fieldName: 'userJob',
      fieldLabel: t('userManagement.column.userJob'),
      placeholder: t('userManagement.search.userJob'),
      formType: 'text',
      maxLength: 100,
    },
    {
      fieldName: 'userSex',
      fieldLabel: t('userManagement.column.userSex'),
      placeholder: t('userManagement.allSexes'),
      formType: 'select',
      option: [
        { value: '', label: t('userManagement.allSexes') },
        { value: 0, label: t('userManagement.male') },
        { value: 1, label: t('userManagement.female') },
      ],
    },
  ];
}
