/**
 * @file Discover/ScannerPage/ScannerPage.tsx
 * @title 信号扫描（Scanner）
 *
 * 技术信号扫描页：左栏配置（股票池来源 + 信号模板 + 提交/取消），右栏增量结果。
 * 后端为异步任务（/api/v1/scanner/*），轮询即返回已命中结果，离开页面自动取消。
 * 结果行与扫描分步面板拆分到 ./components，基础件复用 @components。
 */

import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, ScanLine, SquareX } from 'lucide-react';
import { AnimCard, HrsButton, TabNav } from '@components';
import { EmptyState } from '@components/basic/EmptyState';
import { PageHeader } from '@components/layout/PageLayout/PageHeader';
import { useUiLanguage } from '../../../../contexts/UiLanguageContext';
import type { StockRef } from '../../../../types/stock';
import { normalizeStockCode } from '@utils/stock/stockCode';
import { toApiErrorMessage } from '@/api/error/error';
import {
  scannerApi,
  type ScannerPoolSource,
  type ScannerRankingField,
  type ScannerResultRow as ScanHitData,
  type ScannerSignalKey,
  type ScannerStep,
} from '@/api/discover/scanner';
import {
  createWatchlistItem,
  getAllWatchlistItems,
  getWatchlistGroups,
} from '@/api/watchlist/watchlist';
import ScannerResultRow from './components/ScannerResultRow';
import ScannerProgressSteps from './components/ScannerProgressSteps';
import {
  SCAN_POOL_SOURCE_LABEL_CODES,
  SCAN_RANKING_FIELD_LABEL_CODES,
  SCAN_SIGNAL_TEMPLATE_DATA,
  SCAN_TOP_N_OPTIONS,
} from './scannerConfig';

/** 扫描阶段码：idle 配置 / running 轮询中 / finished 结束（结果保留） */
type ScanPhaseCode = 'idle' | 'running' | 'finished';

/** TopN 档位选择：榜单与涨停池共用 */
function ScanTopNSelector({
  topNCount,
  onChangeTopNCountFn,
}: {
  topNCount: number;
  onChangeTopNCountFn: (nextCount: number) => void;
}) {
  const { t } = useUiLanguage();
  return (
    <div className="flex w-full items-center gap-2">
      {SCAN_TOP_N_OPTIONS.map((optionCount) => (
        <HrsButton
          key={optionCount}
          className={`flex-1 ${topNCount === optionCount ? '' : 'bg-subtle'}`}
          size="sm"
          variant={topNCount === optionCount ? 'primary-soft' : 'outline'}
          onClick={() => onChangeTopNCountFn(optionCount)}
        >
          {t('scanner.topN', { n: optionCount })}
        </HrsButton>
      ))}
    </div>
  );
}

/** 信号模板网格：双行结构（文案 + 说明），点击切换选中 */
function ScanSignalTemplateGrid({
  activeSignalCodes,
  onToggleSignalCodeFn,
}: {
  activeSignalCodes: ReadonlySet<ScannerSignalKey>;
  onToggleSignalCodeFn: (signalCode: ScannerSignalKey) => void;
}) {
  const { t } = useUiLanguage();
  return (
    <div className="grid w-full grid-cols-2 gap-4">
      {SCAN_SIGNAL_TEMPLATE_DATA.map((templateData) => {
        const isSignalActiveState = activeSignalCodes.has(templateData.signalCode);
        return (
          <HrsButton
            key={templateData.signalCode}
            className={`h-auto min-h-16 w-full flex-col items-start gap-1 rounded-md px-4 py-3 text-left ${
              isSignalActiveState
                ? 'border-primary bg-primary/10'
                : 'border-subtle bg-subtle hover:border-primary/50'
            }`}
            size="lg"
            variant={isSignalActiveState ? 'primary-soft' : 'outline'}
            onClick={() => onToggleSignalCodeFn(templateData.signalCode)}
          >
            <span className="text-xs font-semibold text-foreground-dim">{t(templateData.labelCode)}</span>
            <span className="text-xs font-normal leading-tight text-foreground-soft">
              {t(templateData.descCode)}
            </span>
          </HrsButton>
        );
      })}
    </div>
  );
}

const ScannerPage: React.FC = () => {
  const { t } = useUiLanguage();

  // 扫描配置
  const [scanPoolSourceCode, setScanPoolSourceCode] = useState<ScannerPoolSource>('watchlist');
  const [scanRankingFieldCode, setScanRankingFieldCode] = useState<ScannerRankingField>('amount');
  const [scanTopNCount, setScanTopNCount] = useState<number>(SCAN_TOP_N_OPTIONS[0]);
  const [activeScanSignalCodes, setActiveScanSignalCodes] = useState<ScannerSignalKey[]>(['ma_golden']);

  // 任务与结果
  const [scanPhaseCode, setScanPhaseCode] = useState<ScanPhaseCode>('idle');
  const [scanTaskIdCode, setScanTaskIdCode] = useState<string | null>(null);
  const [scanProgressPercent, setScanProgressPercent] = useState(0);
  const [scanStatusMsg, setScanStatusMsg] = useState('');
  const [scanPoolStockCount, setScanPoolStockCount] = useState(0);
  const [scannedStockCount, setScannedStockCount] = useState(0);
  const [scanHitData, setScanHitData] = useState<ScanHitData[]>([]);
  const [scanStepData, setScanStepData] = useState<ScannerStep[]>([]);
  const [scanErrorMsg, setScanErrorMsg] = useState<string | null>(null);

  // 自选股池：代码集合由股票数据派生，加自选成功后只更新股票数据
  const [watchlistStockData, setWatchlistStockData] = useState<StockRef[]>([]);
  const [defaultWatchlistGroupCode, setDefaultWatchlistGroupCode] = useState<number | null>(null);
  const watchlistStockCodeSet = useMemo(
    () => new Set(watchlistStockData.map((stockData) => stockData.code)),
    [watchlistStockData],
  );

  // 卸载时按 ref 取消仍在运行的扫描，避免依赖变化触发误取消
  const scanTaskIdRef = useRef<string | null>(null);
  const scanPhaseRef = useRef<ScanPhaseCode>('idle');

  // 扫描选项契约：加载失败时沿用本地兜底常量，不阻断页面使用
  useEffect(() => {
    let isScannerOptionsLoadActiveState = true;
    const loadScannerOptionsFn = async () => {
      try {
        const scannerOptionsData = await scannerApi.getOptions();
        if (!isScannerOptionsLoadActiveState) return;
        if (scannerOptionsData.topNOptions?.length) {
          setScanTopNCount(scannerOptionsData.defaults?.topN ?? scannerOptionsData.topNOptions[0]);
        }
      } catch {
        /* 选项加载失败不阻断页面：沿用本地兜底常量 */
      }
    };
    void loadScannerOptionsFn();
    return () => {
      isScannerOptionsLoadActiveState = false;
    };
  }, []);

  // 加载全部自选分组的个股，去重后作为「自选股」股票池；取首个分组作为加自选目标
  useEffect(() => {
    let isWatchlistLoadActiveState = true;
    const loadWatchlistStockFn = async () => {
      try {
        const watchlistGroupData = await getWatchlistGroups();
        if (!isWatchlistLoadActiveState) return;
        if (watchlistGroupData.length === 0) {
          setDefaultWatchlistGroupCode(null);
          setWatchlistStockData([]);
          return;
        }
        const sortedWatchlistGroups = [...watchlistGroupData].sort(
          (a, b) => a.sortOrder - b.sortOrder || a.id - b.id,
        );
        const groupStockDataArrays = await Promise.all(
          sortedWatchlistGroups.map((groupData) => getAllWatchlistItems(groupData.id).catch(() => [])),
        );
        if (!isWatchlistLoadActiveState) return;
        const uniqueStockDataByCode = new Map<string, StockRef>();
        for (const groupStockData of groupStockDataArrays) {
          for (const stockData of groupStockData) {
            const stockCode = normalizeStockCode(stockData.stockCode);
            if (!stockCode || uniqueStockDataByCode.has(stockCode)) continue;
            uniqueStockDataByCode.set(stockCode, { code: stockCode, name: stockData.stockName ?? '' });
          }
        }
        setDefaultWatchlistGroupCode(sortedWatchlistGroups[0].id);
        setWatchlistStockData([...uniqueStockDataByCode.values()]);
      } catch {
        if (!isWatchlistLoadActiveState) return;
        setDefaultWatchlistGroupCode(null);
        setWatchlistStockData([]);
      }
    };
    void loadWatchlistStockFn();
    return () => {
      isWatchlistLoadActiveState = false;
    };
  }, []);

  // 轮询任务进度与增量结果（递归 setTimeout，绕过 GET 缓存）
  useEffect(() => {
    if (!scanTaskIdCode || scanPhaseCode !== 'running') return undefined;
    let isScanTaskPollActiveState = true;
    let scanPollTimer: ReturnType<typeof setTimeout> | undefined;
    const pollScanTaskFn = async () => {
      try {
        const scanTaskData = await scannerApi.getTask(scanTaskIdCode);
        if (!isScanTaskPollActiveState) return;
        setScanProgressPercent(scanTaskData.progress ?? 0);
        setScanStatusMsg(scanTaskData.message ?? '');
        setScanPoolStockCount(scanTaskData.poolCount ?? 0);
        setScannedStockCount(scanTaskData.scanned ?? 0);
        setScanHitData(scanTaskData.results ?? []);
        setScanStepData(scanTaskData.steps ?? []);
        if (scanTaskData.status === 'completed' || scanTaskData.status === 'failed') {
          scanPhaseRef.current = 'finished';
          if (scanTaskData.status === 'failed') {
            setScanErrorMsg(`${t('scanner.error.failed')}${scanTaskData.error ? `：${scanTaskData.error}` : ''}`);
          }
          setScanPhaseCode('finished');
        } else {
          scanPollTimer = setTimeout(pollScanTaskFn, 2000);
        }
      } catch {
        if (!isScanTaskPollActiveState) return;
        scanPollTimer = setTimeout(pollScanTaskFn, 2000);
      }
    };
    void pollScanTaskFn();
    return () => {
      isScanTaskPollActiveState = false;
      if (scanPollTimer) clearTimeout(scanPollTimer);
    };
  }, [scanTaskIdCode, scanPhaseCode, t]);

  // 离开页面即中止扫描：扫描池可达上百只股票，不中止会在后台跑完
  useEffect(
    () => () => {
      if (scanPhaseRef.current === 'running' && scanTaskIdRef.current) {
        void scannerApi.cancel(scanTaskIdRef.current).catch(() => undefined);
      }
    },
    [],
  );

  const toggleScanSignalCodeFn = useCallback((signalCode: ScannerSignalKey) => {
    setActiveScanSignalCodes((previousCodes) =>
      previousCodes.includes(signalCode)
        ? previousCodes.filter((previousCode) => previousCode !== signalCode)
        : [...previousCodes, signalCode],
    );
  }, []);

  /** 提交扫描任务 */
  const submitScanTaskFn = useCallback(async () => {
    setScanErrorMsg(null);
    if (activeScanSignalCodes.length === 0) {
      setScanErrorMsg(t('scanner.signals.empty'));
      return;
    }
    if (scanPoolSourceCode === 'watchlist' && watchlistStockData.length === 0) {
      setScanErrorMsg(t('scanner.pool.emptyWatchlist'));
      return;
    }
    try {
      const acceptedScanTaskData = await scannerApi.start({
        poolSource: scanPoolSourceCode,
        rankingField: scanRankingFieldCode,
        topN: scanTopNCount,
        signals: activeScanSignalCodes,
        watchlist: scanPoolSourceCode === 'watchlist' ? watchlistStockData : [],
      });
      scanTaskIdRef.current = acceptedScanTaskData.taskId;
      scanPhaseRef.current = 'running';
      setScanTaskIdCode(acceptedScanTaskData.taskId);
      setScanHitData([]);
      setScanStepData([]);
      setScanProgressPercent(0);
      setScanPoolStockCount(0);
      setScannedStockCount(0);
      setScanStatusMsg(t('scanner.progress.preparing'));
      setScanPhaseCode('running');
    } catch (err) {
      setScanErrorMsg(toApiErrorMessage(err));
    }
  }, [activeScanSignalCodes, scanPoolSourceCode, scanRankingFieldCode, scanTopNCount, watchlistStockData, t]);

  /** 取消扫描：后端协作式停止，已命中结果保留并继续轮询至任务结束 */
  const cancelScanTaskFn = useCallback(async () => {
    if (!scanTaskIdCode) return;
    try {
      await scannerApi.cancel(scanTaskIdCode);
    } catch (err) {
      setScanErrorMsg(toApiErrorMessage(err));
    }
  }, [scanTaskIdCode]);

  /** 加自选：写入默认分组；后端 409（分组内已存在）按成功处理 */
  const createScanHitWatchlistFn = useCallback(
    async (scanHitData: ScanHitData) => {
      if (defaultWatchlistGroupCode === null) return;
      const stockCode = normalizeStockCode(scanHitData.code);
      const markStockAsWatchedFn = () =>
        setWatchlistStockData((previousStocks) =>
          previousStocks.some((previousStock) => previousStock.code === stockCode)
            ? previousStocks
            : [...previousStocks, { code: stockCode, name: scanHitData.name }],
        );
      try {
        await createWatchlistItem(defaultWatchlistGroupCode, { stockCode, stockName: scanHitData.name });
        markStockAsWatchedFn();
      } catch (err) {
        const responseStatus = (err as { response?: { status?: number } })?.response?.status;
        if (responseStatus === 409) {
          markStockAsWatchedFn();
          return;
        }
        setScanErrorMsg(toApiErrorMessage(err));
      }
    },
    [defaultWatchlistGroupCode],
  );

  const poolSourceTabData = useMemo(
    () =>
      (Object.keys(SCAN_POOL_SOURCE_LABEL_CODES) as ScannerPoolSource[]).map((sourceCode) => ({
        value: sourceCode,
        label: t(SCAN_POOL_SOURCE_LABEL_CODES[sourceCode]),
      })),
    [t],
  );

  const rankingFieldTabData = useMemo(
    () =>
      (Object.keys(SCAN_RANKING_FIELD_LABEL_CODES) as ScannerRankingField[]).map((fieldCode) => ({
        value: fieldCode,
        label: t(SCAN_RANKING_FIELD_LABEL_CODES[fieldCode]),
      })),
    [t],
  );

  /** 运行中按钮文案：优先后端阶段文案（如「技术信号扫描 30/100」） */
  const scanRunningStatusMsg = scanStatusMsg || t('scanner.progress.preparing');
  const isScanRunningState = scanPhaseCode === 'running';
  const hasScanHitDataState = scanHitData.length > 0;

  return (
    <div className="mx-auto w-full space-y-3">
      <PageHeader title={t('layout.nav.scanner.title')} description={t('layout.nav.scanner.description')} />

      {scanErrorMsg && (
        <div className="rounded-lg border-danger/40 bg-danger/10 px-4 py-2 text-sm text-danger">
          {scanErrorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[clamp(360px,40vw,600px)_minmax(0,1fr)]">
        {/* 左栏：扫描配置 */}
        <div className="space-y-3">
          <AnimCard className="p-4">
            <div className="w-full space-y-3">
              <div className="text-sm font-semibold">{t('scanner.pool.title')}</div>

              <TabNav
                className="w-full"
                tabsClassName="w-full"
                items={poolSourceTabData}
                value={scanPoolSourceCode}
                size="md"
                ariaLabel={t('scanner.pool.title')}
                onChange={(nextSourceCode) => setScanPoolSourceCode(nextSourceCode as ScannerPoolSource)}
              />

              {scanPoolSourceCode === 'watchlist' && (
                <p className="mt-2 w-full text-xs text-foreground-soft">
                  {watchlistStockData.length > 0
                    ? `${t('scanner.pool.watchlistHint')} · ${t('scanner.pool.count', { n: watchlistStockData.length })}`
                    : t('scanner.pool.watchlistHint')}
                </p>
              )}

              {scanPoolSourceCode === 'ranking' && (
                <div className="space-y-3">
                  <TabNav
                    items={rankingFieldTabData}
                    value={scanRankingFieldCode}
                    size="sm"
                    variant="secondary"
                    ariaLabel={t('scanner.rankingField.label')}
                    onChange={(nextFieldCode) => setScanRankingFieldCode(nextFieldCode as ScannerRankingField)}
                  />
                  <ScanTopNSelector topNCount={scanTopNCount} onChangeTopNCountFn={setScanTopNCount} />
                  <p className="w-full text-xs text-foreground-soft">{t('scanner.pool.rankingHint')}</p>
                </div>
              )}

              {scanPoolSourceCode === 'limit_up' && (
                <div className="w-full space-y-3">
                  <ScanTopNSelector topNCount={scanTopNCount} onChangeTopNCountFn={setScanTopNCount} />
                  <p className="w-full text-xs text-foreground-soft">{t('scanner.pool.limitUpHint')}</p>
                </div>
              )}
            </div>
          </AnimCard>

          <AnimCard className="p-4">
            <div className="w-full space-y-4">
              <div className="text-sm font-semibold">{t('scanner.signals.title')}</div>
              <ScanSignalTemplateGrid
                activeSignalCodes={new Set(activeScanSignalCodes)}
                onToggleSignalCodeFn={toggleScanSignalCodeFn}
              />
            </div>
          </AnimCard>

          <div className="space-y-2">
            {isScanRunningState ? (
              <>
                <HrsButton
                  className="w-full"
                  size="lg"
                  variant="primary"
                  loadingText={scanRunningStatusMsg}
                  isLoading
                  isDisabled
                >
                  {scanRunningStatusMsg}
                </HrsButton>
                <HrsButton
                  className="w-full"
                  size="lg"
                  variant="danger-soft"
                  onClick={cancelScanTaskFn}
                >
                  <SquareX className="h-4 w-4" />
                  {t('scanner.cancel')}
                </HrsButton>
              </>
            ) : (
              <HrsButton
                className="w-full"
                size="lg"
                variant="primary"
                isDisabled={activeScanSignalCodes.length === 0}
                onClick={submitScanTaskFn}
              >
                <Play className="h-4 w-4" />
                {scanPhaseCode === 'finished' ? t('scanner.restart') : t('scanner.start')}
              </HrsButton>
            )}
          </div>
        </div>

        {/* 右栏：扫描结果 */}
        <AnimCard className="flex min-h-[320px] flex-col p-4">
          <div className="flex flex-1 flex-col space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">{t('scanner.result.title')}</span>
              <span className="text-xs text-secondary-text">
                {t('scanner.result.count', { n: scanHitData.length })}
                {scannedStockCount > 0 && ` · ${scannedStockCount}/${scanPoolStockCount}`}
                {isScanRunningState && ` · ${scanProgressPercent}%`}
              </span>
            </div>

            {!hasScanHitDataState ? (
              isScanRunningState ? (
                scanStepData.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-text">{scanRunningStatusMsg}</p>
                    <ScannerProgressSteps scanStepData={scanStepData} />
                  </div>
                ) : (
                  <div className="flex flex-1 items-center justify-center">
                    <EmptyState title={scanRunningStatusMsg} icon={<ScanLine className="h-10 w-10" />} />
                  </div>
                )
              ) : (
                <div className="flex flex-1 items-center justify-center">
                  <EmptyState
                    title={t('scanner.result.empty')}
                    description={t('scanner.result.emptyDesc')}
                    icon={<ScanLine className="h-10 w-10" />}
                  />
                </div>
              )
            ) : (
              <div className="space-y-2">
                {scanHitData.map((scanHit, hitOrdinal) => (
                  <ScannerResultRow
                    key={`${scanHit.code}-${scanHit.signals.join('-')}`}
                    scanHitData={scanHit}
                    hitOrdinal={hitOrdinal}
                    isInWatchlistState={watchlistStockCodeSet.has(normalizeStockCode(scanHit.code))}
                    isWatchlistAddAvailableState={defaultWatchlistGroupCode !== null}
                    onCreateWatchlistFn={createScanHitWatchlistFn}
                  />
                ))}
              </div>
            )}
          </div>
        </AnimCard>
      </div>
    </div>
  );
};

export default ScannerPage;
