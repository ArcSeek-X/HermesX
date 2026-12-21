/**
 * @file LoginSurface.tsx
 * @description 新登录页的单主题画面，供明暗遮罩共用布局和动画文案。
 * @author Lensgcx (GaoCangxiong)
 */
import type { Ref } from 'react';
import { Moon, Sparkles, Sun } from 'lucide-react';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { HrsButton } from '@components/basic/HrsButton';
import { cn } from '@utils/cn';

/** 单主题画面的展示属性。 */
interface LoginSurfaceProps {
  /** 画面采用的固定主题。 */
  theme: 'light' | 'dark';
  /** 点阵画布引用。 */
  fieldRef: Ref<HTMLCanvasElement>;
  /** 标题区域引用，用于测量点阵的布局空间。 */
  storyRef?: Ref<HTMLDivElement>;
  /** 当前打字动画的标题。 */
  headline: string;
  /** 当前打字动画的副标题。 */
  tagline: string;
  /** 是否展示 AI 回复标识。 */
  showAnswer: boolean;
  /** 标题是否正在打字。 */
  isTyping: boolean;
  /** 主题按钮当前所表达的下一步操作。 */
  switchTo: 'light' | 'dark';
  /** 主题切换回调，装饰画面无需绑定。 */
  onThemeToggle?: () => void;
}

/** Google 品牌图标，沿用登录页设计稿的单色路径。 */
function GoogleIcon() {
  return (
    <svg className="size-5 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.45c-.28 1.47-1.12 2.72-2.39 3.57a7.32 7.32 0 0 1-4.06 1.14 7.2 7.2 0 1 1 4.91-12.46l3.47-3.46A11.93 11.93 0 0 0 12 0a12 12 0 1 0 0 24c6.91 0 11.49-4.77 11.49-11.73Z" />
    </svg>
  );
}

/** Apple 品牌图标，沿用登录页设计稿的单色路径。 */
function AppleIcon() {
  return (
    <svg className="size-5 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M17.04 0c.18 1.43-.46 2.88-1.27 3.86-.86 1.03-2.26 1.82-3.6 1.71-.18-1.38.5-2.83 1.28-3.71C14.31.85 15.8.09 17.04 0ZM21.9 17.55c-.48 1.45-.99 2.33-1.81 3.59-1.15 1.75-2.3 2.84-3.72 2.86-1.39.02-1.85-.88-3.92-.88s-2.6.85-3.91.9c-1.42.06-2.65-1.25-3.8-3C1.52 16.13 1.19 10.4 3.18 7.91a5.66 5.66 0 0 1 4.55-2.4c1.68 0 2.74.97 4.14.97 1.36 0 2.2-.97 4.13-.97 1.52 0 3.39.82 4.56 2.29-4.01 2.25-3.35 8.08 1.34 9.75Z" />
    </svg>
  );
}

/**
 * 渲染单一主题的登录布局。局部配色独立于 DOM 根主题，保证两个主题可以同时显示。
 * @param props 画面主题、同步文案、画布及切换交互。
 * @returns 完整的双栏登录画面。
 */
export function LoginSurface({
  theme, fieldRef, storyRef, headline, tagline, showAnswer, isTyping, switchTo, onThemeToggle,
}: LoginSurfaceProps) {
  /** 界面语言翻译函数，用于产出页面文案。 */
  const { t } = useUiLanguage();
  /** 是否采用深色画面配色。 */
  const isDark = theme === 'dark';
  /** 两种主题共享的登录按钮布局。 */
  const actionClass = 'w-full h-[calc(var(--login-unit)*2.875)] gap-2.5 rounded-[6px] border shadow-none disabled:opacity-100';
  /** 次操作与主题按钮的灰色配色。 */
  const secondaryClass = isDark
    ? 'border-[#28282a] bg-[#141415] text-[#fafafa] hover:bg-[#202022]'
    : 'border-[#dadadb] bg-[#e8e8e8] text-[#101012] hover:bg-[#dcdcdc]';
  /** 主题按钮的无障碍提示，描述点击后将切换到的主题。 */
  const themeToggleLabel = switchTo === 'light' ? t('login2.theme.switchToLight') : t('login2.theme.switchToDark');

  return (
    <div className={cn(
      'relative grid h-full w-full grid-cols-2 overflow-hidden max-[740px]:grid-cols-1 max-[740px]:grid-rows-[min(37%,360px)_1fr]',
      isDark
        ? 'bg-[#0b0b0c] text-[#fafafa] [--login-muted:#a2a2a6] [--login-line:#2b2b2d] [--login-caption:#b3b3b5] [--login-copy:#939397]'
        : 'bg-[#f1f1f1] text-[#101012] [--login-muted:#555557] [--login-line:#d6d6d7] [--login-caption:#353535] [--login-copy:#656568]',
    )}>
      <section
        className={cn(
          'relative overflow-hidden [container-type:size]',
          isDark
            ? '[background:radial-gradient(ellipse_at_100%_4%,#353535,transparent_68%),radial-gradient(ellipse_at_52%_62%,#222,transparent_70%),#101011]'
            : '[background:radial-gradient(ellipse_at_100%_2%,#bababa,transparent_67%),radial-gradient(ellipse_at_54%_61%,#dbdbdb,transparent_66%),#ededed]',
        )}
        aria-label={t('login2.preview.ariaLabel')}
      >
        <canvas
          ref={fieldRef}
          className={cn(
            'absolute inset-0 size-full [mask-image:radial-gradient(ellipse_74%_72%_at_50%_65%,black_34%,#000d_53%,transparent_92%)]',
            isDark ? 'opacity-[0.277]' : 'opacity-[0.32]',
          )}
          aria-hidden="true"
        />
        <div
          ref={storyRef}
          className="absolute left-[49.7%] top-[18.12%] w-[min(80%,calc(var(--login-unit)*30))] -translate-x-1/2 whitespace-nowrap max-[740px]:left-[7%] max-[740px]:top-[max(42px,12%)] max-[740px]:w-[86%] max-[740px]:translate-x-0"
        >
          <h2 className="flex h-[1.18em] items-center font-[Urbanist,sans-serif] text-[min(6.88cqw,calc(var(--login-unit)*3.25))] leading-[1.18] font-normal tracking-[-0.014em] max-[740px]:text-[min(7.4cqw,37px)]">
            {headline}
            <span
              className={cn('ml-[0.085em] h-[1.04em] w-[0.042em] shrink-0 bg-current', !isTyping && 'motion-safe:animate-[login-caret_1.1s_step-end_infinite]')}
              aria-hidden="true"
            />
          </h2>
          <p className="mt-[clamp(12px,2.1cqh,calc(var(--login-unit)*1.19))] min-h-[1.5em] text-[clamp(12px,2.04cqw,var(--login-unit))] leading-normal tracking-[-0.01em] text-[var(--login-caption)] max-[740px]:mt-1.5 max-[740px]:text-[clamp(12px,3.25cqw,15px)]">
            <span className={cn('mr-[0.55em] inline-flex items-center gap-[0.3em] align-top font-semibold', !showAnswer && 'hidden')}>
              <Sparkles className="size-[1em] fill-current" aria-hidden="true" />
              {t('login2.preview.aiBadge')}
            </span>
            {tagline}
          </p>
        </div>
      </section>

      <section className="relative grid place-items-center">
        <div className="w-[min(80%,calc(var(--login-unit)*25))] translate-y-[var(--login-unit)] text-center text-[calc(var(--login-unit)*0.875)] max-[740px]:w-[min(78%,380px)] max-[740px]:-translate-y-3.5">
          <h1 className="text-[calc(var(--login-unit)*2.125)] leading-[calc(var(--login-unit)*2.625)] font-medium tracking-[-0.037em] max-[1000px]:text-[30px] max-[1000px]:leading-9 max-[740px]:text-[27px] max-[740px]:leading-[31px]">
            {t('login2.welcome.title')}<br />{t('login2.welcome.brand')}
          </h1>
          <p className="mt-[calc(var(--login-unit)*0.5625)] mb-[calc(var(--login-unit)*1.75)] leading-[calc(var(--login-unit)*1.375)] text-[var(--login-muted)] max-[740px]:mt-2 max-[740px]:mb-5">
            {t('login2.welcome.description')}
          </p>
          <HrsButton
            className={cn(actionClass, 'mb-[calc(var(--login-unit)*0.625)] border-transparent', isDark ? 'bg-[#efeff0] text-[#0b0b0c]' : 'bg-[#101012] text-[#fafafa]')}
            size="md"
            variant="outline"
            isDisabled
          >
            <GoogleIcon />
            {t('login2.action.continueGoogle')}
          </HrsButton>
          <HrsButton
            className={cn(actionClass, secondaryClass)}
            size="md"
            variant="outline"
            isDisabled
          >
            <AppleIcon />
            {t('login2.action.continueApple')}
          </HrsButton>
          <div className="flex h-[calc(var(--login-unit)*3.625)] items-center gap-3 text-xs text-[var(--login-muted)] before:h-px before:flex-1 before:bg-[var(--login-line)] after:h-px after:flex-1 after:bg-[var(--login-line)] max-[740px]:h-11">
            {t('login2.action.or')}
          </div>
          <HrsButton
            className={cn(actionClass, secondaryClass)}
            size="md"
            variant="outline"
            isDisabled
          >
            {t('login2.action.showOtherOptions')}
          </HrsButton>
        </div>
        <footer className="absolute bottom-[27px] text-[calc(var(--login-unit)*0.8125)] leading-5 text-[var(--login-copy)] max-[740px]:bottom-3.5 max-[740px]:text-xs">
          {t('login2.footer.copyright', { year: 2026 })}
        </footer>
      </section>

      <HrsButton
        className={cn(
          'absolute right-[calc(var(--login-unit)*3)] top-[calc(var(--login-unit)*1.5)] size-[calc(var(--login-unit)*2.25)] min-w-0 rounded-[7px] border p-0 shadow-none hover:rotate-12 max-[1000px]:right-6 max-[740px]:right-4 max-[740px]:top-4 max-[740px]:size-8',
          secondaryClass,
          'text-[var(--login-muted)]',
          isDark && 'group-has-[[data-login-theme-toggle]:hover]:rotate-12 group-has-[[data-login-theme-toggle]:focus-visible]:outline-2 group-has-[[data-login-theme-toggle]:focus-visible]:outline-offset-3 group-has-[[data-login-theme-toggle]:focus-visible]:outline-[#599fff]',
        )}
        data-login-theme-toggle={onThemeToggle ? true : undefined}
        size="md"
        variant="outline"
        aria-label={themeToggleLabel}
        onClick={onThemeToggle}
      >
        {switchTo === 'light' ? <Sun className="size-[17px]" aria-hidden="true" /> : <Moon className="size-[17px]" aria-hidden="true" />}
      </HrsButton>
    </div>
  );
}
