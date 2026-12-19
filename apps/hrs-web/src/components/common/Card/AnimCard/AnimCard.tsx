/**
 * @file AnimCard.tsx
 * @description 带动画入场效果的通用卡片组件（基于 motion/react）：
 *   - 入场动画：淡入 + 上移，按网格序号 ordinal 错位延迟（0.05s/位）；
 *   - 边框风格：default 无边框单层卡片 / gradient 渐变边框（外层衬底 + 内层盖板双层结构）；
 *   - backStyle：default 无背景 / gradientBackground 左上角主题色渐变背景（::before 伪元素实现，随 --primary 换肤）/ transparent 透明背景（移除卡片底色）；
 *   - onClick / tooltip：整卡可点击场景直接传给根元素（自动附带手型光标 + 悬停提示），无需再套一层 div。
 * 使用场景：列表页 / 仪表盘等卡片网格的批量入场展示，经 Card/index.ts 聚合导出。
 * @author Lensgcx (GaoCangxiong)
 */
import { forwardRef, type CSSProperties, type MouseEventHandler, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { cn } from '../../../../utils/cn';

/** Card 通用卡片入参 */
export type AnimCardProps = {
  /** 网格序号，用于入场动画错位延迟（从 0 起算） */
  ordinal?: number;
  /** 卡片主体内容插槽 */
  children?: ReactNode;
  /** 附加到卡片根元素的 class */
  className?: string;
  /** 卡片边框风格：default 无边框 / lightBorder 浅灰边框 / gradient 渐变边框 / shadow 投影阴影，默认 default */
  borderStyle?: 'default' | 'lightBorder' | 'shadow' | 'gradient';
  /** 渐变边框角度（度），仅 gradient 模式生效，默认 135（左上角对角线） */
  gradBorderAngle?: number;
  /** 卡片背景风格：default 无额外背景 / gradientBackground 渐变背景（左上角淡蓝色径向渐变 + 顶部白色线性高光）/ transparent 透明背景（移除 card-surface 底色），默认 default */
  backStyle?: 'default' | 'gradientBackground' | 'transparent';
  /** 卡片根元素 id（用于锚点定位、测试选择器等） */
  id?: string;
  /** 附加到卡片根元素的内联样式 */
  style?: CSSProperties;
  /** 卡片点击回调；传入后根元素可点击并自动附带 cursor-pointer（整卡可点的场景，无需再套一层 div） */
  onClick?: MouseEventHandler<HTMLDivElement>;
  /** 卡片悬停提示文案（映射到根元素原生 title，鼠标悬停时展示） */
  tooltip?: string;
  /** 无障碍标签，用于容器类卡片的语义标识 */
  'aria-label'?: string;
  /** 无障碍忙碌态，用于标记内容加载中 */
  'aria-busy'?: boolean;
  /** 根元素语义角色，用于弹层等容器场景 */
  role?: string;
};

const baseStyle = 'relative flex overflow-hidden rounded-lg min-h-[110px]';

// 背景风格对应的 CSS 类名（default 卡片底色；gradientBackground 底色 + 渐变高光；transparent 无底色，均见 style/classify/card.scss）
const backStyleStyles = {
  default: 'card-surface',
  gradientBackground: 'card-surface card-gradient-surface',
  transparent: '',
} as const;


// 边框风格对应的 CSS 类名（default 无边框单层卡片；lightBorder 浅灰描边；gradient 渐变描边；shadow 投影，均见 style/classify/card.scss）
const borderStyleStyles = {
  default: '',
  lightBorder: 'card-light-border',
  gradient: 'card-gradient-border',
  shadow: 'card-shadow',
} as const;

const AnimCard = forwardRef<HTMLDivElement, AnimCardProps>(function AnimCard({
  ordinal = 0,
  className,
  borderStyle = 'default',
  gradBorderAngle = 135,
  backStyle = 'default',
  id,
  style,
  onClick,
  tooltip,
  'aria-label': ariaLabel,
  'aria-busy': ariaBusy,
  role,
  children,
}, ref) {

  // 渐变模式：default/gradientBackground 的背景类自带底色，transparent 无底色；card-gradient-border 只用 ::after 画 1px 描边
  if (borderStyle === 'gradient') {
    return (
      <motion.div
        className={cn(
          'hrs-animCard',
          baseStyle,
          borderStyleStyles.gradient,
          backStyleStyles[backStyle],
          onClick && 'cursor-pointer',
          className,
        )}
        style={{ '--card-border-angle': `${gradBorderAngle}deg`, ...style } as CSSProperties}
        id={id}
        onClick={onClick}
        title={tooltip}
        ref={ref}
        aria-label={ariaLabel}
        aria-busy={ariaBusy}
        role={role}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut', delay: ordinal * 0.05 }}
      >
        {/* 开启渐变高光时内容需提到 z-10，避免被 ::before 遮挡；描边挂在 ::after，不覆盖内容区。 */}
        {backStyle === 'gradientBackground' ? (
          <div className="relative z-10 flex-1 min-w-0">{children}</div>
        ) : (
          children
        )}
      </motion.div>
    );
  }

  // 默认模式：单层卡片
  return (
    <motion.div
      className={cn(
        'hrs-animCard',
        baseStyle,
        borderStyleStyles[borderStyle],
        backStyleStyles[backStyle],
        onClick && 'cursor-pointer',
        className,
      )}
      id={id}
      style={style}
      onClick={onClick}
      title={tooltip}
      ref={ref}
      aria-label={ariaLabel}
      aria-busy={ariaBusy}
      role={role}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut', delay: ordinal * 0.05 }}
    >
      {/*
        开启渐变背景时：::before 伪元素（absolute + z-0）会盖住无定位内容，
        需将内容提升到 z-10 之上，flex-1/min-w-0 保证其在 flex 容器内铺满。
      */}
      {backStyle === 'gradientBackground' ? (
        <div className="relative z-10 flex-1 min-w-0">{children}</div>
      ) : (
        children
      )}
    </motion.div>
  );
});

export default AnimCard;
