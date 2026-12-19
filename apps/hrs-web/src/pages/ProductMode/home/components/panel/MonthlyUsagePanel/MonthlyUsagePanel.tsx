/**
 * @file MonthlyUsagePanel.tsx
 * @description 首页每月用量面板：展示已用点数、每日用量柱状图与悬停提示，并可打开 Pro plan 面板。
 * @author Lensgcx (GaoCangxiong)
 */
import { useState } from 'react';
import { HOME_CREDIT_LIMIT, homeUsageData } from '../../../homeWorkspaceData';
import widgetStyles from '../../../style/homeWidgets.module.scss';
import { HomePanelCard } from '../../common';

export interface MonthlyUsagePanelProps {
  /** 当前已用点数，必填 */
  creditsCode: number;
  /** 打开 Pro plan 面板回调，必填 */
  openUsageFn: () => void;
}

/** 每月用量面板。 */
export function MonthlyUsagePanel({ creditsCode, openUsageFn }: MonthlyUsagePanelProps) {
  const [homeUsageDayCode, setHomeUsageDayFn] = useState(11);

  return (
    <HomePanelCard
      titleMsg="Monthly usage"
      headerActionNode={
        <button
          type="button"
          className="text-[11px] text-[var(--studio-muted)] transition-colors hover:text-[var(--studio-accent)]"
          onClick={openUsageFn}
        >
          Pro plan
        </button>
      }
    >
      <div className="text-[clamp(29px,3.4cqw,42px)] leading-[1.35] tracking-[-0.06em]">
        {creditsCode.toLocaleString('en-US')}{' '}
        <span className="text-[11px] tracking-normal text-[var(--studio-muted)]">
          / {HOME_CREDIT_LIMIT.toLocaleString('en-US')} credits
        </span>
      </div>
      <div
        className={widgetStyles.bars}
        onMouseLeave={() => setHomeUsageDayFn(11)}
      >
        {homeUsageData.map((dailyCreditsCode, dayIndex) => {
          const dayMsg = dayIndex < 7 ? `Oct ${25 + dayIndex}` : `Nov ${dayIndex - 6}`;
          const isActiveState = dayIndex === homeUsageDayCode;
          return (
            <button
              type="button"
              key={dayMsg}
              style={{ height: `${dailyCreditsCode / 5.5}px` }}
              aria-label={`${dayMsg}, ${dailyCreditsCode} credits`}
              aria-pressed={isActiveState}
              onClick={() => setHomeUsageDayFn(dayIndex)}
              onMouseEnter={() => setHomeUsageDayFn(dayIndex)}
              onFocus={() => setHomeUsageDayFn(dayIndex)}
            >
              {isActiveState && (
                <span className={widgetStyles.barTip}>{dayMsg} · {dailyCreditsCode} cr</span>
              )}
            </button>
          );
        })}
      </div>
      <footer className="mt-1.5 flex justify-between text-[11px] text-[var(--studio-muted)]">
        <span>Oct 25</span>
        <span>Today</span>
      </footer>
    </HomePanelCard>
  );
}
