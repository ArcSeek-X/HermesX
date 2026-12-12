/**
 * 筛选项渲染：复用项目基础控件，将选择控件返回的标识还原为原始业务值。
 * @author Lensgcx (GaoCangxiong)
 */
import { memo, useCallback, useId } from 'react';
import { parseDate } from '@internationalized/date';
import { Label, TextField } from '@heroui/react';
import { HrsNumberField } from '@components/basic/NumberField';
import { CountryMarketSelect } from '../CountryMarketSelect';
// 叶子引入：组件桶只聚合 basic+common，这里按相对路径引用同一目录下的兄弟组件。
import { OrgTreeSelect } from '../TreeSelect/OrgTreeSelect';
import { HrsDictSelect } from '../HrsDictSelect';
import { StockSearch } from '@components/common/StockSearch';
import { HrsInput } from '@components/basic/HrsInput';
import { HrsTextArea } from '@components/basic/HrsTextArea';
import { HrsSelect } from '@components/basic/HrsSelect';
import { HrsCheckbox } from '@components/basic/HrsCheckbox';
import { HrsRadio } from '@components/basic/HrsRadio';
import { HrsSwitch } from '@components/basic/HrsSwitch';
import { HrsDatePicker } from '@components/basic/HrsDatePicker';
import { HrsDateRangePicker } from '@components/basic/HrsDateRangePicker';
import { querySearchOptionValueFn, querySearchSelectionFn } from './utils/searchConditionUtils';
import type { SearchConditionDef, SearchValueDef, SearchDateRangeValueDef, SearchConditionsProps } from './types';

const CHOICE_ROW_HEIGHT_CLASSES = { xs: 'min-h-7', sm: 'min-h-8', md: 'min-h-9', lg: 'min-h-10' };

/** 内部渲染参数；不持有草稿、不请求接口。 */
interface SearchConditionControlProps {
  /** 必填，字段与控件配置；formType决定分支，option区分布尔框与复选组。 */
  conditionData: SearchConditionDef;
  size: NonNullable<SearchConditionsProps['size']>;
  /** 可选的受控业务值；undefined表示尚未操作，false和0均为有效值。 */
  valueData?: SearchValueDef;
  /** 必填，外部禁用态，与conditionData.disabled合并后传给实际控件。 */
  isDisabledState: boolean;
  /** 必填，回传标量或数组；空文本/数组表示清空，不输出fieldLabel等配置。 */
  onChangeFn: (fieldName: string, searchValueData: SearchValueDef) => void;
  /** 折叠后是否隐藏该列表项，默认false；隐藏项保留实例但不可交互。 */
  isSearchHiddenState?: boolean;
}

/** 内部控件只接收上层生成的标签ID，所有原生控件通过aria-labelledby关联标题。 */
interface SearchConditionInputProps extends Omit<SearchConditionControlProps, 'onChangeFn'> {
  onChangeFn: (searchValueData: SearchValueDef) => void;
  /** 配置fieldLabel时指向可见标题；不配置时不传。 */
  labelIdCode?: string;
}

/**
 * 列表项根节点 + 标题/控件的布局单元：承接列表项宽度、折叠隐藏与布局测量标记。
 * 外层div承载布局与折叠语义（HeroUI TextField 会把aria属性转发到内部input，故必须独立包裹）。
 * @returns 单个筛选项容器；没有fieldLabel时不生成标题或保留标题空位。
 */
export const SearchConditionControl = memo(function SearchConditionControl({ conditionData, size, valueData, isDisabledState, onChangeFn, isSearchHiddenState = false }: SearchConditionControlProps) {
  const searchLabelIdCode = useId();
  const { fieldName, fieldLabel, formType, width } = conditionData;
  const changeFieldValueFn = useCallback((searchValueData: SearchValueDef) => {
    onChangeFn(fieldName, searchValueData);
  }, [fieldName, onChangeFn]);
  return (
    <div
      className="min-w-0 max-w-full shrink-0 [&>div]:!w-full [&_input]:min-w-0"
      style={{ width: width ?? (formType === 'checkbox' || formType === 'radio' || formType === 'switch' ? 'auto' : 200) }}
      data-search-field={fieldName}
      inert={isSearchHiddenState}
      aria-hidden={isSearchHiddenState || undefined}>
      <TextField className="flex min-w-0 flex-col gap-0 [&>div]:!w-full">
        {fieldLabel && <Label className="mb-1 text-xs leading-4 text-foreground-soft" id={searchLabelIdCode} data-search-field-label>{fieldLabel}</Label>}
        <SearchConditionInput
          valueData={valueData}
          conditionData={conditionData}
          size={size}
          isDisabledState={isDisabledState}
          isSearchHiddenState={isSearchHiddenState}
          labelIdCode={fieldLabel ? searchLabelIdCode : undefined}
          onChangeFn={changeFieldValueFn}
        />
      </TextField>
    </div>
  );
});

/** 渲染受控控件，不重复渲染fieldLabel；无可见标题时仅以fieldName提供可访问名称。 */
function SearchConditionInput({ conditionData, size, valueData, isDisabledState, onChangeFn, labelIdCode, isSearchHiddenState }: SearchConditionInputProps) {
  const { fieldName } = conditionData;
  const isControlDisabledState = isDisabledState || conditionData.disabled;
  // 未配置也显式传空字符串，避免触发下层控件默认占位文案。
  const placeholder = conditionData.placeholder ?? '';
  const conditionValue = typeof valueData === 'string' || typeof valueData === 'number' ? valueData : '';
  const searchSelectedValuesData = Array.isArray(valueData) ? valueData : [];
  const selectedKeysData = searchSelectedValuesData.map(String);

  // NumberField以NaN表示空输入；这里只映射为空文本，避免将NaN送入JSON。
  if (conditionData.formType === 'numberField') {
    return (
      <HrsNumberField
        name={fieldName}
        value={typeof valueData === 'number' ? valueData : Number.NaN}
        placeholder={placeholder}
        size={size}
        isDisabled={isControlDisabledState}
        minValue={conditionData.min}
        maxValue={conditionData.max}
        step={conditionData.step}
        hideControls={conditionData.hideControls}
        vertical={conditionData.vertical}
        formatOptions={conditionData.formatOptions}
        aria-label={labelIdCode ? undefined : fieldName}
        aria-labelledby={labelIdCode}
        onChange={searchValueData => onChangeFn(Number.isNaN(searchValueData) ? '' : searchValueData)} />
    );
  }

  // 日期控件以 yyyy-MM-dd 字符串（范围带 start/end）为业务值；空文本映射为 null 交给选择器清空。
  if (conditionData.formType === 'datetime' || conditionData.formType === 'datetimeRange') {
    const minDateValueData = conditionData.min ? parseDate(conditionData.min) : undefined;
    const maxDateValueData = conditionData.max ? parseDate(conditionData.max) : undefined;
    const dateAriaLabel = labelIdCode ? undefined : fieldName;
    if (conditionData.formType === 'datetime') {
      return (
        <HrsDatePicker
          value={typeof conditionValue === 'string' && conditionValue !== '' ? conditionValue : null}
          size={size}
          width="w-full"
          isDisabled={isControlDisabledState}
          minValue={minDateValueData}
          maxValue={maxDateValueData}
          aria-label={dateAriaLabel}
          aria-labelledby={labelIdCode}
          onChange={dateValueData => onChangeFn(dateValueData ?? '')} />
      );
    }
    const dateRangeValueData: SearchDateRangeValueDef | null = valueData && typeof valueData === 'object' && !Array.isArray(valueData) && 'start' in valueData
      ? valueData
      : null;
    return (
      <HrsDateRangePicker
        value={dateRangeValueData}
        size={size}
        width="w-full"
        isDisabled={isControlDisabledState}
        minValue={minDateValueData}
        maxValue={maxDateValueData}
        aria-label={dateAriaLabel}
        aria-labelledby={labelIdCode}
        onChange={dateRangeValueData => onChangeFn(dateRangeValueData ?? '')} />
    );
  }

  // 国家控件原生恒回传string[]；单选还原为标量，多选保持ID数组。
  if (conditionData.formType === 'countryMarketSelect') {
    const isMultipleState = conditionData.selectionMode === 'multiple';
    return (
      <CountryMarketSelect
        value={isMultipleState ? selectedKeysData : (conditionValue === '' ? [] : [String(conditionValue)])}
        options={conditionData.option}
        placeholder={placeholder}
        size={size}
        multiple={isMultipleState}
        groupBy={conditionData.groupBy}
        isDisabled={isControlDisabledState}
        aria-label={labelIdCode ? undefined : fieldName}
        aria-labelledby={labelIdCode}
        onChange={searchCodesData => onChangeFn(isMultipleState ? searchCodesData : searchCodesData[0] ?? '')} />
    );
  }

  if (conditionData.formType === 'stockSearch') {
    return (
      <StockSearch
        value={String(conditionValue)}
        placeholder={placeholder}
        size={size}
        isDisabled={isControlDisabledState || isSearchHiddenState}
        isClearable
        ariaLabel={labelIdCode ? undefined : fieldName}
        ariaLabelledBy={labelIdCode}
        onChange={onChangeFn} />
    );
  }

  // 不用数组长度判断模式：option=[]仍是多选组，不应退化为布尔框。
  if (conditionData.formType === 'checkbox') {
    const searchOptionsData = conditionData.option;
    if (searchOptionsData !== undefined) {
      return (
        <div className={`flex items-center ${CHOICE_ROW_HEIGHT_CLASSES[size]}`}>
          <fieldset
            className="min-w-0"
            disabled={isControlDisabledState}
            aria-label={labelIdCode ? undefined : fieldName}
            aria-labelledby={labelIdCode}>
            {searchOptionsData.length > 0 && (
              <HrsCheckbox
                name={fieldName}
                value={selectedKeysData}
                options={searchOptionsData.map(searchOptionData => ({ value: String(searchOptionData.value), label: searchOptionData.label, isDisabled: searchOptionData.isDisabled }))}
                size={size}
                isDisabled={isControlDisabledState}
                min={conditionData.min}
                max={conditionData.max}
                onChange={searchKeysData => {
                  if (Array.isArray(searchKeysData)) onChangeFn(querySearchSelectionFn(searchOptionsData, searchKeysData));
                }} />
            )}
          </fieldset>
        </div>
      );
    }
    return (
      <div className={`flex items-center ${CHOICE_ROW_HEIGHT_CLASSES[size]}`}>
        <HrsCheckbox
          name={fieldName}
          isSelected={valueData === true}
          size={size}
          isDisabled={isControlDisabledState}
          aria-label={labelIdCode ? undefined : fieldName}
          aria-labelledby={labelIdCode}
          onChange={searchValueData => {
            if (typeof searchValueData === 'boolean') onChangeFn(searchValueData);
          }} />
      </div>
    );
  }

  // 开关支持自定义绑定值：直接透传 activeValue/inactiveValue，HrsSwitch 回传的即业务值。
  if (conditionData.formType === 'switch') {
    const isSelectedState = valueData !== undefined
      ? Object.is(valueData, conditionData.activeValue ?? true)
      : conditionData.value !== undefined && Object.is(conditionData.value, conditionData.activeValue ?? true);
    return (
      <div className={`flex items-center ${CHOICE_ROW_HEIGHT_CLASSES[size]}`}>
        <HrsSwitch
          name={fieldName}
          value={isSelectedState ? (conditionData.activeValue ?? true) : (conditionData.inactiveValue ?? false)}
          size={size}
          label={conditionData.label}
          isDisabled={isControlDisabledState}
          activeValue={conditionData.activeValue}
          inactiveValue={conditionData.inactiveValue}
          aria-label={labelIdCode || conditionData.label ? undefined : fieldName}
          aria-labelledby={labelIdCode}
          onChange={searchValueData => onChangeFn(searchValueData)} />
      </div>
    );
  }

  // 字典控件自行查选项，键值即业务值；单选回传键值，多选回传键值数组。
  if (conditionData.formType === 'dictSelect') {
    const isMultipleDictState = conditionData.selectionMode === 'multiple';
    return (
      <HrsDictSelect
        dictCode={conditionData.dictCode}
        value={isMultipleDictState ? selectedKeysData : (conditionValue === '' ? null : conditionValue)}
        selectionMode={conditionData.selectionMode ?? 'single'}
        placeholder={placeholder}
        size={size}
        isDisabled={isControlDisabledState}
        aria-label={labelIdCode ? undefined : fieldName}
        aria-labelledby={labelIdCode}
        onChange={searchKeysData => onChangeFn(Array.isArray(searchKeysData)
          ? searchKeysData.map(String)
          : searchKeysData == null ? '' : String(searchKeysData))} />
    );
  }

  // 选择控件以字符串标识选项，转换方法保留数字0与字符串001的区别。
  if (conditionData.formType === 'radio') {
    return (
      <div className={`flex items-center ${CHOICE_ROW_HEIGHT_CLASSES[size]}`}>
        <HrsRadio
          name={fieldName}
          value={String(conditionValue)}
          options={conditionData.option.map(searchOptionData => ({
            value: String(searchOptionData.value),
            label: searchOptionData.label,
            isDisabled: searchOptionData.isDisabled,
          }))}
          size={size}
          orientation="horizontal"
          isDisabled={isControlDisabledState}
          aria-label={labelIdCode ? undefined : fieldName}
          aria-labelledby={labelIdCode}
          onChange={searchKeyCode => onChangeFn(querySearchOptionValueFn(conditionData.option, searchKeyCode))} />
      </div>
    );
  }

  if (conditionData.formType === 'select') {
    return (
      <HrsSelect
        value={conditionData.selectionMode === 'multiple' ? searchSelectedValuesData : (conditionValue === '' ? null : conditionValue)}
        options={conditionData.option.map(searchOptionData => ({ value: searchOptionData.value, label: searchOptionData.label, isDisabled: searchOptionData.isDisabled }))}
        placeholder={placeholder}
        size={size}
        selectionMode={conditionData.selectionMode ?? 'single'}
        isDisabled={isControlDisabledState}
        aria-label={labelIdCode ? undefined : fieldName}
        aria-labelledby={labelIdCode}
        onChange={searchKeysData => onChangeFn(Array.isArray(searchKeysData)
          ? querySearchSelectionFn(conditionData.option, searchKeysData)
          : querySearchOptionValueFn(conditionData.option, searchKeysData))} />
    );
  }

  if (conditionData.formType === 'organizationSelectTree') {
    const isMultipleState = conditionData.selectionMode === 'multiple';
    return (
      <OrgTreeSelect
        className="w-full"
        // 多选回传主键数组，单选只保留首个主键；与 select 的单多选输出契约保持一致。
        value={isMultipleState ? searchSelectedValuesData.map(Number) : (conditionValue === '' ? null : Number(conditionValue))}
        selectionMode={isMultipleState ? 'multiple' : 'single'}
        placeholder={placeholder}
        size={size}
        isDisabled={isControlDisabledState}
        ariaLabel={labelIdCode ? undefined : fieldName}
        ariaLabelledBy={labelIdCode}
        onChange={organizationIdsData => onChangeFn(isMultipleState ? organizationIdsData : organizationIdsData[0] ?? '')} />
    );
  }

  if (conditionData.formType === 'textarea') {
    return (
      <HrsTextArea
        className="w-full resize-none"
        name={fieldName}
        value={conditionValue}
        placeholder={placeholder}
        size={size}
        rows={1}
        disabled={isControlDisabledState}
        maxLength={conditionData.maxLength}
        aria-label={labelIdCode ? undefined : fieldName}
        aria-labelledby={labelIdCode}
        onChange={searchEventData => onChangeFn(searchEventData.target.value)} />
    );
  }

  return (
    <HrsInput
      className="w-full"
      name={fieldName}
      value={conditionValue}
      placeholder={placeholder}
      size={size}
      type="text"
      disabled={isControlDisabledState}
      maxLength={conditionData.maxLength}
      aria-label={labelIdCode ? undefined : fieldName}
      aria-labelledby={labelIdCode}
      onChange={searchEventData => onChangeFn(searchEventData.target.value)} />
  );
}
