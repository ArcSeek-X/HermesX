/**
 * @file UserIdentityCard.tsx
 * @description 用户身份展示，供表格单元格和可关闭的小卡片复用。
 * @author Lensgcx (GaoCangxiong)
 */
import { useState } from 'react';
import { X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { HrsButton } from '@components/basic/HrsButton';
import femaleAvatar from '@/assets/avatar/default-female-avatar.png';
import maleAvatar from '@/assets/avatar/default-male-avatar.png';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import type { UserRowDef } from '@/types/systemUser';
import { cn } from '@/utils/cn';

/** 单元格与小卡片共用的身份字段，性别用于选择默认头像。 */
type UserIdentityFields = Pick<UserRowDef, 'userName' | 'userAccount'> & Partial<Pick<UserRowDef, 'userAvatar' | 'userSex'>>;

type UserIdentityCellProps = UserIdentityFields & { type?: 'cell'; className?: string };

type UserIdentityNoteCardProps = UserIdentityFields & {
  type: 'noteCard';
  className?: string;
  /** 从零开始的入场顺序，相邻卡片间隔 50 毫秒。 */
  ordinal?: number;
  onClose: () => void;
  closeLabel?: string;
  isCloseDisabled?: boolean;
};

type UserIdentityDetailsCardProps = { type: 'detailsCard'; className?: string };

/** 展示风格及其参数。小卡片由调用方处理关闭，详细卡片预留空白占位。 */
export type UserIdentityCardProps = UserIdentityCellProps | UserIdentityNoteCardProps | UserIdentityDetailsCardProps;

/** 渲染头像、姓名和账号，头像缺失或加载失败时使用本地图。 */
function UserIdentityContent({ userAvatar, userName, userAccount, userSex }: UserIdentityFields) {
  const [failedAvatar, setFailedAvatar] = useState<string>();
  const defaultAvatar = userSex === 1 ? femaleAvatar : maleAvatar;
  const customAvatar = userAvatar?.trim();
  const hasCustomAvatar = Boolean(customAvatar && customAvatar !== failedAvatar);

  return (
    <>
      <img
        className="size-8 shrink-0 rounded-full object-cover"
        src={hasCustomAvatar ? customAvatar : defaultAvatar}
        loading="lazy"
        alt={userName}
        onError={hasCustomAvatar ? () => setFailedAvatar(customAvatar) : undefined}
      />
      <div className="min-w-0">
        <span className="block truncate text-xs text-foreground-dim font-medium" title={userName}>{userName}</span>
        <span className="block truncate text-xs text-foreground-soft" title={userAccount}>{userAccount}</span>
      </div>
    </>
  );
}

/** 无边框的用户身份单元格。 */
function UserIdentityCell({ className, userAvatar, userName, userAccount, userSex }: UserIdentityCellProps) {
  return (
    <div className={cn('flex min-w-0 items-center gap-2', className)}>
      <UserIdentityContent userAvatar={userAvatar} userName={userName} userAccount={userAccount} userSex={userSex} />
    </div>
  );
}

/** 带悬停效果和关闭按钮的用户身份小卡片。 */
function UserIdentityNoteCard({
  className, userAvatar, userName, userAccount, userSex, ordinal = 0, isCloseDisabled, closeLabel, onClose,
}: UserIdentityNoteCardProps) {
  const { t } = useUiLanguage();
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      className={cn(
        'relative flex min-w-0 max-w-full items-center gap-2 rounded-md border border-subtle bg-elevated py-2 ps-2 pe-9 shadow-sm',
        'transition-[background-color,box-shadow] hover:bg-muted hover:shadow-md focus-within:bg-muted focus-within:shadow-md motion-reduce:transition-none',
        className,
      )}
      initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 1, ease: 'easeOut', delay: ordinal * 0.08 }}
    >
      <UserIdentityContent userAvatar={userAvatar} userName={userName} userAccount={userAccount} userSex={userSex} />
      <HrsButton
        className="absolute end-1 top-1 !size-6 !min-w-0 !p-0"
        type="button"
        size="xs"
        variant="ghost"
        isDisabled={isCloseDisabled}
        aria-label={closeLabel ?? `${t('common.close')} ${userName}`}
        onClick={onClose}
      >
        <X size={14} aria-hidden="true" />
      </HrsButton>
    </motion.div>
  );
}

/** 详细卡片的空白占位。 */
function UserIdentityDetailsCard({ className }: UserIdentityDetailsCardProps) {
  return <div className={cn('min-h-12 min-w-0', className)} aria-hidden="true" />;
}

/** 根据类型渲染对应的用户身份组件。 */
export function UserIdentityCard(props: UserIdentityCardProps) {
  switch (props.type) {
    case 'noteCard':
      return <UserIdentityNoteCard {...props} />;
    case 'detailsCard':
      return <UserIdentityDetailsCard {...props} />;
    default:
      return <UserIdentityCell {...props} />;
  }
}
