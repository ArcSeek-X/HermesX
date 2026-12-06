/**
 * 筛选项渲染：复用项目基础控件，将选择控件返回的标识还原为原始业务值。
 * @author Lensgcx (GaoCangxiong)
 */
import { memo, useCallback, useId } from 'react';
import { parseDate } from '@internationalized/date';
import { Label, TextField } from '@heroui/react';
import { HrsNumberField } from '@components/basic/NumberField';
import { CountryMarketSelect } from '../CountryMarketSelect';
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
      data-search-field={fieldName}
      aria-hidden={isSearchHiddenState || undefined}
      inert={isSearchHiddenState}
      className="min-w-0 max-w-full shrink-0 [&>div]:!w-full [&_input]:min-w-0"
      style={{ width: width ?? (formType === 'checkbox' || formType === 'radio' || formType === 'switch' ? 'auto' : 200) }}>
      <TextField className="flex min-w-0 flex-col gap-0 [&>div]:!w-full">
        {fieldLabel && <Label id={searchLabelIdCode} data-search-field-label className="mb-1 text-xs leading-4 text-foreground-soft">{fieldLabel}</Label>}
        <SearchConditionInput conditionData={conditionData} size={size} valueData={valueData} isDisabledState={isDisabledState}
          onChangeFn={changeFieldValueFn} labelIdCode={fieldLabel ? searchLabelIdCode : undefined} isSearchHiddenState={isSearchHiddenState} />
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
        size={size}
        value={typeof valueData === 'number' ? valueData : Number.NaN}
        aria-label={labelIdCode ? undefined : fieldName}
        aria-labelledby={labelIdCode}
        name={fieldName}
        placeholder={placeholder}
        isDisabled={isControlDisabledState}
        minValue={conditionData.min}
        maxValue={conditionData.max}
        step={conditionData.step}
        hideControls={conditionData.hideControls}
        vertical={conditionData.vertical}
        formatOptions={conditionData.formatOptions}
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
          size={size}
          width="w-full"
          value={typeof conditionValue === 'string' && conditionValue !== '' ? conditionValue : null}
          aria-label={dateAriaLabel}
          aria-labelledby={labelIdCode}
          isDisabled={isControlDisabledState}
          minValue={minDateValueData}
          maxValue={maxDateValueData}
          onChange={dateValueData => onChangeFn(dateValueData ?? '')} />
      );
    }
    const dateRangeValueData: SearchDateRangeValueDef | null = valueData && typeof valueData === 'object' && !Array.isArray(valueData) && 'start' in valueData
      ? valueData
      : null;
    return (
      <HrsDateRangePicker
        size={size}
        width="w-full"
        value={dateRangeValueData}
        aria-label={dateAriaLabel}
        aria-labelledby={labelIdCode}
        isDisabled={isControlDisabledState}
        minValue={minDateValueData}
        maxValue={maxDateValueData}
        onChange={dateRangeValueData => onChangeFn(dateRangeValueData ?? '')} />
    );
  }

  // 国家控件原生恒回传string[]；单选还原为标量，多选保持ID数组。
  if (conditionData.formType === 'countryMarketSelect') {
    const isMultipleState = conditionData.selectionMode === 'multiple';
    return (
      <CountryMarketSelect
        size={size}
        value={isMultipleState ? selectedKeysData : (conditionValue === '' ? [] : [String(conditionValue)])}
        aria-label={labelIdCode ? undefined : fieldName}
        aria-labelledby={labelIdCode}
        isDisabled={isControlDisabledState}
        options={conditionData.option}
        multiple={isMultipleState}
        groupBy={conditionData.groupBy}
        placeholder={placeholder}
        onChange={searchCodesData => onChangeFn(isMultipleState ? searchCodesData : searchCodesData[0] ?? '')} />
    );
  }

  if (conditionData.formType === 'stockSearch') {
    return (
      <StockSearch
        size={size}
        value={String(conditionValue)}
        ariaLabel={labelIdCode ? undefined : fieldName}
        ariaLabelledBy={labelIdCode}
        placeholder={placeholder}
        isDisabled={isControlDisabledState || isSearchHiddenState}
        onChange={onChangeFn}
        isClearable />
    );
  }

  // 不用数组长度判断模式：option=[]仍是多选组，不应退化为布尔框。
  if (conditionData.formType === 'checkbox') {
    const searchOptionsData = conditionData.option;
    if (searchOptionsData !== undefined) {
      return (
        <div className={`flex items-center ${CHOICE_ROW_HEIGHT_CLASSES[size]}`}>
          <fieldset
            disabled={isControlDisabledState}
            aria-label={labelIdCode ? undefined : fieldName}
            aria-labelledby={labelIdCode}
            className="min-w-0">
            {searchOptionsData.length > 0 && (
              <HrsCheckbox
                value={selectedKeysData}
                size={size}
                name={fieldName}
                isDisabled={isControlDisabledState}
                min={conditionData.min}
                max={conditionData.max}
                options={searchOptionsData.map(searchOptionData => ({ value: String(searchOptionData.value), label: searchOptionData.label, isDisabled: searchOptionData.isDisabled }))}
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
          size={size}
          name={fieldName}
          aria-label={labelIdCode ? undefined : fieldName}
          aria-labelledby={labelIdCode}
          isSelected={valueData === true}
          isDisabled={isControlDisabledState}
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
          value={isSelectedState ? (conditionData.activeValue ?? true) : (conditionData.inactiveValue ?? false)}
          activeValue={conditionData.activeValue}
          inactiveValue={conditionData.inactiveValue}
          label={conditionData.label}
          size={size}
          name={fieldName}
          isDisabled={isControlDisabledState}
          aria-label={labelIdCode || conditionData.label ? undefined : fieldName}
          aria-labelledby={labelIdCode}
          onChange={searchValueData => onChangeFn(searchValueData)} />
      </div>
    );
  }

  // 选择控件以字符串标识选项，转换方法保留数字0与字符串001的区别。
  if (conditionData.formType === 'radio') {
    return (
      <div className={`flex items-center ${CHOICE_ROW_HEIGHT_CLASSES[size]}`}>
        <HrsRadio
          value={String(conditionValue)}
          name={fieldName}
          aria-label={labelIdCode ? undefined : fieldName}
          aria-labelledby={labelIdCode}
          orientation="horizontal"
          size={size}
          isDisabled={isControlDisabledState}
          options={conditionData.option.map(searchOptionData => ({
            value: String(searchOptionData.value),
            label: searchOptionData.label,
            isDisabled: searchOptionData.isDisabled,
          }))}
          onChange={searchKeyCode => onChangeFn(querySearchOptionValueFn(conditionData.option, searchKeyCode))} />
      </div>
    );
  }

  if (conditionData.formType === 'select') {
    return (
      <HrsSelect
        size={size}
        value={conditionData.selectionMode === 'multiple' ? searchSelectedValuesData : (conditionValue === '' ? null : conditionValue)}
        aria-label={labelIdCode ? undefined : fieldName}
        aria-labelledby={labelIdCode}
        placeholder={placeholder}
        isDisabled={isControlDisabledState}
        selectionMode={conditionData.selectionMode ?? 'single'}
        options={conditionData.option.map(searchOptionData => ({ value: searchOptionData.value, label: searchOptionData.label, isDisabled: searchOptionData.isDisabled }))}
        onChange={searchKeysData => onChangeFn(Array.isArray(searchKeysData)
          ? querySearchSelectionFn(conditionData.option, searchKeysData)
          : querySearchOptionValueFn(conditionData.option, searchKeysData))} />
    );
  }

  if (conditionData.formType === 'textarea') {
    return (
      <HrsTextArea
        size={size}
        rows={1}
        className="w-full resize-none"
        value={conditionValue}
        name={fieldName}
        aria-label={labelIdCode ? undefined : fieldName}
        aria-labelledby={labelIdCode}
        placeholder={placeholder}
        disabled={isControlDisabledState}
        maxLength={conditionData.maxLength}
        onChange={searchEventData => onChangeFn(searchEventData.target.value)} />
    );
  }

  return (
    <HrsInput
      size={size}
      className="w-full"
      value={conditionValue}
      name={fieldName}
      aria-label={labelIdCode ? undefined : fieldName}
      aria-labelledby={labelIdCode}
      placeholder={placeholder}
      disabled={isControlDisabledState}
      type="text"
      maxLength={conditionData.maxLength}
      onChange={searchEventData => onChangeFn(searchEventData.target.value)} />
  );
}
