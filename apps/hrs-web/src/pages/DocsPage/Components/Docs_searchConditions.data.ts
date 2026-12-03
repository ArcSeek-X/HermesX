/** Demo唯一配置源，同时用于渲染控件与展示输入JSON；不请求业务接口。 */
import type { SearchConditionDef } from '@components/common/SearchConditions';
import type { CountryMarketOptionDef } from '@components/common/CountryMarketSelect';

const WATCHED_COUNTRY_IDS = new Set(['CN', 'US', 'JP', 'KR']);

/** 股票分析报告检索案例，国家选项由系统字典提供。 */
export const buildSearchDemoConditions = (countryOptions: CountryMarketOptionDef[]): SearchConditionDef[] => [
  { fieldName: 'stockCode', fieldLabel: '股票代码', formType: 'stockSearch', placeholder: '搜索股票名称或代码', width: 240 },
  { fieldName: 'analysisScore', fieldLabel: '分析评分', placeholder: '请输入分析评分', formType: 'numberField', min: 0, max: 100, step: 1, formatOptions: { maximumFractionDigits: 1 } },
  { fieldName: 'analysisDate', fieldLabel: '分析日期', placeholder: '请选择分析日期', formType: 'datetime', min: '2026-01-01', max: '2026-12-31' },
  { fieldName: 'reportDatetime', fieldLabel: '报告时间', placeholder: '请选择报告时间', formType: 'datetime', min: '2026-01-01', max: '2026-12-31' },
  { fieldName: 'reportDateRange', fieldLabel: '报告日期范围', placeholder: '请选择报告日期范围', formType: 'datetimeRange', min: '2026-01-01', max: '2026-12-31', width: 320 },
  {
    fieldName: 'reportStatus', fieldLabel: '报告状态', placeholder: '请选择报告状态', formType: 'select', option: [
      { value: '', label: '全部状态' }, { value: 0, label: '待生成' }, { value: 1, label: '已生成' }, { value: 2, label: '生成失败' },
    ]
  },
  {
    fieldName: 'analysisDimensions', fieldLabel: '分析维度', placeholder: '请选择分析维度', formType: 'select', selectionMode: 'multiple', option: [
      { value: 'technical', label: '技术面' }, { value: 'fundamental', label: '基本面' }, { value: 'news', label: '消息面' },
    ]
  },
  {
    fieldName: 'countryMarketIds', fieldLabel: '主要国家/市场', placeholder: '请选择主要国家/市场',
    formType: 'countryMarketSelect', selectionMode: 'multiple', groupBy: 'A-Z', option: countryOptions,
  },
  {
    fieldName: 'countryMarketId', fieldLabel: '关注国家/市场', placeholder: '请选择关注国家/市场',
    formType: 'countryMarketSelect', selectionMode: 'single', groupBy: 'flattening',
    option: countryOptions.filter(country => WATCHED_COUNTRY_IDS.has(country.countryMarketId)),
  },
  { fieldName: 'enterpriseId', fieldLabel: '所属企业', placeholder: '由当前登录身份确定', formType: 'text', disabled: true },
  {
    fieldName: 'securityTypes', fieldLabel: '证券类型（最多2项）', formType: 'checkbox', max: 2, option: [
      { value: 'stock', label: '股票' }, { value: 'etf', label: 'ETF' }, { value: 'index', label: '指数' },
    ]
  },
  {
    fieldName: 'reportSource', fieldLabel: '报告来源', formType: 'radio', option: [
      { value: '', label: '全部' }, { value: 'scheduled', label: '定时分析' }, { value: 'manual', label: '手动分析' }, { value: 'import', label: '外部导入', disabled: true },
    ]
  },
];

/** formType: radio 独立案例：分别覆盖字符串 value（含“全部”与禁用项）和数字 value（含 0）。 */
export const searchRadioDemoConditionsData: SearchConditionDef[] = [
  {
    fieldName: 'reportSource', fieldLabel: '报告来源', formType: 'radio', option: [
      { value: '', label: '全部' }, { value: 'scheduled', label: '定时分析' }, { value: 'manual', label: '手动分析' }, { value: 'import', label: '外部导入', disabled: true },
    ]
  },
  {
    fieldName: 'reportStatus', fieldLabel: '报告状态', formType: 'radio', option: [
      { value: 0, label: '待生成' }, { value: 1, label: '已生成' }, { value: 2, label: '生成失败', disabled: true },
    ]
  },
];
