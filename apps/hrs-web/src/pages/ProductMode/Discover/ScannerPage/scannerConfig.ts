import type { UiTextKey } from '../../../../i18n/uiText';
import type {
  ScannerPoolSource,
  ScannerRankingField,
  ScannerSignalKey,
} from '@/api/discover/scanner';

/** 股票池来源码 -> i18n 文案码 */
export const SCAN_POOL_SOURCE_LABEL_CODES: Record<ScannerPoolSource, UiTextKey> = {
  watchlist: 'scanner.pool.watchlist',
  ranking: 'scanner.pool.ranking',
  limit_up: 'scanner.pool.limitUp',
};

/** 榜单排序字段码 -> i18n 文案码 */
export const SCAN_RANKING_FIELD_LABEL_CODES: Record<ScannerRankingField, UiTextKey> = {
  amount: 'scanner.rankingField.amount',
  change_percent: 'scanner.rankingField.changePercent',
  turnover_rate: 'scanner.rankingField.turnoverRate',
};

/** TopN 档位选项 */
export const SCAN_TOP_N_OPTIONS = [20, 50, 100] as const;

/** 信号模板：业务码与后端一致，文案码走 i18n */
export type ScanSignalTemplateData = {
  signalCode: ScannerSignalKey;
  labelCode: UiTextKey;
  descCode: UiTextKey;
};

/** 信号模板列表，页面配置区与结果行标签共用 */
export const SCAN_SIGNAL_TEMPLATE_DATA: ReadonlyArray<ScanSignalTemplateData> = [
  { signalCode: 'ma_golden', labelCode: 'scanner.signal.ma_golden', descCode: 'scanner.signal.ma_golden_desc' },
  { signalCode: 'ma_death', labelCode: 'scanner.signal.ma_death', descCode: 'scanner.signal.ma_death_desc' },
  { signalCode: 'macd_golden', labelCode: 'scanner.signal.macd_golden', descCode: 'scanner.signal.macd_golden_desc' },
  { signalCode: 'macd_death', labelCode: 'scanner.signal.macd_death', descCode: 'scanner.signal.macd_death_desc' },
  { signalCode: 'rsi_oversold', labelCode: 'scanner.signal.rsi_oversold', descCode: 'scanner.signal.rsi_oversold_desc' },
  { signalCode: 'rsi_overbought', labelCode: 'scanner.signal.rsi_overbought', descCode: 'scanner.signal.rsi_overbought_desc' },
  { signalCode: 'boll_upper', labelCode: 'scanner.signal.boll_upper', descCode: 'scanner.signal.boll_upper_desc' },
  { signalCode: 'boll_lower', labelCode: 'scanner.signal.boll_lower', descCode: 'scanner.signal.boll_lower_desc' },
];

/** 信号码 -> i18n 文案码，结果行标签复用页面配置区映射 */
export const SCAN_SIGNAL_LABEL_CODES = Object.fromEntries(
  SCAN_SIGNAL_TEMPLATE_DATA.map(({ signalCode, labelCode }) => [signalCode, labelCode]),
) as Record<ScannerSignalKey, UiTextKey>;
