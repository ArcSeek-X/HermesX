/**
 * @file useLoginPreview.ts
 * @description 登录页预览区四幕点阵动画与打字文案 Hook。负责：
 * 1. 维护「K 线 → 成交量 → AI 问答 → Hermes 点阵像」四幕循环时间轴，按帧计算当前幕、幕内进度与图形显现/退场比例；
 * 2. 定义各幕点阵图形遮罩（K 线、成交量柱、上下对话气泡与 AI 字样、Hermes 像），并按预览区尺寸与文案容器高度自适应计算点阵中心与缩放比例；
 * 3. 渲染浅色与深色两层画布并共享同一时间轴与几何缓存，深色画布复用浅色画布像素生成同步遮罩；
 * 4. 按字符显示宽度折算中英文打字速度，输出标题、描述、AI 回复标识与是否正在打字；
 * 5. 响应容器尺寸变化、语言切换与系统「减少动态效果」偏好，卸载时清理监听与动画帧。
 * 对外仅导出 useLoginPreview()，返回两个画布引用、文案容器测量引用及故事文案订阅存储。
 * @author Lensgcx (GaoCangxiong)
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useUiLanguage } from '@/contexts/UiLanguageContext';

/** 示例日成交量，单位为百万股。 */
const dailyVolume = [0.64, 1.28, 0.91, 1.47, 2.12, 1.55, 0.85, 0.56, 1.2, 2.4];

/** 各幕的持续时间（秒）。 */
const SCENE_DURATIONS = [4.6, 4.6, 5.55, 5.3] as const;
/** 动画首帧延迟（秒）。 */
const FIRST_FRAME = 1.5;
/** 标题每个字符宽度的打字间隔（秒）。 */
const TITLE_TYPE_RATE = 0.082;
/** 副标题每个字符宽度的打字间隔（秒）。 */
const CAPTION_TYPE_RATE = 0.031;
/** 幕尾退字的字符间隔（秒）。 */
const ERASE_RATE = 0.047;
/** 第三幕副标题出现前的等待时间（秒），用于留出 AI 回答的动画空间。 */
const ANSWER_DELAY = 1.56;

/** 单幕的文案与时间参数。 */
interface StoryScene {
  /** 幕标题。 */
  title: string;
  /** 幕副标题。 */
  caption: string;
  /** 幕持续时间（秒）。 */
  duration: number;
}

/** K 线开盘、最高、最低、收盘坐标，以点阵间距为单位，纵轴朝下。 */
const candles = [
  [15, -1, 20, 4],
  [3, -2, 17, 12],
  [13, -8, 17, -4],
  [-3, -18, 1, -12],
  [-12, -15, 5, -2],
  [-1, -12, 3, -8],
  [-7, -24, -4, -19],
];

/** 赫尔墨斯像的点阵遮罩，每个 # 对应一个被留白的点。 */
const hermesGrid = `.........#####.....................................#######......
.........########...............................##########......
..........#########...........................###########.......
...........#########......##########........############........
.............#######...################....##########...........
.................###..##################...#####................
............########..##################...############.........
............#########..#################..############..........
..............########..###############..###########............
................#######..#############..#########...............
..................#############################.................
..................###########################...................
................###############################.................
..............###################################...............
.............#####################################..............
.............########..................##########...............
.....................##################.........................
..................#####################..####...................
...................###################..#####...................
...................#.....#####......##..######..................
...................##....####.....###..######...................
....................#################..#####....................
....................#####..##################...................
....................#####..##################...................
.....................###..##################....................
.....................###....#########..####.....................
......................##############..####......................
......................#############..####.......................
.......................##......###..####........................
.......................##########..#####........................
........................########...######.......................
.........................#####....#########.....................
........................#####....############...................
.....................####......################.................
.................######.....######################..............
..............########...###########################............
...........###########################################..........
.........#######.....#####################..###########.........
........###########......###############...#############........
.......################......#########...################.......
......#####################.....#####..###################......
......#########################...########################......
.....#####################################################......
.....#####################################################......
.....#####################################################......
.....#####################################################......
................................................................`.split('\n');

/** 将动画进度限制在指定区间，默认 0～1。 */
const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
/** 将 0～1 线性进度转换为两端平缓的过渡曲线。 */
const smooth = (value: number) => value * value * (3 - 2 * value);
/** 返回循环场景列表中当前幕的上一幕索引。 */
const previousScene = (index: number, total: number) => (index + total - 1) % total;

/**
 * 计算字符的显示宽度权重：中日韩字符按 2 个单位计，其余按 1 个单位计。
 * 打字速度按宽度推进，可让中英文在同一时间窗口内完成整句显示。
 * @param character 待计算的单个字符。
 * @returns 该字符占用的宽度单位。
 */
function characterWidth(character: string) {
  return /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFF60]/.test(character) ? 2 : 1;
}

/**
 * 按已推进的宽度单位计算已显示的字符数。
 * @param text 完整文案。
 * @param age 幕内已过时间（秒）。
 * @param rate 每个宽度单位的打字间隔（秒）。
 * @returns 应当显示的字符数。
 */
function revealedCount(text: string, age: number, rate: number) {
  let budget = 1 + age / rate;
  let count = 0;
  for (const character of text) {
    budget -= characterWidth(character);
    if (budget < 0) break;
    count += 1;
  }
  return count;
}

/** 判断点阵坐标是否落在 K 线实体或影线内。 */
function candleAt(x: number, y: number): boolean {
  const index = Math.round(x / 9) + 3;
  if (index < 0 || index >= candles.length) return false;

  const [open, high, low, close] = candles[index];
  const dx = Math.abs(x - (index - 3) * 9);
  const top = Math.min(open, close);
  const bottom = Math.max(open, close);

  if (y < top || y > bottom) return dx < 1.1 && y >= high && y <= low;
  if (dx > 3) return false;
  return open > close || dx > 1 || y - top < 2 || bottom - y < 2;
}

/** 判断点阵坐标是否落在以同一基线绘制的成交量柱内。 */
function volumeAt(x: number, y: number): boolean {
  const index = Math.round((x + 27) / 6);
  if (index < 0 || index >= dailyVolume.length || Math.abs(x - (index * 6 - 27)) > 1.7) return false;
  return y <= 19 && y > 19 - Math.round(dailyVolume[index] * 17.5);
}

/** 对话气泡及 AI 字样的几何路径。 */
interface ChatPaths {
  question: Path2D;
  reply: Path2D;
  monogram: Path2D;
}

/** 对话气泡相对于原始点阵坐标的整体缩放比例。 */
const CHAT_SCALE = 0.85;
/** 上下两个对话气泡各自向外拉开的垂直间距（点阵行）。 */
const CHAT_GAP = 2.4;

/** 返回点阵所属的对话区域：0 无、1 提问、2 回答、3~5 等待提示点。 */
function chatAt(ctx: CanvasRenderingContext2D, paths: ChatPaths, x: number, y: number): number {
  const chatX = x / CHAT_SCALE;
  const questionY = y / CHAT_SCALE + CHAT_GAP / CHAT_SCALE;
  if (ctx.isPointInPath(paths.question, chatX, questionY)) {
    for (let index = 0; index < 3; index++) {
      if ((chatX - index * 8) ** 2 + (questionY + 14) ** 2 < 5.5) return 3 + index;
    }
    return 1;
  }

  const replyY = y / CHAT_SCALE - CHAT_GAP / CHAT_SCALE;
  if (ctx.isPointInPath(paths.reply, chatX, replyY) && !ctx.isPointInPath(paths.monogram, chatX, replyY, 'evenodd')) return 2;
  return 0;
}

/** 将相对于画布中心的点阵坐标映射为赫尔墨斯像的遮罩。 */
function hermesAt(x: number, y: number): boolean {
  return hermesGrid[y + 23]?.[x + 31.5] === '#';
}

/** 单个点的空间坐标、四幕遮罩及波动参数。 */
interface Dot {
  x: number;
  y: number;
  u: number;
  v: number;
  area: [boolean, boolean, number, boolean];
  size: number;
  noise: number;
  wave: number;
  phase: number;
}

/** 同步画布所使用的物理尺寸与点阵缓存。 */
interface FieldGeometry {
  width: number;
  height: number;
  scale: number;
  pixel: number;
  dots: Dot[];
}

/** 根据标题底部和可用画布尺寸构建点阵缓存，画布不可见时返回 null。 */
function fitField(
  lightField: HTMLCanvasElement,
  darkField: HTMLCanvasElement,
  story: HTMLDivElement,
  ctx: CanvasRenderingContext2D,
  paths: ChatPaths,
): FieldGeometry | null {
  const width = lightField.offsetWidth;
  const height = lightField.offsetHeight;
  if (width === 0 || height === 0) return null;

  const mobile = window.innerWidth <= 740;
  const headingBottom = story.offsetTop + story.offsetHeight;
  // 移动端文字块已预留描述两行高度，点阵直接从文字下方起排并尽量用满底部空间。
  const top = mobile ? headingBottom + 8 : Math.max(height * 0.415, headingBottom + 22);
  const bottom = height * (mobile ? 0.985 : 0.96);
  const center = (top + bottom) / 2;
  // 移动端描述至少占两行且可能继续换行，纵向空间不足时允许点阵继续缩小，避免压到文字。
  const scale = Math.max(mobile ? 1.2 : 2.1, Math.min(width / 83, (bottom - top) / 49));
  const pixel = Math.min(2, window.devicePixelRatio);

  for (const canvas of [lightField, darkField]) {
    canvas.width = Math.round(width * pixel);
    canvas.height = Math.round(height * pixel);
  }

  const cols = Math.ceil(width / (2 * scale));
  const dots: Dot[] = [];
  ctx.resetTransform();

  for (let v = -Math.ceil(center / scale); v < Math.ceil((height - center) / scale); v++) {
    for (let c = -cols; c < cols; c++) {
      const u = c + 0.5;
      const x = width / 2 + u * scale;
      const y = center + v * scale;
      // 图形区域的点略大于标题背后的点，提升留白轮廓的对比度。
      const size = 0.9 + 0.17 * smooth(clamp((y / height - 0.32) / 0.17));
      const hash = Math.sin(u * 39.346 + v * 178.31) * 43758.54;
      dots.push({
        x, y, u, v,
        area: [candleAt(u, v), volumeAt(u, v), chatAt(ctx, paths, u, v), hermesAt(u, v)],
        size,
        noise: hash - Math.floor(hash),
        wave: Math.sin(u * 0.12 + v * 0.09) * 0.72 + Math.cos(v * 0.15 - u * 0.046) * 0.53,
        phase: u * 0.069 - v * 0.097,
      });
    }
  }

  return { width, height, scale, pixel, dots };
}

/** 计算每个留白区域随当前幕时间逐步显形的比例。 */
function sceneCut(point: Dot, index: number, age: number, drift: number): number {
  if (!point.area[index]) return 0;

  const { u, v } = point;
  if (index === 0) {
    // K 线依次出现。
    return smooth(clamp((age - 0.11 - (u + 30) * 0.010 + drift) / 0.3));
  }
  if (index === 1) {
    // 成交量柱从基线向上生长。
    return smooth(clamp((age - 0.1 - (19 - v) * 0.013 - (u + 30) * 0.004 + drift * 0.6) / 0.23));
  }
  if (index === 3) {
    // 翼帽先于脸部及肩部出现。
    const delay = 0.09 + (v + 22) * 0.014 + Math.abs(u) * 0.003;
    return smooth(clamp((age - delay + drift) / 0.34));
  }

  const part = point.area[2];
  const delay = part === 2 ? 1.46 : 0.13;
  const cut = smooth(clamp((age - delay + drift) / 0.38));
  if (part >= 3) {
    const pulse = Math.max(0, Math.cos(age * 7 - (part - 3) * 1.35));
    return cut * (1 - (0.75 + 0.25 * pulse));
  }
  return cut;
}

/** 绘制浅色点阵，并复用其像素遮罩生成完全同步的深色点阵。 */
function drawField(
  ctx: CanvasRenderingContext2D,
  copy: CanvasRenderingContext2D,
  lightField: HTMLCanvasElement,
  geometry: FieldGeometry,
  time: number,
  index: number,
  age: number,
): void {
  const { width, height, pixel, scale, dots } = geometry;
  ctx.setTransform(pixel, 0, 0, pixel, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#000';
  ctx.beginPath();

  let batch = 0;
  const oldIndex = previousScene(index, 4);
  for (const point of dots) {
    if (++batch === 60) {
      ctx.fill();
      ctx.beginPath();
      batch = 0;
    }

    const { x, y, area, size, wave, noise, phase } = point;
    const a = wave + Math.sin(phase + time * 1.14) + 0.38 * Math.cos(phase * 1.8 - time * 0.83);
    const drift = (noise - 0.5) * 0.12 + wave * 0.055;
    const old = area[oldIndex] ? 1 - smooth(clamp((age + drift) / 0.4)) : 0;
    const cut = sceneCut(point, index, age, drift);
    const coverage = 1 - Math.max(old, cut);
    const r = scale * size * (0.252 + 0.018 * Math.cos(phase - time) + 0.018 * Math.sin(time * 1.8 + wave)) * coverage;
    if (r < 0.2) continue;

    if (a < -0.47) {
      ctx.rect(x - r, y - r, 2 * r, 2 * r);
    } else if (a < 0.53) {
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    } else {
      ctx.moveTo(x, y - r * 1.23);
      ctx.lineTo(x + r * 1.13, y + r);
      ctx.lineTo(x - r * 1.13, y + r);
      ctx.closePath();
    }
  }

  ctx.fill();
  copy.clearRect(0, 0, lightField.width, lightField.height);
  copy.drawImage(lightField, 0, 0);
  copy.globalCompositeOperation = 'source-in';
  copy.fillStyle = '#fff';
  copy.fillRect(0, 0, lightField.width, lightField.height);
  copy.globalCompositeOperation = 'source-over';
}

/** 供两个主题共用的文案状态。 */
export interface LoginPreviewText {
  /** 当前标题已显示的字符。 */
  titleLine: string;
  /** 当前副标题已显示的字符。 */
  descriptionLine: string;
  /** AI 回答标识是否已经出现。 */
  showAnswer: boolean;
  /** 标题是否处于打字或退字阶段。 */
  isTyping: boolean;
}

/** 登录页预览文案的外部订阅存储，供两个主题画面的文案组件按需订阅。 */
export interface LoginPreviewStoryStore {
  /** 订阅文案状态变化，返回取消订阅函数。 */
  subscribe: (listener: () => void) => () => void;
  /** 读取当前文案状态快照。 */
  getSnapshot: () => LoginPreviewText;
}

/**
 * 根据共享时间轴计算当前幕、打字进度及 AI 标签状态。
 * @param time 自动画启动经过的秒数。
 * @param reduced 是否采用无需动态效果的静态首幕。
 * @param scenes 当前语言下的四幕文案。
 * @returns 当前幕索引、幕内进度及同步文案。
 */
function getStoryFrame(time: number, reduced: boolean, scenes: StoryScene[]) {
  const period = scenes.reduce((seconds, scene) => seconds + scene.duration, 0);
  let age = reduced ? 2 : (time + FIRST_FRAME) % period;
  let index = 0;
  while (index < scenes.length - 1 && age >= scenes[index].duration) {
    age -= scenes[index].duration;
    index += 1;
  }

  const { title, caption, duration } = scenes[index];
  const typed = revealedCount(title, age, TITLE_TYPE_RATE);
  const erasing = Math.ceil((duration - age) / ERASE_RATE) - 1;
  const count = clamp(Math.min(typed, erasing), 0, title.length);
  const start = index === 2 ? ANSWER_DELAY : 0.09;
  const text: LoginPreviewText = {
    titleLine: reduced ? title : title.slice(0, count),
    descriptionLine: reduced ? caption : caption.slice(0, revealedCount(caption, age - start - CAPTION_TYPE_RATE, CAPTION_TYPE_RATE)),
    showAnswer: index === 2 && age >= start,
    isTyping: !reduced && count < title.length,
  };

  return { index, age, text };
}

/**
 * 登录页故事动画。将返回的引用绑定到浅色画布、深色画布与浅色文案容器，两个主题共享文案状态。
 * @returns 两个画布引用、布局测量引用及当前打字动画文案。
 */
export function useLoginPreview() {
  /** 界面语言翻译函数，用于产出四幕动画文案。 */
  const { t } = useUiLanguage();
  /** 当前语言下的四幕文案，语言切换时重新生成。 */
  const scenes = useMemo<StoryScene[]>(() => [
    {
      title: t('auth.login.banner.scene1.title'),
      caption: t('auth.login.banner.scene1.description'),
      duration: SCENE_DURATIONS[0],
    },
    {
      title: t('auth.login.banner.scene2.title'),
      caption: t('auth.login.banner.scene2.description'),
      duration: SCENE_DURATIONS[1],
    },
    {
      title: t('auth.login.banner.scene3.title'),
      caption: t('auth.login.banner.scene3.description'),
      duration: SCENE_DURATIONS[2],
    },
    {
      title: t('auth.login.banner.scene4.title'),
      caption: t('auth.login.banner.scene4.description'),
      duration: SCENE_DURATIONS[3],
    },
  ], [t]);

  const lightFieldRef = useRef<HTMLCanvasElement>(null);
  const darkFieldRef = useRef<HTMLCanvasElement>(null);
  const textAreaRef = useRef<HTMLDivElement>(null);
  const [initialText] = useState<LoginPreviewText>(() => getStoryFrame(0, false, scenes).text);
  const snapshotRef = useRef<LoginPreviewText>(initialText);
  const listenersRef = useRef(new Set<() => void>());

  const subscribe = useCallback((listener: () => void) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);
  const getSnapshot = useCallback(() => snapshotRef.current, []);
  const story = useMemo<LoginPreviewStoryStore>(() => ({ subscribe, getSnapshot }), [subscribe, getSnapshot]);

  useEffect(() => {
    const lightField = lightFieldRef.current;
    const darkField = darkFieldRef.current;
    const story = textAreaRef.current;
    if (!lightField || !darkField || !story) return;

    const ctx = lightField.getContext('2d');
    const copy = darkField.getContext('2d');
    if (!ctx || !copy) return;

    const paths: ChatPaths = {
      question: new Path2D('M-4 -24 H20 Q27 -24 27 -17 V-12 Q27 -7 23 -5 L24 1 L16 -4 H-4 Q-11 -4 -11 -11 V-17 Q-11 -24 -4 -24 Z'),
      reply: new Path2D('M-20 -1 H4 Q11 -1 11 6 V12 Q11 19 4 19 H-15 L-24 24 L-23 18 Q-27 16 -27 12 V6 Q-27 -1 -20 -1 Z'),
      monogram: new Path2D('M-17 15 L-13 3 H-9 L-5 15 H-8 L-9 12 H-13 L-14 15 Z M-12.4 9 H-9.6 L-11 5 Z M-3 3 H0 V15 H-3 Z'),
    };

    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = preference.matches;
    let frameId: number | null = null;
    let startTime: number | undefined;
    let lastField = -Infinity;
    let lastText: LoginPreviewText | undefined;
    let needsFit = true;
    let geometry: FieldGeometry | null = null;

    // 动画和尺寸变化都复用一个 RAF，减少动态偏好时仅在必要时绘制静态首幕。
    const scheduleFrame = () => {
      if (frameId === null) frameId = window.requestAnimationFrame(animate);
    };

    const animate = (now: number) => {
      frameId = null;
      startTime ??= now;
      const time = reduced ? 0 : (now - startTime) / 1000;
      const { index, age, text: nextText } = getStoryFrame(time, reduced, scenes);

      if (
        !lastText ||
        lastText.titleLine !== nextText.titleLine ||
        lastText.descriptionLine !== nextText.descriptionLine ||
        lastText.showAnswer !== nextText.showAnswer ||
        lastText.isTyping !== nextText.isTyping
      ) {
        lastText = nextText;
        snapshotRef.current = nextText;
        for (const listener of listenersRef.current) listener();
      }

      if (needsFit) {
        geometry = fitField(lightField, darkField, story, ctx, paths);
        needsFit = false;
        lastField = -Infinity;
      }

      // 转场与 AI 回答阶段提高刷新频率，稳定阶段沿用原点阵节奏。
      const changing = age < 1.28 || (index === 2 && age < 1.95);
      if (geometry && time - lastField > (changing ? 0.03 : 0.075)) {
        drawField(ctx, copy, lightField, geometry, time, index, age);
        lastField = time;
      }

      if (!reduced) scheduleFrame();
    };

    function resize() {
      needsFit = true;
      scheduleFrame();
    }

    function updatePreference(event: MediaQueryListEvent) {
      reduced = event.matches;
      startTime = undefined;
      lastField = -Infinity;
      scheduleFrame();
    }

    const observer = new ResizeObserver(resize);
    observer.observe(lightField);
    observer.observe(story);
    window.addEventListener('resize', resize);
    preference.addEventListener('change', updatePreference);
    scheduleFrame();

    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      observer.disconnect();
      window.removeEventListener('resize', resize);
      preference.removeEventListener('change', updatePreference);
    };
    // 场景文案随语言切换而变化，需重建动画时钟以重新播放对应语言的文字。
  }, [scenes]);

  return { lightFieldRef, darkFieldRef, textAreaRef, story };
}
