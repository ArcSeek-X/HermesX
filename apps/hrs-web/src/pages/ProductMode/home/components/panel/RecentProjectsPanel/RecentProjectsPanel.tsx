/**
 * @file RecentProjectsPanel.tsx
 * @description 首页最近项目区域：提供分类筛选、查看全部入口和项目卡片网格。
 * @author Lensgcx (GaoCangxiong)
 */
import { ArrowRight } from 'lucide-react';
import { HrsButton, TabNav } from '@components';
import {
  homeProjectTabsData,
  type HomePreview,
  type HomeProject,
  type HomeProjectTabCode,
} from '../../../homeWorkspaceData';
import workspaceStyles from '../../../style/homeWorkspace.module.scss';
import { HomeProjectCard } from '../../common';

const homeProjectTabItemsData = homeProjectTabsData.map(tabCode => ({ value: tabCode, label: tabCode }));

export interface RecentProjectsPanelProps {
  /** 当前筛选后的可见项目，必填 */
  projectsData: HomeProject[];
  /** 当前选中的分类 tab，必填 */
  projectTabCode: HomeProjectTabCode;
  /** 当前置顶项目标识，用于计算 Ready 状态，必填 */
  currentProjectCode: string;
  /** 当前渲染进度 0-100，必填 */
  progressCode: number;
  /** 切换分类 tab 回调，必填 */
  changeProjectTabFn: (tabCode: HomeProjectTabCode) => void;
  /** 查看全部项目回调，必填 */
  openProjectsFn: () => void;
  /** 打开项目详情回调，必填 */
  openProjectFn: (projectData: HomePreview) => void;
}

/** 最近项目区域。 */
export function RecentProjectsPanel({
  projectsData,
  projectTabCode,
  currentProjectCode,
  progressCode,
  changeProjectTabFn,
  openProjectsFn,
  openProjectFn,
}: RecentProjectsPanelProps) {
  return (
    <section>
      <header className="mb-2.5 flex flex-wrap items-center gap-2">
        <h2 className="text-[clamp(17px,1.7cqw,21px)] font-bold tracking-[-0.035em]">
          Recent projects
        </h2>
        <TabNav
          items={homeProjectTabItemsData}
          value={projectTabCode}
          size="xs"
          ariaLabel="Project filter"
          onChange={changeProjectTabFn}
        />
        <HrsButton
          variant="ghost"
          size="xxs"
          className="ml-auto h-auto gap-[5px] px-0 text-xs text-[var(--studio-muted)] hover:bg-transparent hover:text-[var(--studio-accent)]"
          onClick={openProjectsFn}
        >
          View all <ArrowRight size={13} aria-hidden />
        </HrsButton>
      </header>
      <div className={workspaceStyles.cardGrid}>
        {projectsData.map(projectData => {
          const isProjectReadyState = projectData.id !== currentProjectCode || progressCode === 100;
          return (
            <HomeProjectCard
              key={projectData.id}
              projectData={projectData}
              isReadyState={isProjectReadyState}
              progressCode={projectData.id === currentProjectCode ? progressCode : undefined}
              openProjectFn={openProjectFn}
            />
          );
        })}
      </div>
    </section>
  );
}
