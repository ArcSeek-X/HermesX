/**
 * 股票搜索算法
 *
 * 作用：基于股票索引（StockIndexItem）实现自动补全搜索，支持多种匹配方式：
 * - 精确匹配：代码、名称、拼音、别名
 * - 前缀匹配：代码前缀、名称前缀、拼音前缀
 * - 包含匹配：代码包含、名称包含、拼音包含
 * 对每条命中结果计算匹配评分（越高越相关），并按评分与热度排序返回 Top N 建议项，
 * 另提供高亮渲染（带 HTML 转义，防止 XSS）供搜索结果 UI 使用。
 *
 * 性能：索引约 3 万条，逐条做 6 次规范化代价高且每次搜索都会重复。这里按索引数组
 * 引用缓存一次规范化结果（WeakMap，索引被替换后自动回收），命中判断只做字符串比较，
 * 单次搜索从数万次 normalize 降为一次线性扫描。
 */

import type { StockIndexItem, StockSuggestion } from '../types/stockIndex';
import { normalizeQuery } from './normalizeQuery';
import { MATCH_SCORE, SEARCH_CONFIG } from './stockIndexSchema';

/** 搜索选项 */
export interface SearchOptions {
  /** 返回结果数量上限 */
  limit?: number;
  /** 是否只展示在市股票 */
  activeOnly?: boolean;
}

/** 索引项的规范化字段：搜索时用于比较，避免重复 normalize */
interface NormalizedStockFields {
  canonicalCode: string;
  displayCode: string;
  name: string;
  pinyinFull: string;
  pinyinAbbr: string;
  aliases: string[];
}

/** 索引数组 -> 对应的规范化字段数组；WeakMap 保证索引释放后缓存一并回收 */
const normalizedFieldsCache = new WeakMap<StockIndexItem[], NormalizedStockFields[]>();

/**
 * 取出（或首次构建）整份索引的规范化字段。
 *
 * 只在索引数组引用变化时重建，因此同一份索引用不同关键词搜索时不再重复规范化。
 */
function getNormalizedFields(index: StockIndexItem[]): NormalizedStockFields[] {
  const cachedFields = normalizedFieldsCache.get(index);
  if (cachedFields) return cachedFields;

  const fields = index.map(item => ({
    canonicalCode: normalizeQuery(item.canonicalCode),
    displayCode: normalizeQuery(item.displayCode),
    name: normalizeQuery(item.name),
    pinyinFull: normalizeQuery(item.pinyinFull || ''),
    pinyinAbbr: normalizeQuery(item.pinyinAbbr || ''),
    aliases: item.aliases?.map(alias => normalizeQuery(alias)) ?? [],
  }));
  normalizedFieldsCache.set(index, fields);
  return fields;
}

/**
 * 在股票索引中搜索。
 *
 * @param query - 用户输入的查询
 * @param index - 股票索引
 * @param options - 搜索选项
 * @returns 命中的股票建议列表（已排序、截断到 limit）
 */
export function searchStocks(
  query: string,
  index: StockIndexItem[],
  options: SearchOptions = {}
): StockSuggestion[] {
  const normalizedQuery = normalizeQuery(query);
  if (!normalizedQuery) {
    return [];
  }
  const limit = options.limit || SEARCH_CONFIG.DEFAULT_LIMIT;
  const activeOnly = options.activeOnly !== false;
  const normalizedFields = getNormalizedFields(index);

  // 一次遍历完成「剔除不在市 -> 打分 -> 收集命中」，不再产生 filter/map 中间数组
  const matched: { item: StockIndexItem; fields: NormalizedStockFields; score: number }[] = [];
  for (let itemIndex = 0; itemIndex < index.length; itemIndex++) {
    const item = index[itemIndex];
    if (activeOnly && !item.active) continue;

    const fields = normalizedFields[itemIndex];
    const score = calculateMatchScore(normalizedQuery, fields);
    if (score > 0) matched.push({ item, fields, score });
  }

  // 排序：先按评分降序，评分相同时按热度（popularity）降序
  matched.sort((a, b) => {
    if (a.score !== b.score) return b.score - a.score;
    return (b.item.popularity || 0) - (a.item.popularity || 0);
  });

  // 返回前 N 项，并映射为前端所需的建议结构
  return matched.slice(0, limit).map(({ item, fields, score }) => ({
    canonicalCode: item.canonicalCode,
    displayCode: item.displayCode,
    name: item.name,
    market: item.market,
    matchType: determineMatchType(score),
    matchField: determineMatchField(normalizedQuery, fields),
    score,
  }));
}

/**
 * 计算单条索引项相对查询的匹配评分。
 *
 * 评分规则：
 * - 100：精确匹配 canonical code
 * - 99 ：精确匹配 display code
 * - 98 ：精确匹配中文名称
 * - 97 ：精确匹配别名
 * - 96 ：精确匹配拼音缩写
 * - 80-89：前缀匹配（越高越优先）
 * - 60-69：包含匹配
 * - 0  ：不匹配
 */
function calculateMatchScore(query: string, fields: NormalizedStockFields): number {
  let score = 0;

  // 1. 精确匹配（96-100 分），按字段优先级取最高分
  if (query === fields.canonicalCode) return 100;
  if (query === fields.displayCode) return 99;
  if (query === fields.name) return 98;
  if (fields.aliases.some(alias => alias === query)) return 97;
  if (query === fields.pinyinAbbr) return 96;

  // 2. 前缀匹配（77-80 分），用 Math.max 叠加避免后续包含匹配覆盖高分
  if (fields.displayCode.startsWith(query)) score = Math.max(score, 80);
  if (fields.name.startsWith(query)) score = Math.max(score, 79);
  if (fields.pinyinAbbr.startsWith(query)) score = Math.max(score, 78);
  if (fields.aliases.some(alias => alias.startsWith(query))) score = Math.max(score, 77);

  // 3. 包含匹配（57-60 分）
  if (fields.displayCode.includes(query)) score = Math.max(score, 60);
  if (fields.name.includes(query)) score = Math.max(score, 59);
  if (fields.pinyinFull.includes(query)) score = Math.max(score, 58);
  if (fields.aliases.some(alias => alias.includes(query))) score = Math.max(score, 57);

  return score;
}

/**
 * 根据评分判断匹配类型（exact / prefix / contains / fuzzy）。
 * 阈值取自 MATCH_SCORE 常量。
 */
function determineMatchType(score: number): 'exact' | 'prefix' | 'contains' | 'fuzzy' {
  if (score >= MATCH_SCORE.EXACT_MIN) return 'exact';
  if (score >= MATCH_SCORE.PREFIX_MIN) return 'prefix';
  if (score >= MATCH_SCORE.CONTAINS_MIN) return 'contains';
  return 'fuzzy';
}

/**
 * 判断匹配命中的字段（code / name / pinyin / alias），用于结果展示“按哪类字段匹配”。
 */
function determineMatchField(
  query: string,
  fields: NormalizedStockFields
): 'code' | 'name' | 'pinyin' | 'alias' {
  if (fields.canonicalCode.includes(query) || fields.displayCode.includes(query)) {
    return 'code';
  }
  if (fields.name.includes(query)) return 'name';
  if (fields.pinyinFull.includes(query) || fields.pinyinAbbr.includes(query)) {
    return 'pinyin';
  }
  if (fields.aliases.some(alias => alias.includes(query))) return 'alias';
  return 'name';
}

/**
 * 转义 HTML 特殊字符，防止注入（用于高亮渲染前的文本片段）。
 */
function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * 在文本中高亮命中片段。
 *
 * @param text - 原始文本
 * @param query - 查询字符串
 * @returns 经过 HTML 转义、并用安全 <mark> 标签包裹命中片段的 HTML 字符串
 */
export function highlightMatch(text: string, query: string): string {
  const normalizedQuery = normalizeQuery(query);
  if (!normalizedQuery) return escapeHtml(text);

  const index = text.toLowerCase().indexOf(normalizedQuery);
  if (index === -1) return escapeHtml(text);

  const before = text.substring(0, index);
  const match = text.substring(index, index + normalizedQuery.length);
  const after = text.substring(index + normalizedQuery.length);

  // 返回各转义片段，命中部分用安全 <mark> 包裹
  return `${escapeHtml(before)}<mark>${escapeHtml(match)}</mark>${escapeHtml(after)}`;
}
