/** Lumora 首页的示例数据、快捷模式与本地素材。 */
import { AudioLines, Image, UserRound, type LucideIcon } from 'lucide-react';
import duneImage from './assets/dune.png';
import driftImage from './assets/drift.png';
import koriImage from './assets/kori.png';
import frontImage from './assets/front.png';
import elenaImage from './assets/face0.png';
import marcusImage from './assets/face1.png';
import kariImage from './assets/face2.png';
import aikoImage from './assets/face3.png';
import nightImage from './assets/thumb0.png';
import neonImage from './assets/thumb1.png';
import revealImage from './assets/thumb2.png';
import motionImage from './assets/thumb3.png';
import perfumeImage from './assets/perfume.png';

/** 项目分类用于筛选最近项目。 */
export type HomeProjectKind = 'Videos' | 'Avatars' | 'Flows';

/** 最近项目筛选 tab。 */
export const homeProjectTabsData = ['All', 'Videos', 'Avatars', 'Flows'] as const;

/** 最近项目筛选 tab 类型。 */
export type HomeProjectTabCode = typeof homeProjectTabsData[number];

/** 项目和模板共用的预览信息。 */
export interface HomePreview {
  /** 唯一标识 */
  id: string;
  /** 展示标题 */
  titleMsg: string;
  /** 封面图地址 */
  imageSrc: string;
  /** 分类、状态或使用量说明 */
  infoMsg: string;
  /** 回填到输入框的提示词 */
  promptMsg: string;
  /** 时长角标，如 0:15 */
  durationMsg?: string;
}

/** 带分类的项目记录。 */
export interface HomeProject extends HomePreview {
  /** 项目分类 */
  kindCode: HomeProjectKind;
}

/** 首页头像数据。 */
export interface HomeAvatarData {
  /** 头像名称 */
  nameMsg: string;
  /** 头像图片地址 */
  imageSrc: string;
}

/** 团队动态数据。 */
export interface HomeActivityData {
  /** 动态文案 */
  textMsg: string;
  /** 相对时间 */
  timeMsg: string;
  /** 头像图片地址 */
  avatarSrc: string;
  /** 点击动态后打开的项目 */
  projectData: HomePreview;
}

/** 首页快捷模式卡片数据。 */
export interface HomeShortcutData {
  /** 模式标题 */
  titleMsg: string;
  /** 模式说明 */
  descriptionMsg: string;
  /** 图标组件；缺省时展示内置图标 */
  Icon?: LucideIcon;
}

/** 提示词参数选项数据。 */
export interface HomePromptOptionData {
  /** 参数名称 */
  labelMsg: string;
  /** 默认选项值 */
  defaultValueMsg: string;
  /** 可选值列表 */
  valuesData: string[];
}

export const homeShortcutsData: HomeShortcutData[] = [
  { titleMsg: 'Text to video', descriptionMsg: 'Describe a scene' },
  { titleMsg: 'Image to video', descriptionMsg: 'Animate any still', Icon: Image },
  { titleMsg: 'AI avatar', descriptionMsg: 'Talking presenters', Icon: UserRound },
  { titleMsg: 'Voice & lip-sync', descriptionMsg: 'Dub and sync', Icon: AudioLines },
];

export const homeProjectsData: HomeProject[] = [
  { id: 'dune', titleMsg: 'Dune Walker', imageSrc: duneImage, kindCode: 'Flows', infoMsg: 'Flow', promptMsg: 'A lone astronaut walks across golden dunes at sunset, slow dolly in' },
  { id: 'drift', titleMsg: 'Drift', imageSrc: driftImage, kindCode: 'Videos', infoMsg: 'Storyboard · yesterday', durationMsg: '0:41', promptMsg: 'A dancer in flowing ivory silk, soft double exposure in morning light' },
  { id: 'kori', titleMsg: 'Kori — Streetwear', imageSrc: koriImage, kindCode: 'Avatars', infoMsg: 'AI avatar · 2d ago', durationMsg: '0:24', promptMsg: 'Kori poses in a charcoal jacket and black cap against warm sandstone' },
  { id: 'front', titleMsg: 'Front Walk', imageSrc: frontImage, kindCode: 'Videos', infoMsg: 'Text to video · 3d ago', durationMsg: '0:12', promptMsg: 'A solitary figure walks through glowing red smoke, dramatic backlight' },
];

export const homeTemplatesData: HomePreview[] = [
  { id: 'night', titleMsg: 'Night drive', imageSrc: nightImage, infoMsg: 'Cinematic · 12k uses', durationMsg: '0:15', promptMsg: 'An empty highway at blue hour, distant lights, low tracking shot' },
  { id: 'neon', titleMsg: 'Neon alley', imageSrc: neonImage, infoMsg: 'Mood · 8.4k uses', durationMsg: '0:12', promptMsg: 'Rain in a neon alley, reflections on wet pavement, handheld camera' },
  { id: 'reveal', titleMsg: 'Product reveal', imageSrc: revealImage, infoMsg: 'Ad · 6.1k uses', durationMsg: '0:08', promptMsg: 'A glass perfume bottle emerges from darkness into a ruby spotlight' },
  { id: 'motion', titleMsg: 'Motion portrait', imageSrc: motionImage, infoMsg: 'Social · 9.7k uses', durationMsg: '0:10', promptMsg: 'Cinematic street portrait under warm city lights, smooth orbit shot' },
];

export const homeAvatarsData: HomeAvatarData[] = [
  { nameMsg: 'Elena', imageSrc: elenaImage },
  { nameMsg: 'Marcus', imageSrc: marcusImage },
  { nameMsg: 'Kori', imageSrc: kariImage },
  { nameMsg: 'Aiko', imageSrc: aikoImage },
];

export const homeQueueData: HomePreview[] = [
  { ...homeTemplatesData[2], titleMsg: 'Perfume Reveal — 4K', imageSrc: perfumeImage, infoMsg: 'Upscaling · 2:10 left' },
  { ...homeProjectsData[2], id: 'kori-ad', titleMsg: 'Kori Ad — Voiceover', imageSrc: kariImage, infoMsg: 'Queued · #2' },
];

export const homeRecentData: HomePreview = { ...homeProjectsData[3], id: 'amber', titleMsg: 'Amber Silk', infoMsg: 'Text to video · 2h ago' };

export const homeActivityData: HomeActivityData[] = [
  { textMsg: 'Marco commented on Drift', timeMsg: '5m', avatarSrc: marcusImage, projectData: homeProjectsData[1] },
  { textMsg: 'Elena shared Amber Silk', timeMsg: '1h', avatarSrc: elenaImage, projectData: homeRecentData },
  { textMsg: 'Kori approved Kori Ad', timeMsg: '3h', avatarSrc: kariImage, projectData: homeQueueData[1] },
];

export const homeUsageData = [110, 162, 136, 192, 174, 219, 146, 200, 251, 182, 225, 320, 202, 183];

export const homePromptOptionsData: HomePromptOptionData[] = [
  { labelMsg: 'Aspect ratio', defaultValueMsg: '16:9', valuesData: ['16:9', '9:16', '1:1', '4:3'] },
  { labelMsg: 'Duration', defaultValueMsg: '8 sec', valuesData: ['4 sec', '8 sec', '12 sec'] },
  { labelMsg: 'Model', defaultValueMsg: 'Kinetix 3.0', valuesData: ['Kinetix 3.0', 'Kinetix 2.5', 'Kinetix Fast'] },
];

export const HOME_CREDIT_LIMIT = 4000;
export const HOME_RENDER_COST = 320;
export const HOME_INITIAL_CREDITS = 2450;
