/**
 * @file TrendingTemplatesPanel.tsx
 * @description 首页热门模板区域：展示模板缩略图、时长、标题说明与回填入口。
 * @author Lensgcx (GaoCangxiong)
 */
import { ArrowRight } from 'lucide-react';
import { HrsButton } from '@components';
import type { HomePreview } from '../../../homeWorkspaceData';
import workspaceStyles from '../../../style/homeWorkspace.module.scss';
import { HomeListRow } from '../../common';

export interface TrendingTemplatesPanelProps {
  /** 模板列表，必填 */
  templatesData: HomePreview[];
  /** 浏览全部模板回调，必填 */
  browseAllFn: () => void;
  /** 应用模板提示词回调，必填 */
  applyTemplateFn: (templateData: HomePreview) => void;
}

/** 热门模板区域。 */
export function TrendingTemplatesPanel({
  templatesData,
  browseAllFn,
  applyTemplateFn,
}: TrendingTemplatesPanelProps) {
  return (
    <section>
      <header className="mb-2.5 flex flex-wrap items-center gap-2">
        <h2 className="text-[clamp(17px,1.7cqw,21px)] font-bold tracking-[-0.035em]">
          Trending templates
        </h2>
        <HrsButton
          variant="ghost"
          size="xxs"
          className="ml-auto h-auto gap-[5px] px-0 text-xs text-[var(--studio-muted)] hover:bg-transparent hover:text-[var(--studio-accent)]"
          onClick={browseAllFn}
        >
          Browse all <ArrowRight size={13} aria-hidden />
        </HrsButton>
      </header>
      <div className={workspaceStyles.cardGrid}>
        {templatesData.map(templateData => (
          <HomeListRow
            key={templateData.id}
            isCardState
            isArrowVisibleState
            imageSrc={templateData.imageSrc}
            titleMsg={templateData.titleMsg}
            subtitleMsg={templateData.infoMsg}
            durationMsg={templateData.durationMsg}
            size="lg"
            selectRowFn={() => applyTemplateFn(templateData)}
          />
        ))}
      </div>
    </section>
  );
}
