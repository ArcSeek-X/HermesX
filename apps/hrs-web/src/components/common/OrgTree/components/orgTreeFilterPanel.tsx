/**
 * 组织树筛选面板：性质、类型、启用状态三个条件 + 「包含下级」开关。
 *
 * 条件分两类，不能混为一谈：
 * - 性质 / 类型 / 状态在面板里只是草稿，点「查询」后才下推到服务端裁剪左侧树；
 * - 「包含下级」只决定右侧用户列表是否连带所选组织的后代，不参与树请求，切换即生效。
 *
 * 性质与类型通过字典选择器展示选项、空态和请求失败提示。
 *
 * @author Lensgcx (GaoCangxiong)
 */

import { useState } from 'react';
import { Popover } from '@heroui/react';
import { ListFilter } from 'lucide-react';
import { HrsButton } from '@components/basic/HrsButton';
import { HrsCheckbox } from '@components/basic/HrsCheckbox';
import { HrsRadio } from '@components/basic/HrsRadio';
import { HrsDictSelect } from '@components/common/HrsDictSelect';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import {
  EMPTY_ORG_TREE_FILTER_DRAFT,
  ORG_NATURE_DICT_CODE,
  ORG_TYPE_DICT_CODE,
  type OrgTreeFilterDraftDef,
} from '../config/orgTreeFilterConfig';

/** 启用状态的「全部」选项，写入草稿时转成空字符串。 */
const ALL_OPTION_VALUE = '__all__';

interface OrgTreeFilterFieldsProps {
  /** 面板草稿，字段变更只改草稿。 */
  orgFilterDraftData: OrgTreeFilterDraftDef;
  /** 草稿变更回调。 */
  onChangeDraftFn: (orgFilterDraftData: OrgTreeFilterDraftDef) => void;
  /** 外部禁用态。 */
  isDisabledState: boolean;
}

/** 需要读字典的字段；单独拆出，使字典请求只在弹层展开后发生。 */
function OrgTreeFilterFields({
  orgFilterDraftData,
  onChangeDraftFn,
  isDisabledState,
}: OrgTreeFilterFieldsProps) {
  const { t } = useUiLanguage();

  return (
    <>
      <div>
        <HrsDictSelect
          dictCode={ORG_NATURE_DICT_CODE}
          size="sm"
          label={t('orgManagement.column.nature')}
          placeholder={t('userManagement.allNatures')}
          popoverClassName="z-[120]"
          value={orgFilterDraftData.nature || null}
          isDisabled={isDisabledState}
          onChange={orgNatureCodeData => onChangeDraftFn({
            ...orgFilterDraftData,
            nature: typeof orgNatureCodeData === 'string' ? orgNatureCodeData : '',
          })}
        />
        {orgFilterDraftData.nature && (
          <HrsButton
            className="mt-1"
            size="xs"
            variant="ghost"
            isDisabled={isDisabledState}
            onClick={() => onChangeDraftFn({ ...orgFilterDraftData, nature: '' })}
          >
            {t('userManagement.allNatures')}
          </HrsButton>
        )}
      </div>
      <HrsDictSelect
        dictCode={ORG_TYPE_DICT_CODE}
        size="sm"
        selectionMode="multiple"
        label={t('orgManagement.column.type')}
        placeholder={t('userManagement.allTypes')}
        popoverClassName="z-[120]"
        value={orgFilterDraftData.typeCodes}
        isDisabled={isDisabledState}
        onChange={orgTypeCodesData => onChangeDraftFn({
          ...orgFilterDraftData,
          typeCodes: Array.isArray(orgTypeCodesData) ? orgTypeCodesData.map(String) : [],
        })}
      />
      <HrsRadio
        size="sm"
        orientation="horizontal"
        label={t('orgManagement.column.status')}
        options={[
          { value: ALL_OPTION_VALUE, label: t('userManagement.allOrganizationStatuses') },
          { value: '1', label: t('userManagement.enabled') },
          { value: '0', label: t('userManagement.disabled') },
        ]}
        value={orgFilterDraftData.status === '' ? ALL_OPTION_VALUE : String(orgFilterDraftData.status)}
        isDisabled={isDisabledState}
        onChange={orgStatusCodeData => onChangeDraftFn({
          ...orgFilterDraftData,
          status: orgStatusCodeData === ALL_OPTION_VALUE ? '' : (Number(orgStatusCodeData) as 0 | 1),
        })}
      />
    </>
  );
}

interface OrgTreeFilterPanelProps {
  /** 弹层展开态，由调用方持有。 */
  isOpenState: boolean;
  /** 展开态变化回调。 */
  onOpenChangeFn: (isOpenState: boolean) => void;
  /** 当前已生效的树筛选草稿，用于回显。 */
  orgFilterDraftData: OrgTreeFilterDraftDef;
  /** 提交筛选条件；空条件表示查询整棵树。 */
  onApplyFiltersFn: (orgFilterDraftData: OrgTreeFilterDraftDef) => void;
  /** 「包含下级」当前值，只影响右侧用户列表。 */
  isIncludeDescendantsState: boolean;
  /** 「包含下级」切换回调。 */
  onChangeIncludeDescendantsFn: (isIncludeDescendantsState: boolean) => void;
  /** 外部禁用态，例如组织树加载中或写操作进行中。 */
  isDisabledState: boolean;
}

/** 组织树筛选入口：一个图标按钮 + 弹层，条件在弹层内草稿化后统一提交。 */
export function OrgTreeFilterPanel({
  isOpenState,
  onOpenChangeFn,
  orgFilterDraftData,
  onApplyFiltersFn,
  isIncludeDescendantsState,
  onChangeIncludeDescendantsFn,
  isDisabledState,
}: OrgTreeFilterPanelProps) {
  const { t } = useUiLanguage();
  /** 弹层内草稿：字段变更只改草稿，点「查询」才提交。 */
  const [orgFilterDraftState, setOrgFilterDraftFn] = useState<OrgTreeFilterDraftDef>(orgFilterDraftData);

  /**
   * 展开时以已生效条件重新起稿，避免上次未提交的改动残留到下次。
   * @param isOpenStateNext - 新的展开态
   */
  function changeOpenStateFn(isOpenStateNext: boolean) {
    if (isOpenStateNext) setOrgFilterDraftFn(orgFilterDraftData);
    onOpenChangeFn(isOpenStateNext);
  }

  /** 提交草稿并收起弹层；条件本身由父组件负责下推。 */
  function applyFiltersFn() {
    onApplyFiltersFn(orgFilterDraftState);
    onOpenChangeFn(false);
  }

  /** 清空草稿并立即按空条件重查，避免要用户再点一次「查询」。 */
  function clearFiltersFn() {
    setOrgFilterDraftFn(EMPTY_ORG_TREE_FILTER_DRAFT);
    onApplyFiltersFn(EMPTY_ORG_TREE_FILTER_DRAFT);
  }

  return (
    <Popover isOpen={isOpenState} onOpenChange={changeOpenStateFn}>
      <HrsButton
        size="sm"
        variant="secondary"
        className="w-8 shrink-0 px-0"
        isDisabled={isDisabledState}
        aria-label={t('userManagement.filterOptions')}
      >
        <ListFilter size={14} aria-hidden="true" />
      </HrsButton>
      <Popover.Content placement="bottom end" offset={4} className="z-[110] w-64 rounded-md border border-subtle bg-elevated shadow-lg">
        <Popover.Dialog className="space-y-3 p-3">
          {/* 字典请求随弹层展开触发，未展开时不为两个字典分类发起请求。 */}
          {isOpenState && (
            <OrgTreeFilterFields
              orgFilterDraftData={orgFilterDraftState}
              onChangeDraftFn={setOrgFilterDraftFn}
              isDisabledState={isDisabledState}
            />
          )}

          {/* 「包含下级」只作用于右侧用户列表，不进树请求，因此切换即生效。 */}
          <div className="border-t border-subtle pt-3">
            <HrsCheckbox
              isSelected={isIncludeDescendantsState}
              isDisabled={isDisabledState}
              label={t('userManagement.includeDescendants')}
              onChange={isIncludeDescendantsStateNext =>
                onChangeIncludeDescendantsFn(isIncludeDescendantsStateNext as boolean)}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-subtle pt-3">
            <HrsButton size="xs" variant="outline" isDisabled={isDisabledState} onClick={clearFiltersFn}>
              {t('userManagement.reset')}
            </HrsButton>
            <HrsButton size="xs" isDisabled={isDisabledState} onClick={applyFiltersFn}>
              {t('userManagement.query')}
            </HrsButton>
          </div>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
