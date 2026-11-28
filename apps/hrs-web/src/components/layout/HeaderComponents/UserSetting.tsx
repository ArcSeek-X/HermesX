/**
 * @file UserSetting.tsx
 * @description 右上角「个人设置」入口：齿轮按钮触发 HrsDropdown（个人设置 / 系统设置 / 系统关于 / 退出登录），
 *   退出登录复用 ConfirmDialog 二次确认后走 useAuth().logout()。
 * @author Lensgcx (GaoCangxiong)
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar } from '@heroui/react';
import { Info, LogOut, Settings2, User, UserCog } from 'lucide-react';
import { HrsButton, HrsDropdown, type HrsDropdownSectionDef } from '@components';
import { useAuth } from '../../../hooks';
import { uninstallAsyncRoutes } from '../../../router/routeRegistration';
import { useUiLanguage } from '../../../contexts/UiLanguageContext';
import { ConfirmDialog } from '../..';

export const UserSetting = () => {
  // 是否开启登录鉴权（未开启则不显示「退出登录」）
  const { authEnabled, logout } = useAuth();
  // 国际化文案 hook
  const { t } = useUiLanguage();
  // 路由跳转 hook
  const navigate = useNavigate();
  // 退出登录「二次确认」弹窗的开关状态，与下拉菜单解耦；菜单显隐由 HrsDropdown 内部处理。
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // 用户设置菜单：常规项与退出登录分区展示；退出登录仅在开启鉴权时显示，并用危险配色。
  const userSettingSectionsData: HrsDropdownSectionDef[] = [
    {
      content: [
      {
        code: 'personal',
        label: t('layout.header.userSettings.personal'),
        iconNode: <User size={14} aria-hidden="true" />,
        actionFn: () => navigate('/settings'),
      },
      {
        code: 'system',
        label: t('layout.header.userSettings.system'),
        iconNode: <Settings2 size={14} aria-hidden="true" />,
        actionFn: () => navigate('/settings'),
      },
      {
        code: 'about',
        label: t('layout.header.userSettings.about'),
        iconNode: <Info size={14} aria-hidden="true" />,
        actionFn: () => undefined,
      }],
    },
    ...(authEnabled
      ? [{ content: [{
          code: 'logout',
          label: t('layout.header.userSettings.logout'),
          iconNode: <LogOut size={14} aria-hidden="true" />,
          variant: 'danger' as const,
          actionFn: () => setShowLogoutConfirm(true),
        }] }]
      : []),
  ];

  return (
    <div>
      <HrsDropdown
        triggerNode={
          <HrsButton
            variant="ghost"
            aria-label={t('layout.header.userSettings')}
            title={t('layout.header.userSettings')}
            className="h-9 w-9 rounded-[10px] border border-solid border-border/70 bg-card/80 px-0 text-secondary-text shadow-soft-card hover:bg-hover hover:text-foreground"
          >
            <UserCog className="h-4 w-4" />
          </HrsButton>
        }
        menuHeaderNode={
          <div className="px-3 pt-3 pb-2">
            <div className="flex items-center gap-2">
              <Avatar size="sm">
                <Avatar.Fallback delayMs={600}>G.</Avatar.Fallback>
              </Avatar>
              <div className="flex flex-col gap-0">
                <p className="text-sm leading-5 font-medium">Gao CangXiong</p>
                <p className="text-xs leading-none text-muted">Lensgcx@163.com</p>
              </div>
            </div>
          </div>
        }
        menuAriaLabelMsg={t('layout.header.userSettings')}
        menuSectionsData={userSettingSectionsData}
      />

      <ConfirmDialog
        isOpen={showLogoutConfirm}
        title={t('layout.logoutTitle')}
        message={t('layout.logoutMessage')}
        confirmText={t('layout.logoutConfirm')}
        cancelText={t('common.cancel')}
        isDanger
        onConfirm={async () => {
          setShowLogoutConfirm(false);
          try {
            await logout();
          } finally {
            // 清空业务路由（业务路由以持久化为权威源，清空即无业务路由），再回登录页
            uninstallAsyncRoutes();
            navigate('/login');
          }
        }}
        onCancel={() => setShowLogoutConfirm(false)}
      />
    </div>
  );
};
