/**
 * @file LoginSurface.tsx
 * @description 新登录页的单主题画面，供明暗遮罩共用布局和动画文案。
 * @author Lensgcx (GaoCangxiong)
 */
import type { Ref } from 'react';
import { memo, useSyncExternalStore } from 'react';
import { Sparkles } from 'lucide-react';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import type { ThemeMode } from '@/types/theme';
import { LanguageSwitch } from '@components/layout/HeaderComponents/LanguageSwitch';
import { ThemeToggle } from '@components/theme/ThemeToggle';
import { cn } from '@utils/cn';
import type { LoginPreviewStoryStore } from '../hooks/useLoginPreview';
import { LoginPanel, type LoginPanelState } from './LoginPanel';

/** 登录操作区依赖的登录状态变化较少，记忆化以避免预览区打字动画重渲染表单。 */
const MemoLoginPanel = memo(LoginPanel);

/** 预览区打字文案属性。 */
interface StoryCaptionProps {
  /** 故事文案订阅存储。 */
  story: LoginPreviewStoryStore;
  /** 文案容器引用，用于测量点阵的布局空间。 */
  textAreaRef?: Ref<HTMLDivElement>;
}

/**
 * 渲染预览区的打字文案，独立订阅故事状态，使打字更新只重渲染文案本身。
 * @param props 故事订阅存储与文案容器测量引用。
 * @returns 标题与描述文案容器。
 */
function StoryCaption({ story, textAreaRef }: StoryCaptionProps) {
  /** 界面语言翻译函数，用于产出 AI 回复标识文案。 */
  const { t } = useUiLanguage();
  /** 当前打字动画的文案状态。 */
  const { titleLine, descriptionLine, showAnswer, isTyping } = useSyncExternalStore(story.subscribe, story.getSnapshot);

  return (
    <div
      ref={textAreaRef}
      className="absolute left-[49.7%] top-[18.12%] w-[min(80%,calc(var(--login-unit)*30))] -translate-x-1/2 max-[740px]:left-[7%] max-[740px]:top-[max(calc(var(--login-unit)*3.75),12%)] max-[740px]:w-[86%] max-[740px]:translate-x-0"
    >
      <h2 className="flex h-[1.18em] w-full items-center font-[Urbanist,sans-serif] text-[min(6.88cqw,calc(var(--login-unit)*3.25))] leading-[1.18] font-normal tracking-[-0.014em] whitespace-nowrap max-[740px]:text-[min(7.4cqw,37px)]">
        {titleLine}
        <span
          className={cn('ml-[0.085em] h-[1.04em] w-[0.042em] shrink-0 bg-current', !isTyping && 'motion-safe:animate-[login-caret_1.1s_step-end_infinite]')}
          aria-hidden="true"
        />
      </h2>
      <p className="mt-[clamp(12px,2.1cqh,calc(var(--login-unit)*1.19))] min-h-[1.5em] w-full break-words text-[clamp(12px,2.04cqw,var(--login-unit))] leading-normal tracking-[-0.01em] text-[var(--login-caption)] max-[740px]:mt-1.5 max-[740px]:min-h-[3em] max-[740px]:text-[clamp(12px,3.25cqw,15px)]">
        <span className={cn('mr-[0.55em] inline-flex items-center gap-[0.3em] align-top font-semibold', !showAnswer && 'hidden')}>
          <Sparkles className="size-[1em] fill-current" aria-hidden="true" />
          {t('auth.login.preview.aiBadge')}
        </span>
        {descriptionLine}
      </p>
    </div>
  );
}

/** 单主题画面的展示属性。 */
interface LoginSurfaceProps {
  /** 画面采用的固定主题。 */
  theme: 'light' | 'dark';
  /** 画面是否处于可交互状态；被另一主题完全遮挡时为 false。 */
  interactive: boolean;
  /** 登录操作区的受控状态与回调。 */
  panel: LoginPanelState;
  /** 点阵画布引用。 */
  fieldRef: Ref<HTMLCanvasElement>;
  /** 标题区域引用，用于测量点阵的布局空间。 */
  textAreaRef?: Ref<HTMLDivElement>;
  /** 故事文案订阅存储。 */
  story: LoginPreviewStoryStore;
  /** 主题切换回调，接收循环后的下一模式；装饰画面无需绑定。 */
  onThemeToggle?: (mode: ThemeMode) => void;
}

/**
 * 渲染单一主题的登录布局。局部配色独立于 DOM 根主题，保证两个主题可以同时显示。
 * @param props 画面主题、交互状态、登录操作区状态、故事文案存储、画布及切换交互。
 * @returns 完整的双栏登录画面。
 */
export function LoginSurface({
  theme, interactive, panel, fieldRef, textAreaRef, story, onThemeToggle,
}: LoginSurfaceProps) {
  /** 界面语言翻译函数，用于产出页面文案。 */
  const { t } = useUiLanguage();
  /** 是否采用深色画面配色。 */
  const isDark = theme === 'dark';
  /** 右上角控制按钮的灰色配色。 */
  const secondaryClass = isDark
    ? 'border-[#28282a] bg-[#141415] text-[#fafafa] hover:bg-[#202022]'
    : 'border-[#dadadb] bg-[#e8e8e8] text-[#101012] hover:bg-[#dcdcdc]';
  /** 右上角控制按钮共享的尺寸、圆角与边框。 */
  const controlClass = 'size-[calc(var(--login-unit)*2.5)] min-w-0 rounded-[7px] border p-0 shadow-none! max-[740px]:size-9';
  /** 右上角控制按钮共享的悬停与键盘焦点样式。 */
  const controlStateClass = 'cursor-pointer text-[var(--login-muted)] transition-all duration-200 hover:rotate-12 hover:text-[var(--login-muted)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan/15 focus-visible:ring-offset-0';

  return (
    <div
      className={cn(
        'login-surface relative grid h-full w-full grid-cols-2 overflow-hidden max-[740px]:grid-cols-1 max-[740px]:grid-rows-[var(--login-banner-height)_1fr]',
        isDark
          ? 'bg-[#0b0b0c] text-[#fafafa] [--login-muted:#a2a2a6] [--login-line:#2b2b2d] [--login-caption:#b3b3b5] [--login-copy:#939397] [--login-accent-glow:hsl(222_85%_60%/0.3)] [--login-brand-start:hsl(222_78%_48%)] [--login-brand-end:hsl(235_82%_46%)]'
          : 'bg-[#f1f1f1] text-[#101012] [--login-muted:#555557] [--login-line:#d6d6d7] [--login-caption:#353535] [--login-copy:#656568] [--login-accent-glow:hsl(var(--primary)/0.18)] [--login-brand-start:hsl(222_36%_16%)] [--login-brand-end:hsl(205_88%_48%)]',
        !interactive && 'pointer-events-none',
      )}
      inert={!interactive}
      aria-hidden={!interactive || undefined}
    >

      {/* 左侧区域 */}
      <section
        className={cn(
          'login-surface-banner relative overflow-hidden [container-type:size]',
          isDark
            ? '[background:radial-gradient(ellipse_at_100%_4%,#353535,transparent_68%),radial-gradient(ellipse_at_52%_62%,#222,transparent_70%),#101011]'
            : '[background:radial-gradient(ellipse_at_100%_2%,#bababa,transparent_67%),radial-gradient(ellipse_at_54%_61%,#dbdbdb,transparent_66%),#ededed]',
        )}
        aria-label={t('auth.login.preview.ariaLabel')}
      >
        <canvas
          ref={fieldRef}
          className={cn(
            'absolute inset-0 size-full [mask-image:radial-gradient(ellipse_74%_72%_at_50%_65%,black_34%,#000d_53%,transparent_92%)]',
            isDark ? 'opacity-[0.277]' : 'opacity-[0.32]',
          )}
          aria-hidden="true"
        />
        <StoryCaption story={story} textAreaRef={textAreaRef} />
      </section>

      {/* 右侧区域 */}
      <section className="login-surface-panel relative grid place-items-center">
        <MemoLoginPanel
          theme={theme}
          {...panel}
        />
        <footer className="absolute bottom-[27px] text-[calc(var(--login-unit)*0.8125)] leading-5 text-[var(--login-copy)] max-[740px]:bottom-3.5 max-[740px]:text-[10px] max-[740px]:leading-4">
          {t('auth.login.footer.copyright')}
        </footer>
      </section>

      {/* 右上角操作按钮 */}
      <div className="login-surface-action absolute right-[calc(var(--login-unit)*3)] top-[calc(var(--login-unit)*1.5)] flex items-center gap-[calc(var(--login-unit)*0.75)] max-[1000px]:right-6 max-[740px]:right-4 max-[740px]:top-4 max-[740px]:gap-2">
        <ThemeToggle
          className={cn(
            controlClass,
            secondaryClass,
            controlStateClass,
          )}
          iconClassName="size-[16px]"
          onThemeToggle={onThemeToggle}
        />
        <LanguageSwitch
          className={cn(
            controlClass,
            secondaryClass,
            controlStateClass,
            'inline-flex items-center justify-center',
          )}
        />
      </div>
    </div>
  );
}
