/**
 * @file RenderQueuePanel.tsx
 * @description 首页右侧渲染队列面板：展示当前置顶任务、进度、后续队列项，并可打开完整队列。
 * @author Lensgcx (GaoCangxiong)
 */
import { ArrowRight } from 'lucide-react';
import { HrsButton } from '@components';
import wideImage from '../../../assets/wide.png';
import { homeQueueData, type HomePreview, type HomeProject } from '../../../homeWorkspaceData';
import widgetStyles from '../../../style/homeWidgets.module.scss';
import { HomeListRow, HomePanelCard, HomeStatusBadge } from '../../common';

export interface RenderQueuePanelProps {
  /** 当前置顶渲染项目，必填 */
  currentProjectData: HomeProject;
  /** 当前渲染进度 0-100，必填 */
  progressCode: number;
  /** 打开项目详情回调，必填 */
  openProjectFn: (previewData: HomePreview) => void;
  /** 打开完整队列弹窗回调，必填 */
  openQueueFn: () => void;
}

/** 渲染队列面板。 */
export function RenderQueuePanel({
  currentProjectData,
  progressCode,
  openProjectFn,
  openQueueFn,
}: RenderQueuePanelProps) {
  const isReadyState = progressCode === 100;
  const activeCountCode = isReadyState ? 2 : 3;
  const bannerImageSrc = currentProjectData.id === 'dune' ? wideImage : currentProjectData.imageSrc;
  const jobSubtitleMsg = isReadyState
    ? 'Complete · ready to export'
    : currentProjectData.id === 'dune'
      ? 'Sampling 18/30 · 0:42 left'
      : `Sampling ${Math.round(progressCode * 0.3)}/30`;

  return (
    <HomePanelCard
      titleMsg="Render queue"
      headerActionNode={
        <strong className="text-xs font-semibold text-[var(--studio-accent)]">
          {activeCountCode} active
        </strong>
      }
    >
      <button
        type="button"
        className="relative block w-full"
        aria-label={currentProjectData.titleMsg}
        onClick={() => openProjectFn(currentProjectData)}
      >
        <img
          src={bannerImageSrc}
          alt=""
          className="aspect-[3/1.12] w-full rounded-[11px] object-cover"
        />
        <HomeStatusBadge
          isReadyState={isReadyState}
          className="absolute left-2 top-2"
        />
      </button>
      <div className="mt-2 flex items-end justify-between gap-1.5 text-xs font-bold">
        <div className="min-w-0">
          {currentProjectData.titleMsg}
          <small className="mt-0.5 block">{jobSubtitleMsg}</small>
        </div>
        <span className="shrink-0 text-[23px] font-medium leading-none">{progressCode}%</span>
      </div>
      <progress
        className={widgetStyles.progress}
        max={100}
        value={progressCode}
        aria-label="Render progress"
      />
      <div className="mt-1 space-y-1">
        {homeQueueData.map((previewData, index) => (
          <HomeListRow
            key={previewData.id}
            imageSrc={previewData.imageSrc}
            titleMsg={previewData.titleMsg}
            subtitleMsg={previewData.infoMsg}
            trailingMsg={index === 0 ? '38%' : 'Up next'}
            selectRowFn={() => openProjectFn(previewData)}
          />
        ))}
      </div>
      <HrsButton
        type="button"
        variant="ghost"
        size="sm"
        className="mt-1.5 min-h-[30px] w-full rounded-[10px] border border-solid border-[var(--studio-line)] bg-[var(--studio-soft)] !font-semibold text-[var(--studio-ink)] hover:bg-[var(--studio-hover)]"
        onClick={openQueueFn}
      >
        Open queue <ArrowRight size={13} aria-hidden />
      </HrsButton>
    </HomePanelCard>
  );
}
