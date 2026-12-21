/**
 * @file NewLoginPage.tsx
 * @description 新登录页前端，组合双主题画面和实时拖动换肤，并同步全站主题偏好。
 * @author Lensgcx (GaoCangxiong)
 */
import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from 'motion/react';
import { useTheme } from 'next-themes';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useThemeStore } from '@/stores/themeStore';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { LoginSurface } from './components/LoginSurface';
import { useLoginStory } from './components/useLoginStory';
import urbanistFont from './assets/Urbanist.woff2';
import interFont from './assets/Inter.woff2';

/** 双主题页面支持的实际主题。 */
type LoginTheme = 'light' | 'dark';

/** 拖动期间的指针标识与相对滑块中心的像素偏移。 */
interface ThemeDrag {
  pointerId: number;
  offset: number;
}

/**
 * 将深色遮罩比例限制在合法范围。
 * @param coverage 深色画面占比，取值 0 到 1。
 * @returns 规整后的深色占比。
 */
function clampCoverage(coverage: number) {
  return Math.max(0, Math.min(1, coverage));
}

/** 新登录页，提供明暗主题比较、拖拽及全局主题切换。 */
export default function NewLoginPage() {
  /** 界面语言翻译函数，用于产出页面标题与无障碍提示。 */
  const { t } = useUiLanguage();
  /** 全站主题偏好与系统主题解析结果。 */
  const themeMode = useThemeStore((store) => store.themeMode);
  const setThemeMode = useThemeStore((store) => store.setThemeMode);
  const { resolvedTheme } = useTheme();
  /** system 模式下采用系统当前实际主题。 */
  const currentTheme: LoginTheme = (themeMode === 'system'
    ? resolvedTheme ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : themeMode) === 'dark' ? 'dark' : 'light';

  /** 最近一次同步给全局主题的值，防止本页提交主题时重置遮罩。 */
  const committedTheme = useRef(currentTheme);
  /** 深色遮罩的实时比例，由 Motion 驱动裁剪和滑块位置。 */
  const darkCoverage = useMotionValue(currentTheme === 'dark' ? 1 : 0);
  const darkClip = useTransform(darkCoverage, (coverage) => `inset(0 ${(1 - coverage) * 100}% 0 0)`);
  const gripLeft = useTransform(darkCoverage, (coverage) => `clamp(var(--grip-edge), ${coverage * 100}%, calc(100% - var(--grip-edge)))`);
  /** 整数比例供滑块无障碍属性与主题图标使用。 */
  const [darkPercent, setDarkPercent] = useState(currentTheme === 'dark' ? 100 : 0);
  /** 当前正在拖动的指针及其抓取偏移。 */
  const dragRef = useRef<ThemeDrag | null>(null);
  /** 页面容器用于把指针坐标换算成遮罩比例。 */
  const pageRef = useRef<HTMLElement>(null);
  /** 尊重系统减少动态效果的偏好。 */
  const reducedMotion = useReducedMotion();
  /** 两个画布共享同一时钟和动画文案。 */
  const { lightFieldRef, darkFieldRef, storyRef, headline, tagline, showAnswer, isTyping } = useLoginStory();
  /** 图标表示当前可切换到的另一种主题。 */
  const switchTo = darkPercent >= 50 ? 'light' : 'dark';

  useMotionValueEvent(darkCoverage, 'change', (coverage) => {
    setDarkPercent(Math.round(coverage * 100));
  });

  useEffect(() => {
    // 外部主题变更或系统换肤时，完整显示最新主题。
    if (committedTheme.current !== currentTheme) {
      committedTheme.current = currentTheme;
      darkCoverage.stop();
      darkCoverage.set(currentTheme === 'dark' ? 1 : 0);
    }
  }, [currentTheme, darkCoverage]);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = t('login2.pageTitle');
    return () => {
      document.title = previousTitle;
    };
  }, [t]);

  useEffect(() => {
    return () => {
      darkCoverage.stop();
    };
  }, [darkCoverage]);

  /**
   * 将最终选择写入现有主题 Store，由 ThemeSync 更新全局 DOM 和持久化数据。
   * @param coverage 当前深色占比，达到一半时选择深色。
   */
  function commitTheme(coverage: number) {
    const theme = coverage >= 0.5 ? 'dark' : 'light';
    committedTheme.current = theme;
    if (themeMode !== theme) setThemeMode(theme);
  }

  /** 切换到另一种主题，并以横向滑动动画展示完整画面。 */
  function toggleTheme() {
    if (dragRef.current) return;
    const target = committedTheme.current === 'dark' ? 0 : 1;
    darkCoverage.stop();
    commitTheme(target);
    if (reducedMotion) {
      darkCoverage.set(target);
      return;
    }
    animate(darkCoverage, target, {
      duration: 0.25 + 0.42 * Math.abs(darkCoverage.get() - target),
      ease: 'easeInOut',
    });
  }

  /**
   * 开始拖拽并捕获指针，保留抓取偏移避免滑块跳动。
   * @param event 滑块上的鼠标、触摸或触笔按下事件。
   */
  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || dragRef.current) return;
    darkCoverage.stop();
    const grip = event.currentTarget.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      offset: event.clientX - grip.left - grip.width / 2,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  /**
   * 将指针位置实时映射为深色裁剪比例，贴近页面端点时展示完整主题。
   * @param event 被滑块捕获的指针移动事件。
   */
  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const page = pageRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !page) return;
    const bounds = page.getBoundingClientRect();
    const x = event.clientX - drag.offset - bounds.left;
    const edge = parseFloat(getComputedStyle(page).getPropertyValue('--grip-edge'));
    darkCoverage.set(x <= edge ? 0 : x >= bounds.width - edge ? 1 : clampCoverage(x / bounds.width));
  }

  /**
   * 拖拽结束或指针捕获丢失时提交最终主题，同时保留当前比较位置。
   * @param event 滑块的指针捕获结束事件。
   */
  function finishDrag(event: PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    commitTheme(darkCoverage.get());
  }

  /**
   * 支持键盘移动比较滑块，Home/End 直接抵达端点，Enter/Space 切换主题。
   * @param event 滑块获得焦点时的按键事件。
   */
  function handleGripKey(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 0.1 : 0.02;
    const coverage = darkCoverage.get();
    const keyTargets: Record<string, number> = {
      Home: 0, End: 1,
      ArrowLeft: coverage - step, ArrowRight: coverage + step,
      ArrowDown: coverage - step, ArrowUp: coverage + step,
    };
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      toggleTheme();
    } else if (Object.hasOwn(keyTargets, event.key)) {
      event.preventDefault();
      darkCoverage.stop();
      const target = clampCoverage(keyTargets[event.key]);
      darkCoverage.set(target);
      commitTheme(target);
    }
  }

  return (
    <main
      ref={pageRef}
      className="group relative isolate h-dvh min-h-[450px] w-full select-none overflow-hidden font-[Inter,sans-serif] [--grip-edge:22px] [--login-unit:clamp(14px,1.05263vw,19px)] max-[1000px]:[--login-unit:16px] max-[740px]:min-h-[640px] max-[740px]:[--grip-edge:19px] [@media(min-width:1001px)_and_(max-height:540px)]:[--login-unit:14px]"
    >
      <style>{`
        // @font-face { font-family: Urbanist; font-weight: 100 900; font-display: swap; src: url('${urbanistFont}') format('woff2'); }
        // @font-face { font-family: Inter; font-weight: 100 900; font-display: swap; src: url('${interFont}') format('woff2'); }
        @keyframes login-caret { 0%, 68% { opacity: 1; } 69%, 100% { opacity: 0; } }
      `}</style>
      <LoginSurface
        theme="light"
        fieldRef={lightFieldRef}
        storyRef={storyRef}
        headline={headline}
        tagline={tagline}
        showAnswer={showAnswer}
        isTyping={isTyping}
        switchTo={switchTo}
        onThemeToggle={toggleTheme}
      />
      <motion.div
        className="pointer-events-none absolute inset-0"
        style={{ clipPath: darkClip }}
        inert
        aria-hidden="true"
      >
        <LoginSurface
          theme="dark"
          fieldRef={darkFieldRef}
          headline={headline}
          tagline={tagline}
          showAnswer={showAnswer}
          isTyping={isTyping}
          switchTo={switchTo}
        />
      </motion.div>
      <motion.div
        className="absolute top-1/2 grid h-[76px] w-16 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-[-9px] focus-visible:outline-[#599fff]"
        style={{ left: gripLeft }}
        role="slider"
        tabIndex={0}
        aria-label={t('login2.theme.sliderLabel')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={darkPercent}
        aria-valuetext={t('login2.theme.coverageValue', { dark: darkPercent, light: 100 - darkPercent })}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onLostPointerCapture={finishDrag}
        onKeyDown={handleGripKey}
      >
        <span className="flex size-[42px] items-center justify-center rounded-full border-[1.5px] border-[#acacae] bg-[#101012]/93 text-white shadow-[0_1px_5px_#0004,inset_0_0_0_3px_#ffffff0c] transition-transform hover:scale-105 active:scale-95 max-[740px]:size-9">
          <ChevronLeft className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
          <ChevronRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
        </span>
      </motion.div>
    </main>
  );
}
