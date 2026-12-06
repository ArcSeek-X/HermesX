/**
 * ListCard —— 通用列表卡片按钮组件
 * 作用：在设置 / 分类导航等场景下，作为可点击的列表项卡片。
 * 由左侧图标、主标题（及可选描述）、右侧计数徽标（或 hover 时的编辑/删除操作）组成，
 * 支持选中态高亮与基于序号的错位入场动画，供多个列表页统一复用。
 *
 * @author Lensgcx (GaoCangxiong)
 */

import type { ComponentType, SVGProps } from 'react';
import { motion } from 'motion/react';
import { Pencil, Trash2, Layers3 } from 'lucide-react';
import { Chip } from '../../../basic/Chip';
import { HrsButton } from '../../../basic/HrsButton';
import { cn } from '../../../../utils/cn';

export interface ListCardProps {
    /** 左侧图标，默认使用 Layers3 */
    icon?: ComponentType<SVGProps<SVGSVGElement>>;
    /** 主标题（必填） */
    title: string;
    /** 次要描述，显示在标题行下方并以左缩进对齐；为空时不渲染 */
    description?: string;
    /** 右侧计数徽标数值，默认 0 */
    count?: number;
    /** 是否选中态，切换左侧图标/标题高亮与左侧边框阴影 */
    isActive?: boolean;
    /** 点击卡片（标题行）触发 */
    onClick?: () => void;
    /** 网格序号，从 0 起算，用于入场动画错位延迟，使卡片逐个淡入上移 */
    ordinal?: number;
    /** 跳过入场动画，用于加载完成后需要立即显示的列表。 */
    skipEntrance?: boolean;
    /** 编辑回调，传入后鼠标移入或键盘聚焦时显示编辑按钮。 */
    onEdit?: () => void;
    /** 删除回调，传入后鼠标移入时显示删除按钮（替代计数徽标） */
    onDelete?: () => void;
}

/**
 * 列表卡片按钮，适用于设置 / 分类导航等场景。
 *
 * 视觉结构（竖向 flex-col，两行）：
 * - 第一行：左侧图标 + 中间标题（弹性占满、左对齐）+ 右侧计数徽标；
 *           当传入 onEdit / onDelete 且鼠标移入时，右侧切换为编辑 / 删除按钮。
 * - 第二行：描述文本，左缩进以与标题对齐；仅在存在 description 时渲染。
 *
 * 交互：通过 isActive 切换选中态样式，onClick 触发选择；
 *       hover 时若提供了操作回调则以按钮替换计数（与计数互斥，不撑宽卡片）。
 * 动画：基于 ordinal 的错位入场（淡入 + 上移）。
 */
export function ListCard({
    icon: Icon = Layers3,
    title,
    description,
    count = 0,
    isActive = false,
    onClick,
    ordinal = 0,
    skipEntrance = false,
    onEdit,
    onDelete,
}: ListCardProps) {
    const hasActions = Boolean(onEdit || onDelete);
    const Card = skipEntrance ? 'div' : motion.div;
    const entranceProps = skipEntrance ? {} : {
        initial: { opacity: 0, y: 12 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.4, ease: 'easeOut' as const, delay: ordinal * 0.05 },
    };
    return (
        // 注意：根元素使用 div 而非 button，避免「button 嵌套 button」
        // （内部编辑 / 删除按钮本身是 <button>，若根也是 button 会触发 hydration 错误）。
        // 通过 role="button" + tabIndex + 键盘事件保留可点击卡片的可访问性。
        <Card
            {...entranceProps}
            role="button"
            tabIndex={0}
            className={cn(
                'group flex w-full min-w-[9rem] flex-col items-stretch rounded-md border gap-1 px-3 pt-2 pb-3 text-left',
                'transition-colors duration-150 motion-reduce:transition-none cursor-pointer outline-none',
                'focus-visible:ring-2 focus-visible:ring-primary-glow',
                'lg:min-w-0 lg:w-full lg:items-stretch',
                isActive
                    ? 'border-primary-glow bg-primary-subtle shadow-[inset_3px_0_0_hsl(var(--primary)/0.74)]'
                    : 'border-transparent bg-transparent hover:bg-primary-faint',
            )}
            onClick={onClick}
            onKeyDown={(e) => {
                if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ') && onClick) {
                    e.preventDefault();
                    onClick();
                }
            }}
            aria-current={isActive ? 'page' : undefined}
        >
            {/* 第一行：左图标 + 中标题 + 右计数/操作按钮 */}
            <div className="flex min-w-0 w-full items-center h-7 gap-3">
                <Icon
                    className={cn('h-4 w-4 shrink-0', isActive ? 'text-[hsl(var(--primary))]' : 'text-muted-text')}
                    aria-hidden="true"
                />
                {/* 中：主标题（弹性占满、左对齐，超长截断） */}
                <span className="min-w-0 flex-1">
                    <span className={cn('block truncate text-sm font-medium', isActive ? 'text-foreground' : 'text-secondary-text')}>
                        {title}
                    </span>
                </span>
                <span className="grid shrink-0 items-center justify-items-end">
                    <Chip
                        color={isActive ? 'accent' : 'default'}
                        variant={isActive ? 'primary' : 'secondary'}
                        size="xs"
                        className={cn('col-start-1 row-start-1', hasActions && 'group-hover:invisible group-focus-within:invisible')}
                    >
                        {count}
                    </Chip>
                    {hasActions && (
                        <span
                            className="pointer-events-none col-start-1 row-start-1 flex items-center opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {onEdit ? (
                                <HrsButton
                                    variant="ghost"
                                    size="xs"
                                    onClick={onEdit}
                                    aria-label="编辑"
                                    className="!px-1.5"
                                >
                                    <Pencil className="h-3.5 w-3.5" />
                                </HrsButton>
                            ) : null}
                            {onDelete ? (
                                <HrsButton
                                    variant="ghost"
                                    size="xs"
                                    onClick={onDelete}
                                    aria-label="删除"
                                    className="!px-1.5 text-danger hover:bg-danger/10"
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                </HrsButton>
                            ) : null}
                        </span>
                    )}
                </span>
            </div>
            {/* 第二行：描述，左缩进 ml-7（= 图标宽 16px + gap 12px）以与标题对齐 */}
            {description ? (
                <span className={cn('text-xs ml-7 leading-5 lg:line-clamp-2', isActive ? 'text-secondary-text' : 'text-muted-text')}>
                    {description}
                </span>
            ) : null}
        </Card>
    );
}
