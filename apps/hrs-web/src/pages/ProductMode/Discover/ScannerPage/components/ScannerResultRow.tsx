/**
 * @file Discover/ScannerPage/components/ScannerResultRow.tsx
 * @description 信号扫描结果单行：左侧（名称 / 代码）→ 中部（命中信号标签 + 扫描时间）→ 右侧「加自选」。
 *   整行点击跳转个股 K 线页；「加自选」按钮经包裹层阻止冒泡，不触发跳转。
 */

import { useNavigate } from 'react-router-dom';
import { Check, Plus } from 'lucide-react';
import { AnimCard, Chip, HrsButton } from '@components';
import { useUiLanguage } from '../../../../../contexts/UiLanguageContext';
import type { ScannerResultRow as ScanHitData, ScannerSignalKey } from '@/api/discover/scanner';
import { normalizeStockCode, toFullStockSymbol } from '@utils/stock/stockCode';
import { SCAN_SIGNAL_LABEL_CODES } from '../scannerConfig';

export type ScannerResultRowProps = {
  /** 单条命中结果 */
  scanHitData: ScanHitData;
  /** 列表序号，用于入场动画错位延迟 */
  hitOrdinal: number;
  /** 是否已在默认自选分组中（控制「加自选」按钮态） */
  isInWatchlistState: boolean;
  /** 是否存在可写入的分组；无分组时隐藏「加自选」按钮 */
  isWatchlistAddAvailableState: boolean;
  /** 点击「加自选」回调，由页面层写入默认分组 */
  onCreateWatchlistFn: (scanHitData: ScanHitData) => void;
};

/** 整行点击跳转个股 K 线页：统一带 ?stockCode= 直达，数据与展示标签由 K 线页自行加载生成 */
function openStockKlinePageFn(scanHitData: ScanHitData, navigateFn: (path: string) => void) {
  const pureStockCode = normalizeStockCode(scanHitData.code);
  navigateFn(`/stock/kline?stockCode=${encodeURIComponent(pureStockCode)}`);
}

/** 扫描结果行：结果列表中的单条展示单元（视觉对齐参考项目 Scanner 的 resultItem）。 */
function ScannerResultRow({
  scanHitData,
  hitOrdinal,
  isInWatchlistState,
  isWatchlistAddAvailableState,
  onCreateWatchlistFn,
}: ScannerResultRowProps) {
  const { t } = useUiLanguage();
  const navigate = useNavigate();

  return (
    <AnimCard
      className="flex items-center gap-3 p-3 transition-colors hover:border-primary/50"
      ordinal={hitOrdinal}
      tooltip={t('scanner.result.openKline')}
      onClick={() => openStockKlinePageFn(scanHitData, navigate)}
    >
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold leading-tight">{scanHitData.name || scanHitData.code}</div>
        <div className="mt-0.5 text-xs text-muted-text">{toFullStockSymbol(scanHitData.code)}</div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
        {scanHitData.signals.map((signalCode) => (
          <Chip key={signalCode} size="sm" variant="soft">
            {t(SCAN_SIGNAL_LABEL_CODES[signalCode as ScannerSignalKey] ?? 'scanner.result.title')}
          </Chip>
        ))}
        <span className="ml-1 text-[11px] text-muted-text">{scanHitData.scannedAt}</span>
      </div>

      {/* 加自选：包裹层阻止冒泡，避免触发整行跳转（HrsButton 的 onClick 桥接 onPress，不可在其中 stopPropagation） */}
      {isWatchlistAddAvailableState && (
        <div className="shrink-0" onClick={(event) => event.stopPropagation()}>
          <HrsButton
            className={isInWatchlistState ? undefined : 'bg-subtle'}
            size="xs"
            variant={isInWatchlistState ? 'success-soft' : 'outline'}
            isDisabled={isInWatchlistState}
            onClick={() => onCreateWatchlistFn(scanHitData)}
          >
            {isInWatchlistState ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {isInWatchlistState ? t('scanner.result.inWatchlist') : t('scanner.result.addWatchlist')}
          </HrsButton>
        </div>
      )}
    </AnimCard>
  );
}

export default ScannerResultRow;
