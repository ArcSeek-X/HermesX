/**
 * @file HermesAmbient.tsx
 * @description 通用氛围背景层：暖色渐变 + ambient.png 纹理 + 呼吸动画，浅色/深色主题各自取色。
 */
import { cn } from '@utils/cn';
import styles from './HermesAmbient.module.scss';

export interface HermesAmbientProps {
  /** 追加到氛围层根节点的 class，可选 */
  className?: string;
}

export const HermesAmbient = ({ className }: HermesAmbientProps) => (
  <div className={cn(styles.hermesAmbient, className)} aria-hidden />
);
