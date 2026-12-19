/**
 * @file TeamActivityPanel.tsx
 * @description 首页团队动态面板：展示成员近期操作，并支持跳转到对应项目或完整动态列表。
 * @author Lensgcx (GaoCangxiong)
 */
import { homeActivityData, type HomePreview } from '../../../homeWorkspaceData';
import { HomeListRow, HomePanelCard } from '../../common';

export interface TeamActivityPanelProps {
  /** 打开动态关联项目回调，必填 */
  openProjectFn: (previewData: HomePreview) => void;
  /** 打开完整动态弹窗回调，必填 */
  openActivityFn: () => void;
}

/** 团队动态面板。 */
export function TeamActivityPanel({ openProjectFn, openActivityFn }: TeamActivityPanelProps) {
  return (
    <HomePanelCard
      titleMsg="Team activity"
      headerActionNode={
        <button
          type="button"
          className="text-[11px] text-[var(--studio-muted)] transition-colors hover:text-[var(--studio-accent)]"
          onClick={openActivityFn}
        >
          See all
        </button>
      }
    >
      {homeActivityData.map(activityData => (
        <HomeListRow
          key={activityData.textMsg}
          isRoundState
          imageSrc={activityData.avatarSrc}
          titleMsg={activityData.textMsg}
          trailingMsg={activityData.timeMsg}
          size="xs"
          selectRowFn={() => openProjectFn(activityData.projectData)}
        />
      ))}
    </HomePanelCard>
  );
}
