#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
=============================================================================
generate_index_from_csv.py —— 前端股票自动补全索引生成器
=============================================================================

【这个文件是干嘛的？】
    它是前端搜索框（StockSearch 组件）背后"股票字典"的离线生成工具。
    前端在用户输入股票代码/名称/拼音时，是在一个静态文件
    `apps/hrs-web/public/stocks.index.json` 里做本地模糊匹配的（见
    loadStockIndex / useStockAutoComplete / searchStocks）。这个脚本的作用，
    就是把"各数据源导出的股票列表 CSV"转换成那个静态索引文件。

    也就是说：前端搜索能查到哪些股票，完全取决于这个脚本最后一次生成的
    索引文件里包含哪些股票。数据源过期，前端就查不到新股（如宇树科技）。

【它都做了哪些事？】（数据流向总览）
    1. 选择数据源（Tushare 或 AkShare）。
    2. 读取对应 CSV：把每行（ts_code / symbol / name 等）解析成统一结构。
       - Tushare：按市场读取 data/stock_index_catalog/ 下的
                   stock_list_cn.csv（沪深）、stock_list_bse.csv（北交所）、
                   stock_list_{hk,us}.csv + JP/KR 的 seed 文件；
                   美股做"复用 ticker 去重"。
       - AkShare：读取 logs/stock_basic_*.csv（取最新一份）。
    3. 对每只股票生成索引字段：
       - 名称规范化（去掉 A 股的 XD/XR/DR 除权前缀等）；
       - 用 pypinyin 生成拼音全拼 / 简拼（供拼音搜索）；
       - 生成常见别名（如「贵州茅台」->「茅台」）；
       - 判定市场（CN/HK/US/BSE/JP/KR）并拆出展示代码 displayCode；
       - 上市日期统一规范化为 YYYY-MM-DD，写入第 11 列 listDate；
       - 标记 active=true（当前索引未区分退市/上市状态）。
    4. 压缩成"元组数组"格式（字段顺序由 INDEX_FIELD 约定），大幅减小体积。
    5. 写出到 apps/hrs-web/public/stocks.index.json（--test 时只校验不写盘）。

【输入】
    - Tushare 格式（均位于 data/stock_index_catalog/）：
        - stock_list_cn.csv    沪深 A 股（.SH / .SZ）
        - stock_list_bse.csv   北交所 A 股（.BJ）
        - stock_list_hk.csv / stock_list_us.csv
      （缺失时回退到 scripts/stock_index_catalog/static_markets/ 下的 JP/KR seed 文件）
    - AkShare 格式：logs/stock_basic_*.csv

【输出】
    apps/hrs-web/public/stocks.index.json（压缩元组数组，约 3MB / 3 万条）

【用法】
    python3 scripts/stock_index_catalog/generate_index_from_csv.py              # 默认使用 Tushare
    python3 scripts/stock_index_catalog/generate_index_from_csv.py --source akshare
    python3 scripts/stock_index_catalog/generate_index_from_csv.py --test       # 测试模式：只读取+校验，不写文件

【依赖】
    - pypinyin（必装，否则直接退出，无法生成索引）
    - 注意字段顺序与前端 src/utils/stockIndexSchema.ts 的 INDEX_FIELD 必须保持一致，
      否则前端解压（unpackTuples）会错位。
"""

import argparse
import csv
import json
import re
import sys
import unicodedata
from datetime import datetime
from pathlib import Path
from typing import List, Dict, Any, Optional

# Add the project root (scripts/) to sys.path.
sys.path.insert(0, str(Path(__file__).parent.parent.parent))

try:
    from pypinyin import lazy_pinyin, Style
    PYPINYIN_AVAILABLE = True
except ImportError:
    lazy_pinyin = None
    Style = None
    PYPINYIN_AVAILABLE = False

# 抓取器输出目录（Tushare / baostock），与 fetcher/* 脚本的 OUTPUT_DIR 保持一致。
# 改动时需同步两边；load_tushare_data 也用它判断是否启用 JP/KR seed 回退。
DEFAULT_DATA_DIR = Path(__file__).resolve().parent.parent.parent / "data" / "stock_index_catalog"


def require_pypinyin() -> bool:
    """Ensure pypinyin is available before generating autocomplete assets."""
    if PYPINYIN_AVAILABLE:
        return True

    print("[Error] pypinyin not available; cannot generate stock autocomplete index.")
    print("[Info] Install dependencies with: pip install -r python/analysis-service/requirements.txt")
    return False


def normalize_list_date(value: Optional[str]) -> str:
    """把 CSV 的上市日期统一为前端约定的 ``YYYY-MM-DD``。

    Tushare CSV 是 ``YYYYMMDD``，baostock CSV 是 ``YYYY-MM-DD``。CSV 保留各源
    原始格式（数据留真），索引的第 11 列只输出后者，因此两类 CSV 可自由混用。
    已是目标格式、空值或无法解析的值原样保留，不丢数据。
    """
    text = "" if value is None else str(value).strip()
    if not re.fullmatch(r"\d{8}", text):
        return text
    try:
        return datetime.strptime(text, "%Y%m%d").strftime("%Y-%m-%d")
    except ValueError:
        return text


def load_csv_data(csv_path: Path) -> List[Dict[str, Any]]:
    """
    Load stock data from AkShare format CSV file

    Args:
        csv_path: CSV file path

    Returns:
        List of stock data
    """
    stocks = []

    with open(csv_path, 'r', encoding='utf-8-sig') as f:
        reader = csv.DictReader(f)

        for row in reader:
            ts_code = row['ts_code'].strip()
            symbol = row['symbol'].strip()
            name = row['name'].strip()

            # Skip invalid rows.
            if not ts_code or not symbol or not name:
                continue

            stocks.append({
                'ts_code': ts_code,
                'symbol': symbol,
                'name': name,
                'area': row.get('area', ''),
                'industry': row.get('industry', ''),
                'list_date': row.get('list_date', ''),
            })

    return stocks


def load_tushare_data(data_dir: Path) -> List[Dict[str, Any]]:
    """
    从 Tushare CSV 文件加载多市场股票数据

    Args:
        data_dir: 数据目录路径

    Returns:
        合并后的股票列表
    """
    all_stocks = []
    seed_dir = Path(__file__).parent / 'static_markets'
    use_seed_fallback = data_dir.resolve() == DEFAULT_DATA_DIR.resolve()

    def _csv_path(file_name: str) -> Path:
        """返回输入 CSV 文件路径。"""
        data_path = data_dir / file_name
        if data_path.exists() or not use_seed_fallback:
            return data_path
        return seed_dir / file_name

    # 各市场对应的 CSV 文件。
    # A 股按交易所拆成两份（沪深 CN / 北交所 BSE），文件名与抓取器保持一致。
    # CN/BSE/HK/US 四个文件来自 Tushare 抓取（DEFAULT_DATA_DIR 下）；若该目录里缺失，
    # 会回退到 scripts/stock_index_catalog/static_markets/ 下的 JP/KR seed 文件（见 _csv_path 的
    # use_seed_fallback 逻辑）——所以即便没抓过数据，JP/KR 也能生成，CN/BSE/HK/US 则会被跳过
    # 并打印 Warning（这也是为什么本地缺 CSV 时索引里没有 A 股/港股/美股）。
    market_files = {
        'CN': data_dir / 'stock_list_cn.csv',
        'BSE': data_dir / 'stock_list_bse.csv',
        'HK': data_dir / 'stock_list_hk.csv',
        'US': data_dir / 'stock_list_us.csv',
        'JP': _csv_path('stock_list_jp.csv'),
        'KR': _csv_path('stock_list_kr.csv'),
    }

    for market_name, csv_file in market_files.items():
        if not csv_file.exists():
            print(f"[Warning] 未找到文件：{csv_file}")
            continue

        print(f"  正在读取 {market_name} 市场数据：{csv_file.name}")

        try:
            file_stocks = []
            selected_us_stocks: Dict[str, tuple[Dict[str, Any], int]] = {}
            with open(csv_file, 'r', encoding='utf-8-sig') as f:
                reader = csv.DictReader(f)

                for row in reader:
                    # 传入市场参数以优化判断（对于特殊格式如 DUMMY）
                    parsed = parse_stock_row(row, market_name)
                    if not parsed:
                        continue

                    if market_name == 'US':
                        # Tushare us_basic may include historical rows for a reused ticker.
                        # Keep one deterministic row per ts_code before generating the index.
                        delist_priority = get_us_delist_priority(row)
                        existing = selected_us_stocks.get(parsed['ts_code'])
                        if existing is None or delist_priority > existing[1]:
                            selected_us_stocks[parsed['ts_code']] = (parsed, delist_priority)
                        continue

                    if parsed:
                        all_stocks.append(parsed)
                        file_stocks.append(parsed)

            if market_name == 'US':
                file_stocks = [item for item, _priority in selected_us_stocks.values()]
                all_stocks.extend(file_stocks)

            print(f"    ✓ {market_name} 市场读取完成：{len(file_stocks)} 只股票")

        except Exception as e:
            print(f"    [Error] 读取 {csv_file.name} 失败：{e}")

    return all_stocks


def get_us_delist_priority(row: Dict[str, str]) -> int:
    """
    为复用 ticker 的美股记录生成去重优先级。

    Tushare us_basic 导出的 delist_date 对当前记录并不总是稳定：
    - 空字符串通常表示当前仍在使用的 ticker
    - ``NaT`` 多见于历史记录或日期占位值
    - 实际日期表示明确退市

    因此前置去重时优先选择：
    1. delist_date 为空
    2. delist_date 为 NaT
    3. delist_date 为实际日期

    同优先级时保留 CSV 中最先出现的记录，避免在信息不足时随意切换名称。
    """
    delist_date = (row.get('delist_date') or '').strip()
    if not delist_date:
        return 2
    if delist_date.upper() == 'NAT':
        return 1
    return 0


def load_akshare_data(logs_dir: Path) -> List[Dict[str, Any]]:
    """
    从 AkShare CSV 文件加载股票数据

    Args:
        logs_dir: 日志目录路径

    Returns:
        股票列表

    说明：
        AkShare 这条输入路径保留其原始 name 字段，不额外套用
        Tushare A 股那套 XD / XR / DR 状态前缀修正逻辑。这里的目标是
        复用 AkShare 已输出的展示名，而不是对其做二次归一化。
    """
    csv_files = list(logs_dir.glob("stock_basic_*.csv"))

    if not csv_files:
        print("[Error] 未找到 CSV 文件：logs/stock_basic_*.csv")
        return []

    # 使用最新的 CSV 文件
    csv_file = sorted(csv_files)[-1]
    print(f"  正在读取 AkShare 数据：{csv_file.name}")

    stocks = []
    with open(csv_file, 'r', encoding='utf-8-sig') as f:
        reader = csv.DictReader(f)

        for row in reader:
            ts_code = row['ts_code'].strip()
            symbol = row['symbol'].strip()
            name = row['name'].strip()

            # Skip invalid rows.
            if not ts_code or not symbol or not name:
                continue

            stocks.append({
                'ts_code': ts_code,
                'symbol': symbol,
                'name': name,
                'area': row.get('area', ''),
                'industry': row.get('industry', ''),
                'list_date': row.get('list_date', ''),
            })

    print(f"    ✓ 共读取 {len(stocks)} 只股票")
    return stocks


def generate_pinyin(name: str) -> tuple:
    """
    Generate pinyin for stock name

    Args:
        name: Stock name

    Returns:
        Tuple of (pinyin_full, pinyin_abbr)
    """
    if not PYPINYIN_AVAILABLE:
        raise RuntimeError("pypinyin is required to generate stock autocomplete index")

    try:
        normalized_name = normalize_name_for_pinyin(name)

        # Full pinyin spelling.
        py_full = lazy_pinyin(normalized_name, style=Style.NORMAL)
        pinyin_full = ''.join(py_full)

        # Pinyin abbreviation.
        py_abbr = lazy_pinyin(normalized_name, style=Style.FIRST_LETTER)
        pinyin_abbr = ''.join(py_abbr)

        return (pinyin_full, pinyin_abbr)
    except Exception as e:
        print(f"[Warning] Failed to generate pinyin for {name}: {e}")
        return (None, None)


def normalize_name_for_pinyin(name: str) -> str:
    """
    Normalize stock name to avoid special prefixes and full-width characters polluting pinyin index

    Args:
        name: Original stock name

    Returns:
        Normalized name for pinyin generation
    """
    normalized = unicodedata.normalize('NFKC', name).strip()

    # Strip common A-share prefixes while preserving the core name.
    normalized = re.sub(r'^(?:\*?ST|N)+', '', normalized, flags=re.IGNORECASE)

    return normalized.strip() or unicodedata.normalize('NFKC', name).strip()


def normalize_stock_name_for_index(name: str, market: str) -> str:
    """
    Normalize stock names before writing the long-lived autocomplete index.

    For A-shares (including BSE), ``XD``/``XR``/``DR`` are
    ex-dividend/ex-rights trading-day prefixes. They should not be stored in
    the official static index because they can become stale almost immediately.
    New-stock prefixes such as ``N``/``C`` and risk-warning prefixes such as
    ``ST``/``*ST`` are preserved; they should be refreshed by the next
    stock-list update.
    """
    normalized = unicodedata.normalize('NFKC', str(name or '')).strip()
    if market in {'CN', 'BSE'}:
        normalized = re.sub(r'^(?:XD|XR|DR)\s*', '', normalized, flags=re.IGNORECASE)
    return normalized.strip()


def extract_symbol_from_ts_code(ts_code: str, market: str) -> Optional[str]:
    """
    从 ts_code 提取 displayCode

    - A股：000001.SZ → 000001
    - 港股：00700.HK → 00700
    - 美股：AAPL → AAPL
    - 日股/韩股：7203.T / 005930.KS → 保留后缀，避免与其他市场裸代码冲突

    Args:
        ts_code: TS代码
        market: 市场代码

    Returns:
        displayCode 或 None
    """
    if not ts_code:
        return None

    if market in {'US', 'JP', 'KR'}:
        # 美股常见 class/share 后缀、日韩 Yahoo 后缀都是代码身份的一部分。
        return ts_code

    if '.' in ts_code:
        # A股和港股：去除后缀
        return ts_code.split('.')[0]

    return ts_code


def get_stock_name(row: Dict[str, str], market: str) -> Optional[str]:
    """
    获取股票名称

    - A股/港股/日股/韩股：使用 name 字段
    - 美股：使用 enname 字段（英文名称）

    Args:
        row: CSV 行数据
        market: 市场代码

    Returns:
        股票名称或 None
    """
    if market == 'US':
        # 美股使用英文名称
        name = row.get('enname', '').strip()
        return name if name else None
    else:
        # A股和港股使用中文名称
        name = row.get('name', '').strip()
        name = normalize_stock_name_for_index(name, market)
        return name if name else None


def parse_aliases(row: Dict[str, str]) -> List[str]:
    """Parse optional seed aliases from a CSV row."""
    raw_aliases = (row.get('aliases') or row.get('alias') or '').strip()
    if not raw_aliases:
        return []

    aliases: List[str] = []
    for alias in re.split(r'[|;,，、]+', raw_aliases):
        normalized = unicodedata.normalize('NFKC', alias).strip()
        if normalized and normalized not in aliases:
            aliases.append(normalized)
    return aliases


def parse_stock_row(row: Dict[str, str], preferred_market: Optional[str] = None) -> Optional[Dict[str, Any]]:
    """
    解析单行股票数据

    - 美股 DUMMY 过滤（严格过滤）
    - 空值校验
    - 自动判断市场类型（当无法判断时使用 preferred_market）
    - 返回统一格式的字典

    Args:
        row: CSV 行数据
        preferred_market: 当 ts_code 无法判断市场时使用（如美股 DUMMY 记录）

    Returns:
        解析后的股票字典，无效数据返回 None
    """
    ts_code = row.get('ts_code', '').strip()

    if not ts_code:
        return None

    # 自动判断市场类型
    market = determine_market(ts_code)

    # 如果 ts_code 没有后缀（无法准确判断），且提供了 preferred_market，则使用它
    # 这主要用于处理美股的特殊格式（如 DUMMY 记录）
    if '.' not in ts_code and preferred_market:
        market = preferred_market

    # 美股特殊处理：严格过滤 DUMMY 记录
    if market == 'US':
        enname = row.get('enname', '').strip()
        if not enname or 'DUMMY' in enname.upper():
            return None

    # 获取股票名称
    name = get_stock_name(row, market)
    if not name:
        return None

    # 提取 displayCode
    display_code = extract_symbol_from_ts_code(ts_code, market)
    if not display_code:
        return None

    return {
        'ts_code': ts_code,
        'symbol': display_code,
        'name': name,
        'market': market,
        'aliases': parse_aliases(row),
        # 上市日期：保留 CSV 源格式（Tushare YYYYMMDD / baostock YYYY-MM-DD），
        # 空串表示未知；build_stock_index 统一规范化后写入索引第 11 列。
        'list_date': row.get('list_date', ''),
    }


def determine_market(ts_code: str) -> str:
    """
    Determine market based on code

    Args:
        ts_code: Trading code (e.g., 000001.SZ, AAPL, BRK.B, 7203.T, 005930.KS)

    Returns:
        Market code (CN, HK, US, BSE, JP, KR)
    """
    if '.' in ts_code:
        # 有后缀的情况
        suffix = ts_code.split('.')[1]
        # 检查是否为中国市场后缀
        if suffix in ['SH', 'SZ']:
            return 'CN'
        elif suffix == 'HK':
            return 'HK'
        elif suffix == 'BJ':
            return 'BSE'
        elif suffix == 'T':
            return 'JP'
        elif suffix in ['KS', 'KQ']:
            return 'KR'
        # 有后缀但不是中国市场后缀，检查是否为美股
        # 美股可能有点号后缀（如 BRK.B, GOOG.A, AAPL.U）
        prefix = ts_code.split('.')[0]
        if prefix.isalpha():
            return 'US'
    else:
        # 无后缀的情况
        # 纯字母代码为美股
        if ts_code.isalpha():
            return 'US'

    # 默认为 A股
    return 'CN'


def generate_aliases(name: str, market: str) -> List[str]:
    """
    Generate stock aliases

    Args:
        name: Stock name
        market: Market code

    Returns:
        List of aliases

    说明：别名用于"输入简称也能搜到"，但这里的映射是硬编码的常见股票白名单
    （茅台/腾讯/Apple 等），只覆盖少数知名标的；不在表里的股票就没有别名。
    若要支持更通用的简称匹配，需要换成更智能的派生规则，而非这套静态表。
    """
    aliases = []

    # A股常见别名
    cn_alias_map = {
        '贵州茅台': ['茅台'],
        '中国平安': ['平安'],
        '平安银行': ['平银'],
        '招商银行': ['招行'],
        '五粮液': ['五粮'],
        '宁德时代': ['宁德'],
        '比亚迪': ['比亚'],
        '工商银行': ['工行'],
        '建设银行': ['建行'],
        '农业银行': ['农行'],
        '中国银行': ['中行'],
        '交通银行': ['交行'],
        '兴业银行': ['兴业'],
        '浦发银行': ['浦发'],
        '民生银行': ['民生'],
        '中信证券': ['中信'],
        '东方财富': ['东财'],
        '海康威视': ['海康'],
        '隆基绿能': ['隆基'],
        '中国神华': ['神华'],
        '长江电力': ['长电'],
        '中国石化': ['石化'],
        '中国石油': ['石油'],
    }

    # 港股常见别名
    hk_alias_map = {
        '腾讯控股': ['腾讯', 'Tencent'],
        '阿里巴巴-SW': ['阿里', '阿里巴巴', 'Alibaba'],
        '美团-W': ['美团', 'Meituan'],
        '小米集团-W': ['小米', 'Xiaomi'],
        '京东集团-SW': ['京东', 'JD'],
        '网易-S': ['网易', 'NetEase'],
        '百度集团-SW': ['百度', 'Baidu'],
        '中芯国际': ['中芯', 'SMIC'],
        '中国移动': ['中移动', 'China Mobile'],
        '中国海洋石油': ['中海油', 'CNOOC'],
    }

    # 美股常见别名
    us_alias_map = {
        'Apple Inc.': ['Apple', 'AAPL'],
        'Microsoft Corporation': ['Microsoft', 'MSFT'],
        'Amazon.com, Inc.': ['Amazon', 'AMZN'],
        'Tesla Inc.': ['Tesla', 'TSLA'],
        'Meta Platforms, Inc.': ['Meta', 'Facebook', 'META'],
        'Alphabet Inc.': ['Google', 'Alphabet', 'GOOGL'],
        'NVIDIA Corporation': ['NVIDIA', 'NVDA'],
        'Netflix Inc.': ['Netflix', 'NFLX'],
        'Intel Corporation': ['Intel', 'INTC'],
        'Advanced Micro Devices': ['AMD', 'AMD'],
    }

    # 根据市场选择映射表
    if market == 'CN':
        alias_map = cn_alias_map
    elif market == 'HK':
        alias_map = hk_alias_map
    elif market == 'US':
        alias_map = us_alias_map
    else:
        alias_map = {}

    if name in alias_map:
        aliases.extend(alias_map[name])

    return aliases


def build_stock_index(stocks: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Build the stock index.

    Args:
        stocks: Raw stock rows（已包含 market 字段）

    Returns:
        Stock index entries
    """
        # 把每只原始股票行，转成一条前端索引项（dict）。
    # 这一步是"业务核心"：决定最终索引里每个字段长什么样。
    # 注意：所有股票在这里都被统一标 active=true，索引文件本身不携带
    # 上市/退市状态；list_date 会规范化为 YYYY-MM-DD 写入第 11 列 listDate。
    index = []

    for stock in stocks:
        ts_code = stock['ts_code']
        symbol = stock['symbol']
        name = stock['name']
        market = stock.get('market', 'CN')  # 优先使用已解析的市场，否则从 ts_code 判断

        # 如果没有 market 字段，从 ts_code 判断
        if market == 'CN' and '.' not in ts_code:
            market = determine_market(ts_code)

        # Generate pinyin fields.
        pinyin_full, pinyin_abbr = generate_pinyin(name)

        # Generate aliases.
        aliases = generate_aliases(name, market)
        for alias in stock.get('aliases', []):
            if alias != name and alias not in aliases:
                aliases.append(alias)

        index.append({
            "canonicalCode": ts_code,    # Example: 000001.SZ, AAPL
            "displayCode": symbol,       # Example: 000001, AAPL
            "nameZh": name,
            "pinyinFull": pinyin_full,
            "pinyinAbbr": pinyin_abbr,
            "aliases": aliases,
            "market": market,
            "assetType": "stock",
            "active": True,
            "popularity": 100,
            # 上市日期：来自 CSV 的 list_date 列（Tushare/AkShare/baostock 均有），
            # 统一规范化为 YYYY-MM-DD 后写入第 11 列（下标 10），
            # 前端 INDEX_FIELD.LIST_DATE 对应读取。
            "listDate": normalize_list_date(stock.get('list_date', '')),
        })

    return index


def compress_index(index: List[Dict[str, Any]]) -> List[List]:
    """
    压缩索引为数组格式以减少文件大小

    Args:
        index: 原始索引

    Returns:
        压缩后的索引
    """
    compressed = []
    for item in index:
        compressed.append([
            item["canonicalCode"],
            item["displayCode"],
            item["nameZh"],
            item.get("pinyinFull"),
            item.get("pinyinAbbr"),
            item.get("aliases", []),
            item["market"],
            item["assetType"],
            item["active"],
            item.get("popularity", 0),
            item.get("listDate", ""),  # 第 11 列：上市日期（下标 10）
        ])
    return compressed


def main():
    """主函数"""
    parser = argparse.ArgumentParser(description='从 CSV 生成股票自动补全索引')
    parser.add_argument(
        '--source',
        choices=['tushare', 'akshare'],
        default='tushare',
        help='数据源选择（默认: tushare）'
    )
    parser.add_argument(
        '--test', '-t',
        action='store_true',
        help='测试模式：只验证不写入文件'
    )
    args = parser.parse_args()

    print("=" * 60)
    print("股票索引生成工具（从 CSV）")
    print("=" * 60)
    print(f"数据源：{args.source}")

    # 主流程（见文件顶部总览）：
    #   [1/5] 选择数据源并读取 CSV -> 统一结构的股票列表
    #   [2/5] 逐只生成索引项（名称规范化 + 拼音 + 别名 + 市场 + 展示代码）
    #   [3/5] 压缩成元组数组（减小体积，字段顺序由 INDEX_FIELD 约定）
    #   [4/5] 写出 stocks.index.json（--test 时跳过写盘，只校验）
    #   [5/5] 读取回写文件做校验，并统计各市场数量

    if not require_pypinyin():
        return 1

    # 加载数据
    print("\n[1/5] 读取 CSV 数据...")
    if args.source == 'tushare':
        stocks = load_tushare_data(DEFAULT_DATA_DIR)
    elif args.source == 'akshare':
        logs_dir = Path(__file__).parent.parent.parent / 'logs'
        stocks = load_akshare_data(logs_dir)
    else:
        print(f"[Error] 不支持的数据源：{args.source}")
        return 1

    if not stocks:
        print("[Error] 未加载到任何股票数据")
        return 1

    print(f"      共读取 {len(stocks)} 只股票")

    print("\n[2/5] 生成索引数据...")
    index = build_stock_index(stocks)

    # 输出路径
    output_path = (
        Path(__file__).parent.parent.parent / "apps" / "hrs-web" / "public" / "stocks.index.json"
    )
    output_path.parent.mkdir(parents=True, exist_ok=True)

    print("\n[3/5] 压缩索引数据...")
    compressed = compress_index(index)

    if args.test:
        print("\n[4/5] 测试模式：跳过写入文件")
        print(f"      输出路径：{output_path}")

        # 验证数据
        print("\n[5/5] 验证数据...")
        print(f"      压缩前：{len(index)} 条记录")
        print(f"      压缩后：{len(compressed)} 条记录")

        # 显示前5条示例
        if compressed:
            print("\n      前5条示例：")
            for i, item in enumerate(compressed[:5]):
                print(f"        {i + 1}. {item}")
    else:
        print(f"\n[4/5] 写入文件：{output_path}")
        with open(output_path, 'w', encoding='utf-8') as f:
            f.write('[\n')
            for i, item in enumerate(compressed):
                json.dump(item, f, ensure_ascii=False, separators=(',', ':'))
                if i < len(compressed) - 1:
                    f.write(',\n')
                else:
                    f.write('\n')
            f.write(']\n')

        file_size = output_path.stat().st_size
        print(f"      文件大小：{file_size / 1024:.2f} KB")

        # 验证文件
        print("\n[5/5] 验证文件...")
        with open(output_path, 'r', encoding='utf-8') as f:
            test_data = json.load(f)
            print(f"      验证通过：{len(test_data)} 条记录")

    # 统计信息
    market_stats = {}
    for item in index:
        market = item['market']
        market_stats[market] = market_stats.get(market, 0) + 1

    print(f"\n{'=' * 60}")
    print("生成完成！市场分布：")
    for market, count in sorted(market_stats.items()):
        print(f"  - {market}: {count} 只")
    print(f"{'=' * 60}")

    return 0


if __name__ == "__main__":
    sys.exit(main())
