/**
 * @file HomeWorkspacePanel.tsx
 * @description 首页工作台的辅助弹窗：展示项目详情、模板、队列、点数、头像和团队动态，并复用首页操作。
 * @author Lensgcx (GaoCangxiong)
 */
import { HrsButton, Modal } from '@components';
import {
  HOME_CREDIT_LIMIT, homeActivityData, homeAvatarsData, homeQueueData, homeTemplatesData,
  type HomePreview, type HomeProject,
} from '../../../homeWorkspaceData';
import widgetStyles from '../../../style/homeWidgets.module.scss';
import workspaceStyles from '../../../style/homeWorkspace.module.scss';
import { HomeListRow } from '../../common';

const homePanelTitlesData = {
  projects: 'Projects',
  templates: 'Trending templates',
  queue: 'Render queue',
  usage: 'Pro plan',
  avatars: 'Your avatars',
  activity: 'Team activity',
};

const dialogPrimaryButtonClassName = 'min-h-[34px] justify-self-start rounded-[10px] border-0 bg-[var(--studio-button)] px-3 !font-semibold text-[var(--studio-on-button)] shadow-[0_2px_6px_#0003,inset_0_1px_#fff4] hover:bg-[var(--studio-button)] hover:brightness-110';
const dialogRowClassName = 'rounded-lg p-[7px] hover:bg-[#8882]';

export type HomePanelCode = keyof typeof homePanelTitlesData;
export type HomePanelData = { code: HomePanelCode } | { code: 'detail'; previewData: HomePreview };

export interface HomeWorkspacePanelProps {
  /** 当前打开的弹窗数据，必填 */
  homePanelData: HomePanelData;
  /** 全部项目列表，必填 */
  homeLibraryData: HomeProject[];
  /** 当前置顶项目，必填 */
  currentProjectData: HomeProject;
  /** 当前渲染进度 0-100，必填 */
  progressCode: number;
  /** 当前已用点数，必填 */
  creditsCode: number;
  /** 打开项目详情回调，必填 */
  openHomeProjectFn: (previewData: HomePreview) => void;
  /** 回填提示词回调，必填 */
  updateHomePromptFn: (promptMsg: string, modeCode?: number) => void;
  /** 选择头像回调，必填 */
  selectHomeAvatarFn: (avatarNameMsg: string) => void;
  /** 关闭弹窗回调，必填 */
  closeHomePanelFn: () => void;
  /** 重置演示点数回调，必填 */
  resetHomeCreditsFn: () => void;
}

/** 首页工作台弹窗。 */
export function HomeWorkspacePanel({
  homePanelData,
  homeLibraryData,
  currentProjectData,
  progressCode,
  creditsCode,
  openHomeProjectFn,
  updateHomePromptFn,
  selectHomeAvatarFn,
  closeHomePanelFn,
  resetHomeCreditsFn,
}: HomeWorkspacePanelProps) {
  /** 用统一的列表行显示弹窗里的项目和模板。 */
  function renderHomePreviewRowsFn(previewsData: HomePreview[], activatePreviewFn = openHomeProjectFn) {
    return previewsData.map(previewData => (
      <HomeListRow
        key={previewData.id}
        isArrowVisibleState
        className={dialogRowClassName}
        imageSrc={previewData.imageSrc}
        titleMsg={previewData.titleMsg}
        subtitleMsg={previewData.infoMsg}
        selectRowFn={() => activatePreviewFn(previewData)}
      />
    ));
  }

  /** 根据弹窗类型渲染对应内容。 */
  function renderHomePanelFn() {
    switch (homePanelData.code) {
      case 'detail': {
        const { previewData } = homePanelData;
        return (
          <>
            <img
              className="max-h-[300px] w-full rounded-xl object-cover"
              src={previewData.imageSrc}
              alt=""
            />
            <p>{previewData.promptMsg}</p>
            <HrsButton
              variant="ghost"
              size="sm"
              className={dialogPrimaryButtonClassName}
              onClick={() => updateHomePromptFn(previewData.promptMsg)}
            >
              Reuse prompt
            </HrsButton>
          </>
        );
      }
      case 'templates':
        return renderHomePreviewRowsFn(homeTemplatesData, templateData => updateHomePromptFn(templateData.promptMsg));
      case 'queue':
        return (
          <>
            <progress
              className={widgetStyles.progress}
              max={100}
              value={progressCode}
              aria-label="Queue progress"
            />
            {renderHomePreviewRowsFn([currentProjectData, ...homeQueueData])}
          </>
        );
      case 'usage':
        return (
          <>
            <p>{creditsCode.toLocaleString('en-US')} / {HOME_CREDIT_LIMIT.toLocaleString('en-US')} demo credits</p>
            <HrsButton
              variant="ghost"
              size="sm"
              className={dialogPrimaryButtonClassName}
              onClick={resetHomeCreditsFn}
            >
              Reset demo credits
            </HrsButton>
          </>
        );
      case 'avatars':
        return homeAvatarsData.map(avatarData => (
          <HomeListRow
            key={avatarData.nameMsg}
            isArrowVisibleState
            className={dialogRowClassName}
            imageSrc={avatarData.imageSrc}
            titleMsg={avatarData.nameMsg}
            selectRowFn={() => selectHomeAvatarFn(avatarData.nameMsg)}
          />
        ));
      case 'activity':
        return homeActivityData.map(activityData => (
          <HomeListRow
            key={activityData.textMsg}
            className={dialogRowClassName}
            imageSrc={activityData.avatarSrc}
            titleMsg={activityData.textMsg}
            trailingMsg={activityData.timeMsg}
            selectRowFn={() => openHomeProjectFn(activityData.projectData)}
          />
        ));
      case 'projects':
        return renderHomePreviewRowsFn(homeLibraryData);
    }
  }

  const homePanelTitleMsg = homePanelData.code === 'detail'
    ? homePanelData.previewData.titleMsg
    : homePanelTitlesData[homePanelData.code];

  return (
    <Modal
      dialogClassName={workspaceStyles.dialogScope}
      isOpen
      size="lg"
      onClose={closeHomePanelFn}
    >
      <Modal.Header>
        <Modal.Heading>{homePanelTitleMsg}</Modal.Heading>
      </Modal.Header>
      <Modal.Body>
        <div className="grid gap-2 pb-4" lang="en">{renderHomePanelFn()}</div>
      </Modal.Body>
    </Modal>
  );
}
