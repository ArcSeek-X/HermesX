/**
 * @file datetimeFormat.ts
 * @description 日期选择器共用的格式工具：编译格式标记、按标记格式化 Date、严格解析文本、推导输入粒度；
 * 供 HrsDatePicker 与 HrsDateRangePicker 共用，使用浏览器本地时区，时间戳单位为毫秒；
 * 仅支持组件文档列出的标记，方括号内容按字面量处理，不依赖浏览器对日期字符串的隐式解析。
 * @author Lensgcx (GaoCangxiong)
 */

/** 日期格式的分词结果，方括号中的内容始终按字面量处理。 */
interface DatetimeFormatPart {
  token?: string;
  literal?: string;
}

const FORMAT_TOKEN_PATTERN = /\[[^\]]*\]|yyyy|MM|M|dd|d|HH|H|hh|h|mm|m|ss|s|WW|W|A|a|./g;
const NUMERIC_TOKENS = new Set(['yyyy', 'M', 'MM', 'd', 'dd', 'H', 'HH', 'h', 'hh', 'm', 'mm', 's', 'ss']);

/**
 * 校验并拆分格式串为 token / 字面量片段。
 * @param formatMsg 待编译格式串（如 yyyy-MM-dd HH:mm）
 * @param isBindingState 是否为绑定格式：true 时禁止 A/a（12 小时标记仅用于显示）
 * @returns 片段数组，方括号内容作为字面量
 * @throws RangeError 遇到不支持的字母标记、W/WW 周标记或 h/hh 缺少 A/a 时
 */
function compileDatetimeFormat(formatMsg: string, isBindingState = false): DatetimeFormatPart[] {
  const formatPartsData = (formatMsg.match(FORMAT_TOKEN_PATTERN) ?? []).map(formatPartMsg => {
    if (formatPartMsg.startsWith('[') && formatPartMsg.endsWith(']')) return { literal: formatPartMsg.slice(1, -1) };
    if (NUMERIC_TOKENS.has(formatPartMsg) || ['A', 'a', 'W', 'WW'].includes(formatPartMsg)) return { token: formatPartMsg };
    if (/[A-Za-z[\]]/.test(formatPartMsg)) throw new RangeError(`Unsupported date format token: ${formatPartMsg}. Use [literal] for text.`);
    return { literal: formatPartMsg };
  });
  const formatTokensData = formatPartsData.flatMap(formatPartData => formatPartData.token ? [formatPartData.token] : []);
  if (formatTokensData.some(formatTokenCode => formatTokenCode === 'W' || formatTokenCode === 'WW')) throw new RangeError('W/WW require a week picker and are not supported by the date picker components.');
  const hasMeridiemState = formatTokensData.some(formatTokenCode => formatTokenCode === 'A' || formatTokenCode === 'a');
  const hasTwelveHourState = formatTokensData.some(formatTokenCode => formatTokenCode === 'h' || formatTokenCode === 'hh');
  if (hasTwelveHourState && !hasMeridiemState) throw new RangeError('h/hh must be used with A/a. Use H/HH for binding values.');
  if (isBindingState && hasMeridiemState) throw new RangeError('A/a are supported only by the display format.');
  return formatPartsData;
}

/**
 * 校验格式配置并从时间 token 推导输入粒度；timestamp 仅允许作为绑定格式。
 * @param formatMsg 显示或绑定格式串，未传时按 day 处理
 * @param isBindingState 是否绑定格式校验
 * @returns day / hour / minute / second：含 s→second、m→minute、H/h→hour，否则 day
 */
export function getDatetimeGranularity(formatMsg?: string, isBindingState = false): 'day' | 'hour' | 'minute' | 'second' {
  if (!formatMsg) return 'day';
  if (formatMsg === 'timestamp') {
    if (!isBindingState) throw new RangeError('timestamp is supported only by valueFormat.');
    return 'day';
  }
  const formatTokensData = compileDatetimeFormat(formatMsg, isBindingState).map(formatPartData => formatPartData.token);
  if (formatTokensData.some(formatTokenCode => formatTokenCode === 's' || formatTokenCode === 'ss')) return 'second';
  if (formatTokensData.some(formatTokenCode => formatTokenCode === 'm' || formatTokenCode === 'mm')) return 'minute';
  if (formatTokensData.some(formatTokenCode => ['H', 'HH', 'h', 'hh'].includes(formatTokenCode ?? ''))) return 'hour';
  return 'day';
}

/**
 * 按格式标记把原生 Date 格式化为字符串或时间戳。
 * @param dateData 待格式化 Date，按本地时区读取各字段；无效日期抛 RangeError
 * @param formatMsg 格式串，默认 yyyy-MM-dd HH:mm:ss；传 'timestamp' 时返回 getTime() 毫秒数
 * @returns 格式化字符串或毫秒时间戳；不修改传入 Date，不做隐式 UTC 转换
 */
export function datetimeFormat(dateData: Date, formatMsg: string = 'yyyy-MM-dd HH:mm:ss'): string | number {
  if (!Number.isFinite(dateData.getTime())) throw new RangeError('Cannot format an invalid Date.');
  if (formatMsg === 'timestamp') return dateData.getTime();
  const dateHourCode = dateData.getHours();
  const formatValuesData: Record<string, string> = {
    yyyy: String(dateData.getFullYear()).padStart(4, '0'),
    M: String(dateData.getMonth() + 1), MM: String(dateData.getMonth() + 1).padStart(2, '0'),
    d: String(dateData.getDate()), dd: String(dateData.getDate()).padStart(2, '0'),
    H: String(dateHourCode), HH: String(dateHourCode).padStart(2, '0'),
    h: String(dateHourCode % 12 || 12), hh: String(dateHourCode % 12 || 12).padStart(2, '0'),
    m: String(dateData.getMinutes()), mm: String(dateData.getMinutes()).padStart(2, '0'),
    s: String(dateData.getSeconds()), ss: String(dateData.getSeconds()).padStart(2, '0'),
    A: dateHourCode < 12 ? 'AM' : 'PM', a: dateHourCode < 12 ? 'am' : 'pm',
  };
  return compileDatetimeFormat(formatMsg).map(formatPartData => formatPartData.token ? formatValuesData[formatPartData.token] : formatPartData.literal).join('');
}

/** 转义格式分隔符，避免把标点当成正则表达式。 */
function escapeFormatLiteral(formatLiteralMsg: string): string {
  return formatLiteralMsg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 严格解析格式化文本：按格式串生成正则提取 token，逐字段赋值再回读校验，拒绝自动进位。
 * @param dateTextMsg 用户输入文本，必须完全匹配格式串
 * @param formatMsg 解析所用格式串
 * @param referenceDateData 参考 Date：格式中缺失的年月日/时分秒取该值；无参考时以本地 1970-01-01 00:00:00 为基准
 * @returns 解析得到的本地 Date；文本不匹配、非法日期（如 2 月 31 日）或 12 小时制越界时返回 null
 */
export function parseDatetimeFormat(dateTextMsg: string, formatMsg: string, referenceDateData?: Date): Date | null {
  const formatPartsData = compileDatetimeFormat(formatMsg);
  const formatTokensData: string[] = [];
  const formatPatternMsg = formatPartsData.map(formatPartData => {
    if (!formatPartData.token) return escapeFormatLiteral(formatPartData.literal ?? '');
    formatTokensData.push(formatPartData.token);
    if (formatPartData.token === 'yyyy') return '(\\d{4})';
    if (formatPartData.token === 'A') return '(AM|PM)';
    if (formatPartData.token === 'a') return '(am|pm)';
    return formatPartData.token.length === 2 ? '(\\d{2})' : '(\\d{1,2})';
  }).join('');
  const dateMatchData = new RegExp(`^${formatPatternMsg}$`).exec(dateTextMsg);
  if (!dateMatchData) return null;
  const datePartsData = new Map(formatTokensData.map((formatTokenCode, formatIndexCode) => [formatTokenCode, dateMatchData[formatIndexCode + 1]]));
  const dateYearCode = Number(datePartsData.get('yyyy') ?? referenceDateData?.getFullYear() ?? 1970);
  const dateMonthCode = Number(datePartsData.get('M') ?? datePartsData.get('MM') ?? (referenceDateData ? referenceDateData.getMonth() + 1 : 1));
  const dateDayCode = Number(datePartsData.get('d') ?? datePartsData.get('dd') ?? referenceDateData?.getDate() ?? 1);
  let dateHourCode = Number(datePartsData.get('H') ?? datePartsData.get('HH') ?? datePartsData.get('h') ?? datePartsData.get('hh') ?? referenceDateData?.getHours() ?? 0);
  const dateMinuteCode = Number(datePartsData.get('m') ?? datePartsData.get('mm') ?? referenceDateData?.getMinutes() ?? 0);
  const dateSecondCode = Number(datePartsData.get('s') ?? datePartsData.get('ss') ?? referenceDateData?.getSeconds() ?? 0);
  if (datePartsData.has('h') || datePartsData.has('hh')) {
    if (dateHourCode < 1 || dateHourCode > 12) return null;
    dateHourCode = dateHourCode % 12 + (String(datePartsData.get('A') ?? datePartsData.get('a')).toLowerCase() === 'pm' ? 12 : 0);
  }
  const parsedDateData = new Date(0);
  parsedDateData.setFullYear(dateYearCode, dateMonthCode - 1, dateDayCode);
  parsedDateData.setHours(dateHourCode, dateMinuteCode, dateSecondCode, 0);
  return parsedDateData.getFullYear() === dateYearCode && parsedDateData.getMonth() === dateMonthCode - 1
    && parsedDateData.getDate() === dateDayCode && parsedDateData.getHours() === dateHourCode
    && parsedDateData.getMinutes() === dateMinuteCode && parsedDateData.getSeconds() === dateSecondCode ? parsedDateData : null;
}
