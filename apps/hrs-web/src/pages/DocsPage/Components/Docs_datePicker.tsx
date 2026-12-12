/**
 * HrsDatePicker 组件文档演示页：基础用法、尺寸档位、标签/描述、禁用只读、日期范围限制、
 * 时间粒度及显示格式/绑定格式分离。所有状态仅在页面内存中维护，不调用后端、不持久化。
 * @author Lensgcx (GaoCangxiong)
 */
import { useState } from 'react';
import { parseDate } from '@internationalized/date';
import { HrsDatePicker, HrsSelect, JsonViewer, Switch, type HrsDatePickerProps, type HrsDatePickerSize, type HrsSelectDataSourceDef } from '@components';
import { AppPage } from '@components/layout/AppPage';
import { useUiLanguage } from '../../../contexts/UiLanguageContext';
import { DocsSection } from '../DocsSection';

/** 尺寸档位演示列表。 */
const DATE_PICKER_SIZES: HrsDatePickerSize[] = ['xs', 'sm', 'md', 'lg'];

/** 时间粒度演示选项：day / hour / minute / second。 */
const GRANULARITY_OPTIONS: HrsSelectDataSourceDef = [
  { value: 'day', label: 'Day' },
  { value: 'hour', label: 'Hour' },
  { value: 'minute', label: 'Minute' },
  { value: 'second', label: 'Second' },
];

/** 小时制演示选项：默认 24 小时制。 */
const HOUR_CYCLE_OPTIONS: HrsSelectDataSourceDef = [
  { value: '12', label: '12-hour' },
  { value: '24', label: '24-hour' },
];

/** 粒度决定绑定格式，避免把格式模板误传给 granularity。 */
type DateGranularityCode = NonNullable<HrsDatePickerProps['granularity']>;
const DATE_VALUE_FORMATS = {
  day: 'yyyy-MM-dd',
  hour: 'yyyy-MM-dd HH',
  minute: 'yyyy-MM-dd HH:mm',
  second: 'yyyy-MM-dd HH:mm:ss',
} as const satisfies Record<DateGranularityCode, string>;
/** 示例值必须与对应粒度的 valueFormat 严格一致，否则组件按格式解析时会抛错。 */
const DATE_SAMPLE_VALUES = {
  day: '2026-02-03',
  hour: '2026-02-03 08',
  minute: '2026-02-03 08:45',
  second: '2026-02-03 08:45:00',
} as const satisfies Record<DateGranularityCode, string>;

/** 直接展示组件回传的字符串或毫秒时间戳，不在页面再次转换格式。 */
function formatDateOutputFn(dateValueData: string | number | null) {
  return dateValueData === null ? null : { value: dateValueData };
}

export default function DocsDatePickerPage() {
  const { t } = useUiLanguage();
  const [basicValue, setBasicValueFn] = useState<string | null>(null);
  const [sizeValue, setSizeValueFn] = useState<string | null>(null);
  const [labeledValue, setLabeledValueFn] = useState<string | null>('2026-11-30');
  const [limitedValue, setLimitedValueFn] = useState<string | null>(null);
  const [dateGranularityCode, setDateGranularityFn] = useState<DateGranularityCode>('second');
  const [hourCycle, setHourCycle] = useState<12 | 24>(24);
  const [hideTimeZone, setHideTimeZone] = useState(false);
  const [shouldForceLeadingZeros, setShouldForceLeadingZeros] = useState(false);
  const [granularityValue, setGranularityValueFn] = useState<string | null>(DATE_SAMPLE_VALUES.second);
  const [formattedValue, setFormattedValueFn] = useState<string | null>('2026-12-07');
  const [timestampValue, setTimestampValueFn] = useState<number | null>(new Date(2026, 11, 7, 9, 30).getTime());

  const dateValueFormatMsg = DATE_VALUE_FORMATS[dateGranularityCode];

  /** 切换粒度时同步绑定格式与示例值，避免旧值的秒/分部分与新格式不匹配。 */
  function changeDateGranularityFn(next: DateGranularityCode) {
    setDateGranularityFn(next);
    setGranularityValueFn(DATE_SAMPLE_VALUES[next]);
  }

  return (
    <AppPage className="flex flex-col gap-4">
      <header>
        <h1 className="text-lg font-semibold">{t('layout.nav.development.docsDatePicker.title')}</h1>
        <p className="mt-1 text-xs text-foreground-dim">基于 HeroUI DatePicker 组合结构封装，支持四档尺寸、清除、标签描述、日期范围限制、day/hour/minute/second 时间粒度及显示格式/绑定格式分离；此页面不发送接口请求。</p>
      </header>

      <DocsSection title="基础用法" description="受控值 + onChange；默认绑定 yyyy-MM-dd 字符串，有值时右侧显示清除按钮，点击回传 null。">
        <div className="flex flex-wrap items-center gap-4">
          <HrsDatePicker aria-label="基础日期" value={basicValue} onChange={setBasicValueFn} />
          <p className="text-xs text-foreground-dim">当前值：{basicValue ?? '未选择'}</p>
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
        <div className="grid min-w-0 grid-cols-1 gap-6 md:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-4">
            <HrsDatePicker
              key={dateGranularityCode}
              aria-label="日期和时间"
              granularity={dateGranularityCode}
              valueFormat={dateValueFormatMsg}
              hourCycle={hourCycle}
              hideTimeZone={hideTimeZone}
              shouldForceLeadingZeros={shouldForceLeadingZeros}
              width="300"
              minValue={parseDate('2026-01-01')}
              value={granularityValue}
              onChange={setGranularityValueFn}
            />
            <div className="flex flex-wrap gap-4">
              <div className="flex w-50 flex-col gap-1">
                <span className="text-xs text-secondary-text">Granularity</span>
                <HrsSelect
                  aria-label="Granularity"
                  options={GRANULARITY_OPTIONS}
                  value={dateGranularityCode}
                  onChange={next => changeDateGranularityFn(next as DateGranularityCode)}
                />
              </div>
              <div className="flex w-50 flex-col gap-1">
                <span className="text-xs text-secondary-text">Hour cycle</span>
                <HrsSelect
                  aria-label="Hour cycle"
                  options={HOUR_CYCLE_OPTIONS}
                  value={String(hourCycle)}
                  onChange={next => setHourCycle(Number(next) as 12 | 24)}
                />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Switch checked={hideTimeZone} onChange={setHideTimeZone} label="隐藏时区" />
              <Switch checked={shouldForceLeadingZeros} onChange={setShouldForceLeadingZeros} label="强制补零" />
            </div>
          </div>
          <section className="min-w-0" aria-label="日期时间输出">
            <h3 className="mb-2 text-xs font-medium text-muted">输出格式</h3>
            <JsonViewer data={formatDateOutputFn(granularityValue)} isNullVisibleState maxHeight="320px" size="xs" />
            <p className="mt-2 text-xs text-foreground-dim">valueFormat="{dateValueFormatMsg}"，切换粒度同步更新输出格式；清除为 null。</p>
          </section>
        </div>
      </DocsSection>

      <DocsSection title="显示格式与绑定格式" description="format 仅控制输入框显示；valueFormat 控制绑定类型。文本修改后按 Enter 或移出输入框提交。">
        <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-3" aria-label="字符串绑定案例">
            <HrsDatePicker label="日期字符串" format="yyyy年M月d日" valueFormat="yyyy-MM-dd"
              value={formattedValue} onChange={setFormattedValueFn} />
            <p className="text-xs text-foreground-dim">format="yyyy年M月d日"；valueFormat="yyyy-MM-dd"</p>
            <JsonViewer data={formatDateOutputFn(formattedValue)} isNullVisibleState size="xs" />
          </div>
          <div className="flex min-w-0 flex-col gap-3" aria-label="时间戳绑定案例">
            <HrsDatePicker label="毫秒时间戳" format="yyyy-MM-dd HH:mm" valueFormat="timestamp"
              value={timestampValue} onChange={setTimestampValueFn} />
            <p className="text-xs text-foreground-dim">format="yyyy-MM-dd HH:mm"；valueFormat="timestamp"</p>
            <JsonViewer data={formatDateOutputFn(timestampValue)} isNullVisibleState size="xs" />
          </div>
        </div>
      </DocsSection>

      <DocsSection title="日期范围限制" description="minValue / maxValue 限制可选区间，超出范围的日期不可选。">
        <div className="flex flex-wrap items-center gap-4">
          <HrsDatePicker
            label="2026 年内"
            aria-label="2026 年内日期"
            description={`当前值：${limitedValue ?? '未选择'}`}
            minValue={parseDate('2026-01-01')}
            maxValue={parseDate('2026-12-31')}
            value={limitedValue}
            onChange={setLimitedValueFn}
          />
        </div>
      </DocsSection>

      <DocsSection title="禁用与只读" description="isDisabled 禁用交互并隐藏清除按钮；isReadOnly 仅展示。">
        <div className="flex flex-wrap items-end gap-4">
          <HrsDatePicker label="禁用" aria-label="禁用日期" isDisabled value="2026-11-30" onChange={() => undefined} />
          <HrsDatePicker label="只读" aria-label="只读日期" isReadOnly value="2026-11-30" onChange={() => undefined} />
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
