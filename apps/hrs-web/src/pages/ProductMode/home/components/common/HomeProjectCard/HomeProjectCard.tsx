/**
 * @file HomeProjectCard.tsx
 * @description 首页项目封面卡片：展示项目图片、渲染状态、时长、标题与说明，并支持渲染中的进度条。
 * @author Lensgcx (GaoCangxiong)
 */
import { cn } from '@utils/cn';
import type { HomeProject } from '../../../homeWorkspaceData';
import { HomeStatusBadge } from '../HomeStatusBadge';

export interface HomeProjectCardProps {
  /** 项目数据，必填 */
  projectData: HomeProject;
  /** 是否已完成渲染，默认 true */
  isReadyState?: boolean;
  /** 当前渲染进度 0-100，仅未完成时展示细进度条，可选 */
  progressCode?: number;
  /** 点击打开项目详情回调，必填 */
  openProjectFn: (projectData: HomeProject) => void;
  /** 追加到卡片根节点的 class，可选 */
  className?: string;
}

/** 项目封面卡片。 */
export function HomeProjectCard({
  projectData,
  isReadyState = true,
  progressCode,
  openProjectFn,
  className,
}: HomeProjectCardProps) {
  const visibleProgressCode = !isReadyState && typeof progressCode === 'number' ? progressCode : undefined;

  return (
    <button
      type="button"
      className={cn(
        'group relative isolate flex min-h-[150px] aspect-[0.72] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#221611] text-left text-white shadow-[0_6px_15px_-8px_#0008]',
        className,
      )}
      onClick={() => openProjectFn(projectData)}
    >
      <img
        src={projectData.imageSrc}
        alt=""
        className="absolute inset-0 size-full object-cover transition-transform duration-[240ms] ease-out group-hover:scale-[1.04]"
      />
      <span
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(180deg,transparent_48%,#090506dd_90%,#080506)]"
      />
      <HomeStatusBadge
        isReadyState={isReadyState}
        className="absolute left-2 top-2 z-10"
      />
      {projectData.durationMsg && (
        <span className="absolute right-2 top-2 z-10 rounded-full bg-[#211813a8] px-1.5 py-[3px] text-[10px] text-white">
          {projectData.durationMsg}
        </span>
      )}
      <span className="absolute bottom-3 left-[11px] right-[9px] z-10 block font-bold [overflow-wrap:anywhere]">
        {visibleProgressCode !== undefined && (
          <span
            aria-hidden
            className="mb-2 block h-0.5 w-full overflow-hidden rounded-full bg-white/25"
          >
            <span
              className="block h-full rounded-full bg-white transition-[width] duration-200"
              style={{ width: `${visibleProgressCode}%` }}
            />
          </span>
        )}
        {projectData.titleMsg}
        <span className="mt-0.5 block text-[0.86em] font-[510] text-[#f5ded5]">
          {projectData.infoMsg}
        </span>
      </span>
    </button>
  );
}
