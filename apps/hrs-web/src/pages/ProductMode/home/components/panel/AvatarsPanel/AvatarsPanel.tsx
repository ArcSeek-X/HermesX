/**
 * @file AvatarsPanel.tsx
 * @description 首页头像面板：展示可选头像、训练入口和一条趋势模板快捷入口。
 * @author Lensgcx (GaoCangxiong)
 */
import { Avatar } from '@heroui/react';
import { Plus } from 'lucide-react';
import { homeAvatarsData, homeTemplatesData, type HomePreview } from '../../../homeWorkspaceData';
import { HomeListRow, HomePanelCard } from '../../common';

export interface AvatarsPanelProps {
  /** 选择头像并回填提示词回调，必填 */
  selectAvatarFn: (avatarNameMsg: string) => void;
  /** 应用模板提示词回调，必填 */
  applyTemplateFn: (templateData: HomePreview) => void;
  /** 打开头像管理弹窗回调，必填 */
  openAvatarsFn: () => void;
}

/** 头像面板。 */
export function AvatarsPanel({
  selectAvatarFn,
  applyTemplateFn,
  openAvatarsFn,
}: AvatarsPanelProps) {
  const trendingTemplateData = homeTemplatesData[0];

  return (
    <HomePanelCard
      titleMsg="Your avatars"
      headerActionNode={
        <button
          type="button"
          className="text-[11px] text-[var(--studio-muted)] transition-colors hover:text-[var(--studio-accent)]"
          onClick={openAvatarsFn}
        >
          View all
        </button>
      }
    >
      <div className="mb-3 flex justify-between gap-1.5">
        {homeAvatarsData.map(avatarData => (
          <button
            type="button"
            key={avatarData.nameMsg}
            className="grid justify-items-center gap-[3px] text-[11px] text-[var(--studio-ink)] transition-colors hover:text-[var(--studio-accent)]"
            onClick={() => selectAvatarFn(avatarData.nameMsg)}
          >
            <Avatar className="size-[clamp(25px,3.15cqw,42px)] rounded-full border border-[var(--studio-line)]">
              <Avatar.Image src={avatarData.imageSrc} alt="" />
              <Avatar.Fallback delayMs={600}>{avatarData.nameMsg.charAt(0)}</Avatar.Fallback>
            </Avatar>
            {avatarData.nameMsg}
          </button>
        ))}
        <button
          type="button"
          className="grid justify-items-center gap-[3px] text-[11px] text-[var(--studio-ink)] transition-colors hover:text-[var(--studio-accent)]"
          onClick={openAvatarsFn}
        >
          <span className="grid size-[clamp(25px,3.15cqw,42px)] place-items-center rounded-full border border-[var(--studio-line)] bg-[var(--studio-soft)]">
            <Plus size={15} aria-hidden />
          </span>
          Train
        </button>
      </div>
      <HomeListRow
        isCardState
        isArrowVisibleState
        className="p-[7px]"
        imageSrc={trendingTemplateData.imageSrc}
        titleMsg="Trending · Night drive"
        subtitleMsg="Template · 12k uses"
        size="sm"
        selectRowFn={() => applyTemplateFn(trendingTemplateData)}
      />
    </HomePanelCard>
  );
}
