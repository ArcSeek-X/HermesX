/**
 * hooks 统一出口（barrel file）。
 * 在其它模块中可通过 `import { useAuth, useSystemConfig } from '../hooks'` 集中引入，
 * 避免散落的相对路径 import，便于后续重构目录结构。
 */
export { useAuth } from './common/useAuth';
export { useCachedState } from './common/useCachedState';
export { useDashboardLifecycle } from './pages/Dashboard/useDashboardLifecycle';
export { useHomeDashboardState } from './pages/Dashboard/useHomeDashboardState';
export { usePreferenceStorage } from './common/usePreferenceStorage';
export { useRunFlowSnapshot } from './useRunFlowSnapshot';
export { useStockIndex } from './useStockIndex';
export { useSystemConfig } from './pages/System/useSystemConfig';
export { useTaskStream } from './useTaskStream';
export { usePortfolioSignals } from './pages/Portfolio/usePortfolioSignals';
export { useAccountView, ACCOUNT_MARKET_OPTIONS } from './pages/Portfolio/useAccountView';
export { useStockMetricView } from './pages/Stock/useStockMetricView';
export type { UseStockMetricViewResult } from './pages/Stock/useStockMetricView';
export type { AccountDraft, PendingAccountRemoval, UseAccountViewResult } from './pages/Portfolio/useAccountView';
