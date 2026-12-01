/**
 * 市场总览页：A 股 / 港美 / 日韩三个市场 TAB，统一卡片接口 + 30s 自动刷新。
 * TAB 偏好通过 useCachedState 持久化，路由缓存隐藏时暂停轮询。
 */
import type React from 'react';
import { useCallback, useEffect, useState } from 'react';
import { TabNav } from '@components';
import { AppPage } from '@components/layout/AppPage';
import { PageHeader } from '@components/layout/PageLayout/PageHeader';
import { useUiLanguage } from '../../../../contexts/UiLanguageContext';
import { useKeepAliveContext } from 'keepalive-for-react';
import { MarketBreadthCard, LimitUpDownCard, TotalAmountCard, NorthboundCard, MainFlowCard, StrongestSectorCard } from '@components/indexCard/MarketStatCards';
import IndexCard from '@components/indexCard/IndexCard';
import { useCachedState } from '../../../../hooks/useCachedState';

import {
  fetchMarketCards,
  type MarketCardItem,
  type MarketIndexItem,
  type MarketTabKey,
} from '@/api/market/sectorData';

/** 数据自动刷新间隔：30 秒（与原板块分析页仪表盘行为保持一致） */
const REFRESH_INTERVAL_MS = 30_000;

/** A股指数占位卡片数量（含富时中国A50指数卡片） */
const INDEX_PLACEHOLDER_COUNT = 11;

/** 港美指数占位卡片数量（含费城半导体指数、加拿大 S&P/TSX） */
const GLOBAL_INDEX_PLACEHOLDER_COUNT = 8;

/** 日韩指数占位卡片数量 */
const ASIA_INDEX_PLACEHOLDER_COUNT = 2;

/** 总览页市场 TAB：与后端 market-cards 的入参完全一致 */
type MarketTab = MarketTabKey;

/** 市场 TAB 标签（顺序即展示顺序），label 经 i18n 映射，labelKey 指向 dashboard.tab.* */
const MARKET_TABS: { key: MarketTab; labelKey: 'dashboard.tab.a' | 'dashboard.tab.hkUs' | 'dashboard.tab.jpKr' }[] = [
  { key: 'a', labelKey: 'dashboard.tab.a' },
  { key: 'hk-us', labelKey: 'dashboard.tab.hkUs' },
  { key: 'jp-kr', labelKey: 'dashboard.tab.jpKr' },
];

const PLACEHOLDER_CARD_COUNT: Record<MarketTab, number> = {
  a: INDEX_PLACEHOLDER_COUNT,
  'hk-us': GLOBAL_INDEX_PLACEHOLDER_COUNT,
  'jp-kr': ASIA_INDEX_PLACEHOLDER_COUNT,
};

/** 空数据占位指数：字段全 null，IndexCard 渲染为 '--'（接口未返回时先行渲染占位） */
const EMPTY_INDEX: MarketIndexItem = {
  name: '--',
  code: '',
  price: null,
  changePct: null,
  change: null,
  amount: null,
  high: null,
  low: null,
  prevClose: null,
};

function buildPlaceholderCards(market: MarketTab): MarketCardItem[] {
  return Array.from({ length: PLACEHOLDER_CARD_COUNT[market] }, (_, index) => ({
    cardType: 'index_quote',
    cardKey: `placeholder:${market}:${index}`,
    payload: EMPTY_INDEX,
  }));
}

function renderMarketCard(card: MarketCardItem, ordinal: number) {
  switch (card.cardType) {
    case 'index_quote':
      return <IndexCard key={card.cardKey} index={card.payload} ordinal={ordinal} />;
    case 'market_breadth':
      return (
        <MarketBreadthCard
          key={card.cardKey}
          ordinal={ordinal}
          riseCount={card.payload.riseCount}
          fallCount={card.payload.fallCount}
          flatCount={card.payload.flatCount}
        />
      );
    case 'limit_up_down':
      return (
        <LimitUpDownCard
          key={card.cardKey}
          ordinal={ordinal}
          limitUpCount={card.payload.limitUpCount}
          limitDownCount={card.payload.limitDownCount}
        />
      );
    case 'total_amount':
      return <TotalAmountCard key={card.cardKey} ordinal={ordinal} totalAmount={card.payload.totalAmount} />;
    case 'northbound_flow':
      return <NorthboundCard key={card.cardKey} ordinal={ordinal} data={card.payload} />;
    case 'main_flow':
      return <MainFlowCard key={card.cardKey} ordinal={ordinal} data={card.payload} />;
    case 'strongest_board':
      return <StrongestSectorCard key={card.cardKey} ordinal={ordinal} data={card.payload} />;
    default:
      return null;
  }
}

/**
 * 市场总览主页面组件。
 * 负责：市场 TAB 切换、统一卡片接口加载与 30 秒自动刷新、
 * 占位卡片无感渲染、各 TAB 的统一卡片网格展示。
 */
const StockDashboardPage: React.FC = () => {
  const { t } = useUiLanguage();
  /** 页面活动态（路由缓存）：隐藏时暂停加载与 30 秒轮询，切回即刷新 */
  const { active: isPageActive } = useKeepAliveContext();
  /** 当前页按 market key 缓存的统一卡片列表 */
  const [cardsByMarket, setCardsByMarket] = useState<Record<MarketTab, MarketCardItem[] | null>>({
    a: null,
    'hk-us': null,
    'jp-kr': null,
  });

  /** 当前激活的市场 TAB（L2+L4 缓存：localStorage 持久化用户偏好） */
  const [marketTab, setMarketTab] = useCachedState<MarketTab>(
    'dashboard.marketTab',
    'a',
    { storage: 'local' }
  );

  /** 加载单个市场 TAB 的统一卡片列表 */
  const loadMarketCards = useCallback(async (market: MarketTab) => {
    try {
      const response = await fetchMarketCards(market);
      setCardsByMarket((prev) => ({
        ...prev,
        [market]: response.cards,
      }));
    } catch (err) {
      console.error(`Failed to load stock dashboard market cards: ${market}`, err);
    }
  }, []);

  // 挂载时加载当前 TAB，切换 TAB 时按需加载；之后每 30 秒刷新当前 TAB。
  // 页面被路由缓存隐藏时（isPageActive=false）暂停加载与轮询，切回时重跑本 effect 即刷新。
  useEffect(() => {
    if (!isPageActive) return undefined;
    async function init() {
      await loadMarketCards(marketTab);
    }
    init();
    const timer = setInterval(() => {
      loadMarketCards(marketTab);
    }, REFRESH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [loadMarketCards, marketTab, isPageActive]);

  const currentCards = cardsByMarket[marketTab];
  const displayCards = currentCards && currentCards.length > 0 ? currentCards : buildPlaceholderCards(marketTab);

  return (
    <AppPage>
      <div className="space-y-3">
        <PageHeader title={t('layout.nav.index.title')} description={t('layout.nav.index.description')}/>
        {/* ===== 市场 TAB：A股 / 港美 / 日韩（均接入真实指数数据）===== */}
        <TabNav<MarketTab>
          ariaLabel={t('dashboard.marketSwitch')}
          variant="secondary"
          items={MARKET_TABS.map(({ key, labelKey }) => ({ value: key, label: t(labelKey) }))}
          value={marketTab}
          onChange={setMarketTab}
        />
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3">
          {displayCards.map((card, index) => renderMarketCard(card, index))}
        </div>
      </div>
    </AppPage>
  );
};

export default StockDashboardPage;
