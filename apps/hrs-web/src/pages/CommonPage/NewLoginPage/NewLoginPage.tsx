/**
 * @file NewLoginPage.tsx
 * @description 新登录页前端，组合双主题画面和实时拖动换肤，并同步全站主题偏好。
 * @author Lensgcx (GaoCangxiong)
 */
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from 'motion/react';
import { useTheme } from 'next-themes';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useThemeStore } from '@/stores/themeStore';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import type { ThemeMode } from '@/types/theme';
import { LoginSurface } from './components/LoginSurface';
import { useLoginPreview } from './hooks/useLoginPreview';
import { useLogin } from './hooks/useLogin';
import urbanistFont from './assets/Urbanist.woff2';
import interFont from './assets/Inter.woff2';

/** 双主题页面支持的实际主题。 */
type LoginTheme = 'light' | 'dark';

/**
 * 读取系统当前实际主题。
 * @param fallback 无法读取系统媒体查询时使用的主题。
 * @returns 系统主题对应的浅色或深色。
 */
function getSystemTheme(fallback?: string): LoginTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return fallback === 'dark' ? 'dark' : 'light';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** 拖动期间的指针标识、抓取偏移及按下时缓存的页面尺寸，避免移动过程中反复触发布局计算。 */
interface ThemeDrag {
  pointerId: number;
  offset: number;
  left: number;
  width: number;
  edge: number;
}

/**
 * 将深色遮罩比例限制在合法范围。
 * @param coverage 深色画面占比，取值 0 到 1。
 * @returns 规整后的深色占比。
 */
function clampCoverage(coverage: number) {
  return Math.max(0, Math.min(1, coverage));
}

/** 主题比较滑块属性。 */
interface ThemeGripProps {
  /** 深色遮罩比例，用于同步无障碍数值。 */
  coverage: MotionValue<number>;
  /** 滑块中心相对页面左侧的位移。 */
  x: MotionValue<number>;
  /** 滑块指针按下回调。 */
  onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  /** 滑块指针移动回调。 */
  onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
  /** 滑块指针捕获结束回调。 */
  onLostPointerCapture: (event: PointerEvent<HTMLDivElement>) => void;
  /** 滑块键盘操作回调。 */
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
}

/**
 * 渲染主题比较滑块，独立订阅遮罩比例以更新无障碍数值，避免拖动或主题切换时重渲染整个页面。
 * @param props 遮罩比例、位移及拖拽与键盘交互回调。
 * @returns 位于比较边界上的圆形滑块。
 */
function ThemeGrip({ coverage, x, onPointerDown, onPointerMove, onLostPointerCapture, onKeyDown }: ThemeGripProps) {
  /** 界面语言翻译函数，用于产出滑块无障碍文案。 */
  const { t } = useUiLanguage();
  /** 滑块元素引用，用于直接更新无障碍数值，避免遮罩变化触发 React 重渲染。 */
  const gripRef = useRef<HTMLDivElement>(null);
  /** 当前深色占比整数，仅用于初始渲染时的无障碍属性。 */
  const darkPercent = Math.round(coverage.get() * 100);

  useEffect(() => {
    const grip = gripRef.current;
    if (!grip) return;
    const update = (value: number) => {
      const percent = Math.round(value * 100);
      grip.setAttribute('aria-valuenow', String(percent));
      grip.setAttribute('aria-valuetext', t('auth.login.theme.coverageValue', { dark: percent, light: 100 - percent }));
    };
    update(coverage.get());
    return coverage.on('change', update);
  }, [coverage, t]);

  return (
    <motion.div
      ref={gripRef}
      className="absolute top-1/2 left-0 -ml-8 grid h-[76px] w-16 cursor-ew-resize touch-none place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-[-9px] focus-visible:outline-[#599fff] max-[740px]:top-[var(--login-banner-height)]"
      style={{ x, y: '-50%' }}
      role="slider"
      tabIndex={0}
      aria-label={t('auth.login.theme.sliderLabel')}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={darkPercent}
      aria-valuetext={t('auth.login.theme.coverageValue', { dark: darkPercent, light: 100 - darkPercent })}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onLostPointerCapture={onLostPointerCapture}
      onKeyDown={onKeyDown}
    >
      <span className="flex size-[36px] items-center justify-center rounded-full border-[1.5px] border-[#acacae] bg-[#101012]/93 text-white shadow-[0_1px_5px_#0004,inset_0_0_0_3px_#ffffff0c] transition-transform hover:scale-105 active:scale-95 max-[740px]:size-8">
        <ChevronLeft className="size-3" strokeWidth={1.5} aria-hidden="true" />
        <ChevronRight className="size-3" strokeWidth={1.5} aria-hidden="true" />
      </span>
    </motion.div>
  );
}

/** 新登录页，提供明暗主题比较、拖拽及全局主题切换。 */
export default function NewLoginPage() {
  /** 界面语言翻译函数，用于产出页面标题。 */
  const { t } = useUiLanguage();
  /** 全站主题偏好与系统主题解析结果。 */
  const themeMode = useThemeStore((store) => store.themeMode);
  const setThemeMode = useThemeStore((store) => store.setThemeMode);
  const { resolvedTheme } = useTheme();
  /** system 模式下采用系统当前实际主题。 */
  const currentTheme: LoginTheme = themeMode === 'system' ? getSystemTheme(resolvedTheme) : themeMode;

  /** 最近一次同步给全局主题的值，防止本页提交主题时重置遮罩。 */
  const committedTheme = useRef(currentTheme);
  /** 深色遮罩的实时比例，由 Motion 驱动裁剪和滑块位置。 */
  const darkCoverage = useMotionValue(currentTheme === 'dark' ? 1 : 0);
  /** 页面宽度与滑块边缘留白，仅在尺寸变化时更新，供滑块位移换算使用。 */
  const pageWidth = useMotionValue(0);
  const gripEdge = useMotionValue(22);
  const darkClip = useTransform(darkCoverage, (coverage) => `inset(0 ${(1 - coverage) * 100}% 0 0)`);
  const gripX = useTransform<number, number>(
    [darkCoverage, pageWidth, gripEdge],
    ([coverage, width, edge]) => {
      if (width <= 0) return width / 2;
      const max = Math.max(edge, width - edge);
      return Math.min(Math.max(edge, coverage * width), max);
    },
  );
  /** 当前正在拖动的指针及抓取参数。 */
  const dragRef = useRef<ThemeDrag | null>(null);
  /** 指针移动期间待提交的遮罩比例与对应动画帧，用于把高频指针事件合帧写入。 */
  const pendingCoverage = useRef<number | null>(null);
  const dragFrame = useRef<number | null>(null);
  /** 页面容器用于把指针坐标换算成遮罩比例。 */
  const pageRef = useRef<HTMLElement>(null);
  /** 尊重系统减少动态效果的偏好。 */
  const reducedMotion = useReducedMotion();
  /** 两个画布共享同一时钟与故事文案订阅存储。 */
  const { lightFieldRef, darkFieldRef, textAreaRef, story } = useLoginPreview();
  /** 登录操作区状态与登录逻辑回调。 */
  const loginPanel = useLogin();
  /** 当前主题与画面一致时才允许对应画面接收交互，避免遮挡层拦截输入。 */
  const darkInteractive = currentTheme === 'dark';

  useEffect(() => {
    // 外部主题变更或系统换肤时，完整显示最新主题。
    if (committedTheme.current !== currentTheme) {
      committedTheme.current = currentTheme;
      darkCoverage.stop();
      darkCoverage.set(currentTheme === 'dark' ? 1 : 0);
    }
  }, [currentTheme, darkCoverage]);

  useLayoutEffect(() => {
    const page = pageRef.current;
    if (!page) return;
    const measure = () => {
      pageWidth.set(page.clientWidth);
      gripEdge.set(parseFloat(getComputedStyle(page).getPropertyValue('--grip-edge')) || 22);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(page);
    return () => observer.disconnect();
  }, [pageWidth, gripEdge]);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = t('auth.login.pageTitle');
    return () => {
      document.title = previousTitle;
    };
  }, [t]);

  useEffect(() => {
    return () => {
      darkCoverage.stop();
      if (dragFrame.current !== null) window.cancelAnimationFrame(dragFrame.current);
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

  /**
   * 按目标模式与目标画面主题更新全局偏好，并横向滑动到对应画面。
   * @param mode 要写入的主题模式。
   * @param theme 该模式最终呈现的实际主题。
   */
  function applyTheme(mode: ThemeMode, theme: LoginTheme) {
    committedTheme.current = theme;
    if (themeMode !== mode) setThemeMode(mode);
    const target = theme === 'dark' ? 1 : 0;
    darkCoverage.stop();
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
   * 按主题按钮给出的下一模式更新全局偏好，并横向滑动到对应画面。
   * @param nextMode 主题按钮循环得到的下一模式。
   */
  function toggleTheme(nextMode: ThemeMode) {
    if (dragRef.current) return;
    const targetTheme = nextMode === 'system' ? getSystemTheme(resolvedTheme) : nextMode;
    applyTheme(nextMode, targetTheme);
  }

  /** 取消尚未写入的拖动合帧任务。 */
  function cancelDragFrame() {
    if (dragFrame.current !== null) {
      window.cancelAnimationFrame(dragFrame.current);
      dragFrame.current = null;
    }
    pendingCoverage.current = null;
  }

  /**
   * 开始拖拽并捕获指针，保留抓取偏移与页面尺寸缓存，避免移动过程中反复触发布局计算。
   * @param event 滑块上的鼠标、触摸或触笔按下事件。
   */
  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || dragRef.current) return;
    darkCoverage.stop();
    cancelDragFrame();
    const page = pageRef.current;
    const grip = event.currentTarget.getBoundingClientRect();
    const bounds = page?.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      offset: event.clientX - grip.left - grip.width / 2,
      left: bounds?.left ?? 0,
      width: bounds?.width ?? 0,
      edge: page ? parseFloat(getComputedStyle(page).getPropertyValue('--grip-edge')) || 22 : 22,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  /**
   * 将指针位置实时映射为深色裁剪比例，贴近页面端点时展示完整主题；同一帧内只写入最后一次结果。
   * @param event 被滑块捕获的指针移动事件。
   */
  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId || drag.width <= 0) return;
    const x = event.clientX - drag.offset - drag.left;
    pendingCoverage.current = x <= drag.edge ? 0 : x >= drag.width - drag.edge ? 1 : clampCoverage(x / drag.width);
    if (dragFrame.current === null) {
      dragFrame.current = window.requestAnimationFrame(() => {
        dragFrame.current = null;
        const next = pendingCoverage.current;
        pendingCoverage.current = null;
        if (next !== null) darkCoverage.set(next);
      });
    }
  }

  /**
   * 拖拽结束或指针捕获丢失时提交最终主题，同时保留当前比较位置。
   * @param event 滑块的指针捕获结束事件。
   */
  function finishDrag(event: PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (pendingCoverage.current !== null) darkCoverage.set(pendingCoverage.current);
    cancelDragFrame();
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
      const targetTheme: LoginTheme = committedTheme.current === 'dark' ? 'light' : 'dark';
      applyTheme(targetTheme, targetTheme);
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
      className="group relative isolate h-dvh min-h-[450px] w-full select-none overflow-hidden font-[Inter,sans-serif] [--grip-edge:22px] [--login-unit:clamp(14px,1.05263vw,19px)] max-[1000px]:[--login-unit:16px] max-[740px]:min-h-[640px] max-[740px]:[--grip-edge:19px] max-[740px]:[--login-banner-height:min(40%,380px)] [@media(min-width:1001px)_and_(max-height:540px)]:[--login-unit:14px]"
    >
      <style>{`
        @font-face { font-family: Urbanist; font-weight: 100 900; font-display: swap; src: url('${urbanistFont}') format('woff2'); }
        @font-face { font-family: Inter; font-weight: 100 900; font-display: swap; src: url('${interFont}') format('woff2'); }
        @keyframes login-caret { 0%, 68% { opacity: 1; } 69%, 100% { opacity: 0; } }
      `}</style>
      <LoginSurface
        theme="light"
        interactive={!darkInteractive}
        panel={loginPanel}
        fieldRef={lightFieldRef}
        textAreaRef={textAreaRef}
        story={story}
        onThemeToggle={toggleTheme}
      />
      <motion.div
        className={darkInteractive ? 'absolute inset-0' : 'pointer-events-none absolute inset-0'}
        style={{ clipPath: darkClip, willChange: 'clip-path' }}
        inert={!darkInteractive}
        aria-hidden={!darkInteractive}
      >
        <LoginSurface
          theme="dark"
          interactive={darkInteractive}
          panel={loginPanel}
          fieldRef={darkFieldRef}
          story={story}
          onThemeToggle={toggleTheme}
        />
      </motion.div>
      <ThemeGrip
        coverage={darkCoverage}
        x={gripX}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onLostPointerCapture={finishDrag}
        onKeyDown={handleGripKey}
      />
    </main>
  );
}
