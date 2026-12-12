/**
 * HrsDateRangePicker 示例：受控/非受控、尺寸、限制、只读和日期时间范围。
 * 数据仅保留于页面内存，不请求接口，不写入本地存储。
 * @author Lensgcx (GaoCangxiong)
 */
import { useState } from 'react';
import { parseDate } from '@internationalized/date';
import { HrsButton, HrsDateRangePicker, HrsSelect, Switch, type HrsDateRangePickerSize, type HrsDateRangePickerValue, type HrsDateRangePickerProps } from '@components';
import { AppPage } from '@components/layout/AppPage';
import { useUiLanguage } from '../../../contexts/UiLanguageContext';
import { JsonViewer } from '@components';
import { DocsSection } from '../DocsSection';

/** 示例日期作为固定样本，便于展示清除、范围限制和不同尺寸。 */
const REPORT_DATE_RANGE: HrsDateRangePickerValue = { start: '2026-11-02', end: '2026-11-06' };
/** 时间案例默认按天输出，切换粒度后同步调整绑定格式；内部保留完整日期时间。 */
const REPORT_TIME_RANGE: HrsDateRangePickerValue<string> = { start: '2026-02-03', end: '2026-02-10' };
const RANGE_SIZES: HrsDateRangePickerSize[] = ['xs', 'sm', 'md', 'lg'];
/** 粒度传给 HeroUI，格式传给 valueFormat，二者通过映射关联。 */
type RangeGranularityCode = NonNullable<HrsDateRangePickerProps['granularity']>;
const RANGE_TIME_OPTIONS: { value: RangeGranularityCode; label: string }[] = [
  { value: 'day', label: '天' },
  { value: 'hour', label: '小时' },
  { value: 'minute', label: '分钟' },
  { value: 'second', label: '秒' },
];

const RANGE_VALUE_FORMATS = {
  day: 'yyyy-MM-dd',
  hour: 'yyyy-MM-dd HH',
  minute: 'yyyy-MM-dd HH:mm',
  second: 'yyyy-MM-dd HH:mm:ss',
} as const satisfies Record<RangeGranularityCode, string>;

const RANGE_HOUR_CYCLE_OPTIONS = [
  { value: '12', label: '12小时' },
  { value: '24', label: '24小时' },
];

/** 直接展示组件回传的日期字符串或毫秒时间戳，不在页面再次转换格式。 */
function formatRangeOutputFn(rangeValueData: HrsDateRangePickerValue<string | number> | null) {
  return rangeValueData ? { start: rangeValueData.start, end: rangeValueData.end } : null;
}

/** Demo 页面：独立维护每组业务值，便于操作和观察组件输出。 */
export default function DocsDateRangePickerPage() {
  const { t } = useUiLanguage();
  const [reportRangeData, setReportRangeFn] = useState<HrsDateRangePickerValue | null>(REPORT_DATE_RANGE);
  const [limitedRangeData, setLimitedRangeFn] = useState<HrsDateRangePickerValue | null>(null);
  const [reportTimeRangeData, setReportTimeRangeFn] = useState<HrsDateRangePickerValue<string> | null>(REPORT_TIME_RANGE);
  const [formattedRangeData, setFormattedRangeFn] = useState<HrsDateRangePickerValue<string> | null>({ start: '2026-12-07', end: '2026-12-10' });
  const [timestampRangeData, setTimestampRangeFn] = useState<HrsDateRangePickerValue<number> | null>({ start: new Date(2026, 11, 7).getTime(), end: new Date(2026, 11, 10).getTime() });
  const [rangeGranularityCode, setRangeGranularityFn] = useState<RangeGranularityCode>('day');
  const [rangeHourCycleCode, setRangeHourCycleFn] = useState<12 | 24>(12);
  const [hasRangeHiddenTimeZoneState, setRangeHiddenTimeZoneFn] = useState(false);
  const [hasRangeLeadingZerosState, setRangeLeadingZerosFn] = useState(false);

  const rangeValueFormatMsg = RANGE_VALUE_FORMATS[rangeGranularityCode];

  /** 只接收下拉框已定义的粒度，避免将格式模板或空值传入 HeroUI。 */
  function changeRangeGranularityFn(rangeNextValueData: string | number | (string | number)[] | null) {
    const rangeNextOptionData = RANGE_TIME_OPTIONS.find(rangeOptionData => rangeOptionData.value === rangeNextValueData);
    if (rangeNextOptionData) setRangeGranularityFn(rangeNextOptionData.value);
  }

  return (
    <AppPage className="flex min-w-0 flex-col gap-4">
      <header>
        <h1 className="text-lg font-semibold">{t('layout.nav.development.docsDateRangePicker.title')}</h1>
        <p className="mt-1 text-xs text-foreground-dim">基于 HeroUI DateRangePicker 与 RangeCalendar，沿用单日选择器的尺寸、主色和年份选择样式。</p>
      </header>

      <DocsSection title="受控范围与清除" description="依次选择开始和结束日期；输出完整 start/end，清除回传 null。未传 valueFormat，默认输出 yyyy-MM-dd 日期字符串，不发送接口请求。">
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <HrsDateRangePicker width="w-full sm:w-80" label="报告日期范围" value={reportRangeData} onChange={setReportRangeFn}
            description="可以直接编辑年月日，也可以打开日历选择；点击年月标题可切换年份。" />
          <HrsButton onClick={() => setReportRangeFn(REPORT_DATE_RANGE)}>填入示例范围</HrsButton>
          <HrsButton variant="secondary" onClick={() => setReportRangeFn(null)}>清空范围</HrsButton>
        </div>
        <JsonViewer data={formatRangeOutputFn(reportRangeData)} isNullVisibleState maxHeight="160px" size="xs" />
      </DocsSection>

      <DocsSection title="尺寸" description="xs / sm / md / lg 四种尺寸设置切换">
        <div className="flex flex-wrap items-end gap-3">
          {RANGE_SIZES.map(rangeSizeCode => (
            <HrsDateRangePicker key={rangeSizeCode} width="w-full sm:w-60" label={`${rangeSizeCode}尺寸`} size={rangeSizeCode} defaultValue={REPORT_DATE_RANGE} />
          ))}
        </div>
      </DocsSection>

      <DocsSection title="日期与时间范围" description={<>使用 <code>granularity</code>、<code>hourCycle</code>、<code>hideTimeZone</code> 和 <code>shouldForceLeadingZeros</code> 控制日期范围值的显示方式。</>}>
        <div className="grid min-w-0 grid-cols-1 gap-6 md:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-6">
            <HrsDateRangePicker label="日期范围" width="w-full" valueFormat={rangeValueFormatMsg} granularity={rangeGranularityCode}
              hourCycle={rangeHourCycleCode} hideTimeZone={hasRangeHiddenTimeZoneState}
              defaultValue={REPORT_TIME_RANGE} onChange={setReportTimeRangeFn} shouldForceLeadingZeros={hasRangeLeadingZerosState} />
            <div className="flex flex-col gap-4 border-t border-border pt-6">
              <h3 className="text-xs font-medium text-muted">格式选项</h3>
              <div className="flex flex-wrap items-end gap-4">
                <div className="flex w-50 max-w-full flex-col gap-1">
                  <span className="text-xs text-secondary-text">粒度</span>
                  <HrsSelect className="w-full" aria-label="粒度" options={RANGE_TIME_OPTIONS} value={rangeGranularityCode}
                    onChange={changeRangeGranularityFn} />
                </div>
                <div className="flex w-50 max-w-full flex-col gap-1">
                  <span className="text-xs text-secondary-text">小时周期</span>
                  <HrsSelect className="w-full" aria-label="小时周期" options={RANGE_HOUR_CYCLE_OPTIONS} value={String(rangeHourCycleCode)}
                    onChange={rangeNextHourCycleCode => setRangeHourCycleFn(Number(rangeNextHourCycleCode) as 12 | 24)} />
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Switch className="self-start flex-row-reverse" checked={hasRangeHiddenTimeZoneState} onChange={setRangeHiddenTimeZoneFn} label="隐藏时区" />
                <Switch className="self-start flex-row-reverse" checked={hasRangeLeadingZerosState} onChange={setRangeLeadingZerosFn} label="强制前导零" />
              </div>
            </div>
          </div>
          <section className="min-w-0" aria-label="日期时间范围输出">
            <h3 className="mb-2 text-xs font-medium text-muted">输出格式</h3>
            <JsonViewer data={formatRangeOutputFn(reportTimeRangeData)} isNullVisibleState maxHeight="320px" size="xs" />
            <p className="mt-2 text-xs text-foreground-dim">valueFormat="{rangeValueFormatMsg}"，切换粒度同步更新输出格式；清除为 null。</p>
          </section>
        </div>
      </DocsSection>

      <DocsSection title="显示格式与绑定格式" description="format 仅控制输入框；valueFormat 控制绑定类型。文本修改后按 Enter 或移出输入框提交。">
        <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-3" aria-label="字符串绑定案例">
            <HrsDateRangePicker label="日期字符串" width="w-full" format="yyyy年M月d日" valueFormat="yyyy-MM-dd"
              value={formattedRangeData} onChange={setFormattedRangeFn} />
            <p className="text-xs text-foreground-dim">format="yyyy年M月d日"；valueFormat="yyyy-MM-dd"</p>
            <JsonViewer data={formatRangeOutputFn(formattedRangeData)} isNullVisibleState size="xs" />
          </div>
          <div className="flex min-w-0 flex-col gap-3" aria-label="时间戳绑定案例">
            <HrsDateRangePicker label="毫秒时间戳" width="w-full" format="yyyy-MM-dd HH:mm" valueFormat="timestamp"
              value={timestampRangeData} onChange={setTimestampRangeFn} />
            <p className="text-xs text-foreground-dim">format="yyyy-MM-dd HH:mm"；valueFormat="timestamp"</p>
            <JsonViewer data={formatRangeOutputFn(timestampRangeData)} isNullVisibleState size="xs" />
          </div>
        </div>
      </DocsSection>

      <DocsSection title="可选日期限制" description="只允许选择 2026 年 11 月；范围起止日均受 minValue / maxValue 限制。">
        <HrsDateRangePicker width="w-full sm:w-80" label="11 月研究周期" value={limitedRangeData} onChange={setLimitedRangeFn}
          minValue={parseDate('2026-11-01')} maxValue={parseDate('2026-11-30')}
          placeholderValue={parseDate('2026-11-01')}
          description={limitedRangeData ? `限制开始日期：${limitedRangeData.start}  →  限制结束日期：${limitedRangeData.end}` : '尚未选择范围'} />
      </DocsSection>

      <DocsSection title="禁用、只读及关闭清除" description="禁用和只读状态隐藏清除入口；clearable=false 保留日期编辑与日历选择。">
        <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-3">
          <HrsDateRangePicker width="w-full min-w-0" label="禁用范围" isDisabled defaultValue={REPORT_DATE_RANGE} />
          <HrsDateRangePicker width="w-full min-w-0" label="只读范围" isReadOnly defaultValue={REPORT_DATE_RANGE} />
          <HrsDateRangePicker width="w-full min-w-0" label="不显示清除入口" clearable={false} defaultValue={REPORT_DATE_RANGE} />
        </div>
      </DocsSection>

      <DocsSection title="非受控与无可见标题" description="defaultValue 只作为初始值，后续由组件自己管理；没有 label 时用 aria-label 提供可访问名称。">
        <HrsDateRangePicker aria-label="非受控研究日期范围" defaultValue={REPORT_DATE_RANGE} width="w-full sm:w-96"
          clearLabel="清空研究日期" description="可选择或清空，无需在页面声明 value 状态。" />
      </DocsSection>
    </AppPage>
  );
}
