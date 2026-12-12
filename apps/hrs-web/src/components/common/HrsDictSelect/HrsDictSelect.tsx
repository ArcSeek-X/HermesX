import { HrsButton } from '@components/basic/HrsButton';
import { HrsSelect, type HrsSelectProps } from '@components/basic/HrsSelect';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { useHrsDictSelect } from './hooks/useHrsDictSelect';

export interface HrsDictSelectProps extends Omit<HrsSelectProps, 'options'> {
  /** 业务字典分类编码。 */
  dictCode: string;
  /** 自定义选项加载函数，默认使用字典批量接口。请传入稳定的函数引用。 */
  loadOptions?: Parameters<typeof useHrsDictSelect>[0]['loadOptions'];
}

/** 使用字典服务提供的有效选项，并保留已保存的历史值。 */
export function HrsDictSelect({
  dictCode,
  loadOptions,
  value,
  defaultValue,
  selectionMode = 'single',
  placeholder,
  isDisabled,
  onChange,
  ...selectProps
}: HrsDictSelectProps) {
  const { t } = useUiLanguage();
  const { options, selectedValue, unavailableKeys, historicalPlaceholder, statusMessageKey, retry, changeSelection } =
    useHrsDictSelect({ dictCode, loadOptions, value, defaultValue, selectionMode, isDisabled, onChange });

  return (
    <>
      {/* 基础下拉：候选只取字典有效选项，选中值只取有效键，历史编码借 placeholder 回显 */}
      <HrsSelect
        value={selectedValue}
        options={options}
        selectionMode={selectionMode}
        placeholder={historicalPlaceholder ?? placeholder ?? t('common.selectPlaceholder')}
        isDisabled={!!isDisabled}
        onChange={changeSelection}
        emptyContent={statusMessageKey && (
          <div className="flex flex-col items-start gap-1 text-left">
            <span className="px-1.5" role="status">{t(statusMessageKey)}</span>
            {retry && (
              <HrsButton
                className="text-primary underline"
                type="button"
                size="xxs"
                variant="ghost"
                isDisabled={isDisabled}
                onClick={() => void retry()}
              >
                {t('common.retry')}
              </HrsButton>
            )}
          </div>
        )}
        {...selectProps}
      />
      {/* 历史值提示：多选或 placeholder 已被占用时，把无匹配的已保存编码单独列出 */}
      {!historicalPlaceholder && unavailableKeys.length > 0 && (
        <p className="mt-1 break-all text-xs text-muted-text">
          {t('component.HrsDictSelect.value.historical', { values: unavailableKeys.join(', ') })}
        </p>
      )}
    </>
  );
}
