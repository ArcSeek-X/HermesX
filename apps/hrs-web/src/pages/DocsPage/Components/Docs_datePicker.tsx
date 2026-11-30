/**
 * HrsDatePicker 组件文档演示页：基础用法、尺寸档位、标签/描述、禁用只读、日期范围限制与时间粒度。
 * 所有状态仅在页面内存中维护，不调用后端、不持久化。
 * @author Lensgcx (GaoCangxiong)
 */
import { useState } from 'react';
import { getLocalTimeZone, parseDate, parseZonedDateTime, type DateValue } from '@internationalized/date';
import { HrsDatePicker, HrsSelect, Switch, type HrsDatePickerSize, type HrsSelectDataSourceDef } from '@components';
import { AppPage } from '@components/layout/AppPage';
import { DocsSection } from '../DocsSection';

/** 尺寸档位演示列表。 */
const DATE_PICKER_SIZES: HrsDatePickerSize[] = ['xs', 'sm', 'md', 'lg'];

/** 时间粒度演示选项：day / hour / minute / second。 */
const GRANULARITY_OPTIONS: HrsSelectDataSourceDef = [
  { key: 'day', label: 'Day' },
  { key: 'hour', label: 'Hour' },
  { key: 'minute', label: 'Minute' },
  { key: 'second', label: 'Second' },
];

/** 小时制演示选项：默认 24 小时制。 */
const HOUR_CYCLE_OPTIONS: HrsSelectDataSourceDef = [
  { key: '12', label: '12-hour' },
  { key: '24', label: '24-hour' },
];

/** 展示当前选中日期的可读文本；带时间的值追加时分秒。 */
function formatDateValueText(dateValue: DateValue | null): string {
  if (!dateValue) return '未选择';
  const dateText = `${dateValue.year}-${String(dateValue.month).padStart(2, '0')}-${String(dateValue.day).padStart(2, '0')}`;
  return 'hour' in dateValue
    ? `${dateText} ${String(dateValue.hour).padStart(2, '0')}:${String(dateValue.minute).padStart(2, '0')}:${String(dateValue.second).padStart(2, '0')}`
    : dateText;
}

export default function DocsDatePickerPage() {
  const [basicValue, setBasicValueFn] = useState<DateValue | null>(null);
  const [sizeValue, setSizeValueFn] = useState<DateValue | null>(null);
  const [labeledValue, setLabeledValueFn] = useState<DateValue | null>(parseDate('2026-11-30'));
  const [rangeValue, setRangeValueFn] = useState<DateValue | null>(null);
  const [granularity, setGranularity] = useState<'day' | 'hour' | 'minute' | 'second'>('second');
  const [hourCycle, setHourCycle] = useState<12 | 24>(24);
  const [hideTimeZone, setHideTimeZone] = useState(false);
  const [shouldForceLeadingZeros, setShouldForceLeadingZeros] = useState(false);
  const [granularityValue, setGranularityValueFn] = useState<DateValue | null>(
    () => parseZonedDateTime(`2026-02-03T08:45:00[${getLocalTimeZone()}]`),
  );

  const handleGranularityChange = (next: 'day' | 'hour' | 'minute' | 'second') => {
    setGranularity(next);
    setGranularityValueFn(next === 'day'
      ? parseDate('2026-02-03')
      : parseZonedDateTime(`2026-02-03T08:45:00[${getLocalTimeZone()}]`));
  };

  return (
    <AppPage className="flex flex-col gap-4">
      <header>
        <h1 className="text-lg font-semibold">HrsDatePicker 日期选择器</h1>
        <p className="mt-1 text-xs text-foreground-dim">基于 HeroUI DatePicker 组合结构封装，支持四档尺寸、清除、标签描述、日期范围限制与 day/hour/minute/second 时间粒度；此页面不发送接口请求。</p>
      </header>

      <DocsSection title="基础用法" description="受控值 + onChange；有值时右侧显示清除按钮，点击回传 null。">
        <div className="flex flex-wrap items-center gap-4">
          <HrsDatePicker aria-label="基础日期" value={basicValue} onChange={setBasicValueFn} />
          <p className="text-xs text-foreground-dim">当前值：{formatDateValueText(basicValue)}</p>
        </div>
      </DocsSection>

      <DocsSection title="尺寸档位" description="xs / sm / md / lg 四档，高度与字号与 HrsInput 对齐；共享一个受控值。">
        <div className="flex flex-wrap items-end gap-4">
          {DATE_PICKER_SIZES.map(size => (
            <div key={size} className="flex flex-col gap-1">
              <span className="text-xs text-foreground-dim">{size}</span>
              <HrsDatePicker size={size} aria-label={`${size} 尺寸日期`} value={sizeValue} onChange={setSizeValueFn} />
            </div>
          ))}
        </div>
      </DocsSection>

      <DocsSection title="时间粒度（granularity）" description="支持 day / hour / minute / second 四种粒度；非 day 时弹层内展示 TimeField，hourCycle 默认 24 小时制，也可切换 12 小时制。">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <HrsDatePicker
              key={granularity}
              aria-label="日期和时间"
              granularity={granularity}
              hourCycle={hourCycle}
              hideTimeZone={hideTimeZone}
              shouldForceLeadingZeros={shouldForceLeadingZeros}
              width="300"
              minValue={parseDate('2026-01-01')}
              value={granularityValue}
              onChange={setGranularityValueFn}
            />
            <p className="text-xs text-foreground-dim">当前值：{formatDateValueText(granularityValue)}</p>
          </div>
          <div className="flex flex-wrap gap-4">
            <div className="flex w-50 flex-col gap-1">
              <span className="text-xs text-secondary-text">Granularity</span>
              <HrsSelect
                aria-label="Granularity"
                options={GRANULARITY_OPTIONS}
                value={granularity}
                onChange={v => handleGranularityChange(v as 'day' | 'hour' | 'minute' | 'second')}
              />
            </div>
            <div className="flex w-50 flex-col gap-1">
              <span className="text-xs text-secondary-text">Hour cycle</span>
              <HrsSelect
                aria-label="Hour cycle"
                options={HOUR_CYCLE_OPTIONS}
                value={String(hourCycle)}
                onChange={v => setHourCycle(Number(v) as 12 | 24)}
              />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Switch checked={hideTimeZone} onChange={setHideTimeZone} label="隐藏时区" />
            <Switch checked={shouldForceLeadingZeros} onChange={setShouldForceLeadingZeros} label="强制补零" />
          </div>
        </div>
      </DocsSection>

      <DocsSection title="日期范围限制" description="minValue / maxValue 限制可选区间，超出范围的日期不可选。">
        <div className="flex flex-wrap items-center gap-4">
          <HrsDatePicker
            label="2026 年内"
            aria-label="2026 年内日期"
            description={`当前值：${formatDateValueText(rangeValue)}`}
            minValue={parseDate('2026-01-01')}
            maxValue={parseDate('2026-12-31')}
            value={rangeValue}
            onChange={setRangeValueFn}
          />
        </div>
      </DocsSection>

      <DocsSection title="禁用与只读" description="isDisabled 禁用交互并隐藏清除按钮；isReadOnly 仅展示。">
        <div className="flex flex-wrap items-end gap-4">
          <HrsDatePicker label="禁用" aria-label="禁用日期" isDisabled value={parseDate('2026-11-30')} onChange={() => undefined} />
          <HrsDatePicker label="只读" aria-label="只读日期" isReadOnly value={parseDate('2026-11-30')} onChange={() => undefined} />
        </div>
      </DocsSection>

      <DocsSection title="标签、描述与清除" description="label / description 可选；clearable 默认开启，可关闭；已有默认值时展示清除按钮。">
        <div className="flex flex-wrap items-end gap-4">
          <HrsDatePicker label="交易日期" description="选择分析所依据的交易日" aria-label="交易日期"
            value={labeledValue} onChange={setLabeledValueFn} />
        </div>
      </DocsSection>
    </AppPage>
  );
}
