/**
 * @file HomePage.tsx
 * @description 首页工作台入口：先展示提示词输入区与快捷模式，提交后展开最近项目、热门模板和右侧信息面板，并编排本地渲染演示。
 * @author Lensgcx (GaoCangxiong)
 */
import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AppPage } from '@components/layout/AppPage';
import { cn } from '@utils/cn';
import {
  EntryCard,
  HomeAiComposer,
  type HomeAiComposerHandle,
  type HomePromptSubmission,
} from './home/components/common';
import {
  AvatarsPanel,
  HomeWorkspacePanel,
  MonthlyUsagePanel,
  RecentProjectsPanel,
  RenderQueuePanel,
  TeamActivityPanel,
  TrendingTemplatesPanel,
  type HomePanelCode,
  type HomePanelData,
} from './home/components/panel';
import {
  HOME_CREDIT_LIMIT, HOME_INITIAL_CREDITS, HOME_RENDER_COST,
  homeProjectsData, homeShortcutsData, homeTemplatesData,
  type HomePreview, type HomeProject, type HomeProjectTabCode,
} from './home/homeWorkspaceData';
import workspaceStyles from './home/style/homeWorkspace.module.scss';

/** 渲染预览持续约 9 秒，与本地演示节奏一致。 */
const HOME_RENDER_DURATION_MS = 9000;

interface HomeRenderData {
  /** 本次提交生成的项目 */
  projectData: HomeProject;
  /** 提交时刻，用于按经过时间计算进度 */
  startedAt: number;
}

/** 首页 Lumora 工作台。 */
export default function HomePage() {
  const isMotionReducedState = useReducedMotion();
  const [promptMsg, setPromptFn] = useState('');
  const [homeModeCode, setHomeModeFn] = useState(0);
  const [isWorkspaceVisibleState, setWorkspaceVisibleFn] = useState(false);
  const [homeProjectTabCode, setHomeProjectTabFn] = useState<HomeProjectTabCode>('All');
  const [homeRenderData, setHomeRenderFn] = useState<HomeRenderData>();
  const [homeCreatedData, setHomeCreatedFn] = useState<HomeProject[]>([]);
  const [homeProgressCode, setHomeProgressFn] = useState(62);
  const [homeCreditsCode, setHomeCreditsFn] = useState(HOME_INITIAL_CREDITS);
  const [homePanelData, setHomePanelFn] = useState<HomePanelData>();
  const [homeFeedbackMsg, setHomeFeedbackFn] = useState('');
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const promptFocusFrameRef = useRef(0);
  const homeComposerRef = useRef<HomeAiComposerHandle>(null);

  const homeProjectData = homeRenderData?.projectData ?? homeCreatedData[0] ?? homeProjectsData[0];
  const homeLibraryData = [...homeCreatedData, ...homeProjectsData];
  const homeVisibleProjectsData = homeLibraryData
    .filter(projectData => homeProjectTabCode === 'All' || projectData.kindCode === homeProjectTabCode)
    .slice(0, 4);

  /** 进度按经过时间计算，切页卸载时取消定时器。 */
  useEffect(() => {
    if (!homeRenderData) return;
    const timerCode = window.setInterval(() => {
      const progressCode = Math.min(
        100,
        Math.floor((performance.now() - homeRenderData.startedAt) / HOME_RENDER_DURATION_MS * 100),
      );
      setHomeProgressFn(progressCode);
      if (progressCode === 100) {
        setHomeCreatedFn(previousData => [homeRenderData.projectData, ...previousData]);
        setHomeRenderFn(undefined);
        setHomeFeedbackFn('Preview ready');
      }
    }, 120);
    return () => window.clearInterval(timerCode);
  }, [homeRenderData]);

  useEffect(() => () => window.cancelAnimationFrame(promptFocusFrameRef.current), []);

  /** 展开工作区并启动本地模拟任务，首次提交与后续提交共用入口。 */
  function submitHomePromptFn(submissionData: HomePromptSubmission) {
    if (homeRenderData) return;
    if (homeCreditsCode + HOME_RENDER_COST > HOME_CREDIT_LIMIT) {
      setHomeFeedbackFn('Demo credit limit reached. Reset credits in Pro plan.');
      return;
    }
    const sampleProjectData = homeProjectsData[/desert|astronaut|dune/i.test(submissionData.promptMsg)
      ? 0
      : submissionData.modeCode === 2
        ? 2
        : submissionData.modeCode === 3
          ? 3
          : 1];
    const projectData: HomeProject = {
      id: `preview-${homeCreatedData.length + 1}`,
      titleMsg: submissionData.promptMsg.split(/\s+/).slice(0, 5).join(' '),
      imageSrc: submissionData.referenceImageSrc || sampleProjectData.imageSrc,
      kindCode: submissionData.modeCode === 2 ? 'Avatars' : 'Videos',
      infoMsg: 'Preview · just now',
      durationMsg: `0:${submissionData.durationMsg.split(' ')[0].padStart(2, '0')}`,
      promptMsg: submissionData.promptMsg,
    };
    setHomeCreditsFn(previousCode => previousCode + HOME_RENDER_COST);
    setHomeProgressFn(0);
    setHomeRenderFn({ projectData, startedAt: performance.now() });
    setWorkspaceVisibleFn(true);
    setHomeProjectTabFn('All');
    setHomeFeedbackFn('Demo render started');
  }

  /** 从列表回填提示词，在弹窗卸载后恢复输入焦点。 */
  function updateHomePromptFn(nextPromptMsg: string, modeCode = 0) {
    setHomePanelFn(undefined);
    setPromptFn(nextPromptMsg);
    setHomeModeFn(modeCode);
    window.cancelAnimationFrame(promptFocusFrameRef.current);
    promptFocusFrameRef.current = window.requestAnimationFrame(() => promptRef.current?.focus());
  }

  /** 选用头像时切到头像提示词模式。 */
  function selectHomeAvatarFn(avatarNameMsg: string) {
    updateHomePromptFn(`${avatarNameMsg} speaks directly to the camera, soft studio lighting`, 2);
  }

  /** 切换快捷模式；图生视频和配音模式同时打开附件选择器。 */
  function selectHomeShortcutFn(modeCode: number) {
    setHomeModeFn(modeCode);
    if (modeCode === 1 || modeCode === 3) {
      homeComposerRef.current?.openHomeAttachmentFn(modeCode);
      return;
    }
    promptRef.current?.focus();
  }

  /** 打开首页的资料和演示面板。 */
  function openHomePanelFn(panelCode: HomePanelCode) {
    setHomePanelFn({ code: panelCode });
  }

  /** 展示项目详情，支持回填提示词。 */
  function openHomeProjectFn(previewData: HomePreview) {
    setHomePanelFn({ code: 'detail', previewData });
  }

  /** 关闭当前弹窗。 */
  function closeHomePanelFn() {
    setHomePanelFn(undefined);
  }

  /** 重置演示点数并给出反馈。 */
  function resetHomeCreditsFn() {
    setHomeCreditsFn(HOME_INITIAL_CREDITS);
    setHomeFeedbackFn('Demo credits reset');
  }

  const revealStartData = isMotionReducedState ? false : { opacity: 0, y: 14, filter: 'blur(6px)' };
  const revealEndData = { opacity: 1, y: 0, filter: 'blur(0px)' };

  return (
    <AppPage fill className="lumora-home">
      <section
        className={cn(workspaceStyles.workspace, 'group/workspace')}
        data-expanded={isWorkspaceVisibleState}
        lang="en"
        aria-label="Lumora Studio"
      >
        {/* <div className={workspaceStyles.backdrop} aria-hidden>
          <HermesAmbient />
        </div> */}
        <div className={workspaceStyles.layout}>
          <div className={workspaceStyles.main}>
            <motion.div
              className={workspaceStyles.hero}
              layout={isMotionReducedState ? false : 'position'}
              transition={{ layout: { duration: 0.46 } }}
            >
              {/* 区域 1/9：问候语与主标题 */}
              <motion.div
                initial={revealStartData}
                animate={revealEndData}
                transition={{ duration: 0.5 }}
              >
                <p className="inline-flex w-fit items-center gap-2 rounded-full border border-[var(--studio-line)] bg-[var(--studio-surface)] px-[11px] py-1.5 text-xs font-semibold text-[var(--studio-ink)] shadow-[var(--studio-shadow)]">
                  <span className="inline-block size-1.5 shrink-0 rounded-full bg-[#ff723d]" />
                  Good evening, Imran
                </p>
                <h1 className={workspaceStyles.heroTitle}>What will you<br />create today?</h1>
              </motion.div>

              {/* 区域 2/9：AI 提示词输入区 */}
              <motion.div
                initial={revealStartData}
                animate={revealEndData}
                transition={{ duration: 0.5, delay: 0.12 }}
              >
                <HomeAiComposer
                  ref={homeComposerRef}
                  promptMsg={promptMsg}
                  homeModeCode={homeModeCode}
                  promptRef={promptRef}
                  isRenderingState={Boolean(homeRenderData)}
                  changePromptFn={setPromptFn}
                  submitHomePromptFn={submitHomePromptFn}
                />
              </motion.div>

              {/* 区域 3/9：四个快捷模式卡片 */}
              <motion.div
                initial={revealStartData}
                animate={revealEndData}
                transition={{ duration: 0.5, delay: 0.18 }}
              >
                <div className={cn(workspaceStyles.cardGrid, 'mt-3.5')}>
                  {homeShortcutsData.map((shortcutData, modeCode) => (
                    <EntryCard
                      key={shortcutData.titleMsg}
                      leftSlotNode={shortcutData.Icon ? <shortcutData.Icon /> : undefined}
                      title={shortcutData.titleMsg}
                      description={shortcutData.descriptionMsg}
                      isActived={homeModeCode === modeCode}
                      onClick={() => selectHomeShortcutFn(modeCode)}
                    />
                  ))}
                </div>
              </motion.div>
              <p className="mt-[7px] text-xs text-[var(--studio-muted)] empty:m-0" role="status">
                {homeFeedbackMsg}
              </p>
            </motion.div>

            {isWorkspaceVisibleState && (
              <>
                <motion.div
                  className="mt-[18px]"
                  initial={revealStartData}
                  animate={revealEndData}
                  transition={{ duration: 0.43, delay: 0.26 }}
                >
                  {/* 区域 4/9：最近项目 */}
                  <RecentProjectsPanel
                    projectsData={homeVisibleProjectsData}
                    projectTabCode={homeProjectTabCode}
                    currentProjectCode={homeProjectData.id}
                    progressCode={homeProgressCode}
                    changeProjectTabFn={setHomeProjectTabFn}
                    openProjectsFn={() => openHomePanelFn('projects')}
                    openProjectFn={openHomeProjectFn}
                  />
                </motion.div>
                <motion.div
                  className="mt-[18px]"
                  initial={revealStartData}
                  animate={revealEndData}
                  transition={{ duration: 0.43, delay: 0.42 }}
                >
                  {/* 区域 5/9：热门模板 */}
                  <TrendingTemplatesPanel
                    templatesData={homeTemplatesData}
                    browseAllFn={() => openHomePanelFn('templates')}
                    applyTemplateFn={templateData => updateHomePromptFn(templateData.promptMsg)}
                  />
                </motion.div>
              </>
            )}
          </div>

          {isWorkspaceVisibleState && (
            <motion.aside
              className={workspaceStyles.rail}
              aria-label="Workspace overview"
              initial={revealStartData}
              animate={revealEndData}
              transition={{ duration: 0.43, delay: 0.16 }}
            >
              {/* 区域 6/9：渲染队列 */}
              <RenderQueuePanel
                currentProjectData={homeProjectData}
                progressCode={homeProgressCode}
                openProjectFn={openHomeProjectFn}
                openQueueFn={() => openHomePanelFn('queue')}
              />
              {/* 区域 7/9：每月用量 */}
              <MonthlyUsagePanel
                creditsCode={homeCreditsCode}
                openUsageFn={() => openHomePanelFn('usage')}
              />
              {/* 区域 8/9：头像与趋势模板 */}
              <AvatarsPanel
                selectAvatarFn={selectHomeAvatarFn}
                applyTemplateFn={templateData => updateHomePromptFn(templateData.promptMsg)}
                openAvatarsFn={() => openHomePanelFn('avatars')}
              />
              {/* 区域 9/9：团队动态 */}
              <TeamActivityPanel
                openProjectFn={openHomeProjectFn}
                openActivityFn={() => openHomePanelFn('activity')}
              />
            </motion.aside>
          )}
        </div>
      </section>

      {homePanelData && (
        <HomeWorkspacePanel
          homePanelData={homePanelData}
          homeLibraryData={homeLibraryData}
          currentProjectData={homeProjectData}
          progressCode={homeProgressCode}
          creditsCode={homeCreditsCode}
          openHomeProjectFn={openHomeProjectFn}
          updateHomePromptFn={updateHomePromptFn}
          selectHomeAvatarFn={selectHomeAvatarFn}
          closeHomePanelFn={closeHomePanelFn}
          resetHomeCreditsFn={resetHomeCreditsFn}
        />
      )}
    </AppPage>
  );
}
