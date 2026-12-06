/**
 * ApplicationMenu
 *
 * 头部「我的应用」下拉面板：点击触发按钮弹出应用入口列表，使用 HeroUI Popover 处理定位、Portal 与关闭交互。
 * 应用数据来自 MenuStore 的 menuData（由 router/manifest.ts 真源构建），
 * 当前含 productMode（产品）、developmentMode（开发调试）与 systemMode（系统管理）三个模块；
 * 模块级元数据（名称/图标/描述）随 menuData 一并下发，新增模块无需改此组件。
 *
 * 弹层由 Popover 自行 Portal 到 body，避免受父级 stacking context / overflow 影响。
 *
 * @author Lensgcx (GaoCangxiong)
 */
import { useState } from 'react';
import { Popover } from '@heroui/react';
import { LayoutGrid } from 'lucide-react';
import { Chip } from '../../basic/Chip';
import { HrsButton } from '../../basic/HrsButton';
import { AnimCard } from '../../common/Card/AnimCard';
import { useUiLanguage } from '../../../contexts/UiLanguageContext';
import type { UiTextKey } from '../../../i18n/uiText';
import { useMenuStore } from '../../../stores/MenuStore';
import { cn } from '../../../utils/cn';
import type { NavMenuNode } from '../../../types/moduleMenu';
import { menuIconRegistry } from '../SideBar/MenuIcon';

/** 取模块下第一个可用的页面节点，作为卡片内的「常用入口」展示。 */
function findFrequentEntryFn(menuNode: NavMenuNode): NavMenuNode | undefined {
  if (menuNode.menuType === 'page') return menuNode;
  for (const childNode of menuNode.children ?? []) {
    if (childNode.menuStatus === 0) continue;
    const entryNode = findFrequentEntryFn(childNode);
    if (entryNode) return entryNode;
  }
  return undefined;
}

export const ApplicationMenu = () => {
  const { t } = useUiLanguage();
  // 与 ModeSwitch 同路：点击应用项时同步切换当前模块，首页跳转由 SidebarNav 监听
  // currentMenuData 变化的 effect 自动完成（无需在此显式 navigate，避免重复跳转）。
  const setCurrentModuleCode = useMenuStore((s) => s.setCurrentModuleCode);
  // 模块列表直接来自 MenuStore 的 menuData（与菜单数据同步，且已含模块名/图标/描述等元数据）。
  // menuData 在登录后由 buildMenuData 构建，未登录时为空，下拉自然为空。
  const menuData = useMenuStore((s) => s.menuData);
  const currentModuleCode = useMenuStore((s) => s.currentModuleCode);
  const modules = Object.values(menuData);
  const [open, setOpen] = useState(false);


  /** 模块文案：兼容 i18n key 与直写文案（与 ShellHeader 同一兜底策略） */
  const moduleText = (text: string | undefined) =>
    text ? t(text as UiTextKey) || text : '';

  return (
    <Popover isOpen={open} onOpenChange={setOpen}>
      <HrsButton
        className="myApps-popover-button inline-flex h-9 select-none items-center justify-center gap-1.5 rounded-[10px] border border-border/70 bg-card/80 px-3 text-secondary-text shadow-soft-card transition-colors hover:bg-hover hover:text-foreground"
        variant="ghost"
        aria-label={t('layout.header.myApps')}
        title={t('layout.header.myApps')}
      >
        <LayoutGrid className="h-4 w-4" aria-hidden="true" />
        <span
          aria-hidden
          className="hidden text-xs font-semibold leading-none tracking-tight sm:inline"
        >
          {t('layout.header.myApps')}
        </span>
      </HrsButton>

      <Popover.Content
        placement="bottom start"
        offset={8}
        className="myApps-popover-content z-[130] w-[760px] max-w-[calc(100vw-24px)] border-0 bg-transparent p-0 shadow-none"
      >
        <Popover.Dialog className="pt-2">
          <AnimCard
            className="rounded-md border border-border/80 bg-card p-3 shadow-md"
            borderStyle="default"
            backStyle="gradientBackground"
          >
            <div className="px-1 pb-3 text-xs font-medium text-muted-text">{t('layout.header.myApps')}</div>
            <div className="grid gap-3 sm:grid-cols-3">
                {modules.map((module) => {
                  const isActive = module.menuCode === currentModuleCode;
                  const Icon = menuIconRegistry[module.menuIcon ?? ''] ?? LayoutGrid;
                  const frequentEntry = findFrequentEntryFn(module);
                  const FrequentIcon = menuIconRegistry[frequentEntry?.menuIcon ?? ''] ?? LayoutGrid;
                  return (
                    <button
                      key={module.menuCode}
                      type="button"
                      role="menuitem"
                      aria-current={isActive ? 'true' : undefined}
                      onClick={() => {
                        setOpen(false);
                        setCurrentModuleCode(module.menuCode);
                      }}
                      className={cn(
                        'group relative flex h-full min-w-0 flex-col rounded-xl border p-3 text-left transition-colors',
                        isActive
                          ? 'border-transparent bg-primary text-primary-foreground shadow-lg shadow-primary/25'
                          : 'border-border/70 bg-card hover:border-border hover:bg-hover',
                      )}
                    >
                      {isActive && (
                        <span className="absolute right-3 top-3 rounded-full bg-primary-foreground/15 px-2 py-0.5 text-[10px] font-medium">
                          {t('layout.header.myApps.current')}
                        </span>
                      )}
                      <span className={cn('flex min-w-0 items-start gap-2', isActive && 'pr-14')}>
                        <span
                          className={cn(
                            'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                            isActive ? 'bg-primary-foreground/15' : 'bg-primary/10 text-primary',
                          )}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-sm font-semibold">{moduleText(module.menuName)}</span>
                          <span
                            className={cn(
                              'mt-0.5 line-clamp-2 text-xs leading-5',
                              isActive ? 'text-primary-foreground/80' : 'text-secondary-text',
                            )}
                          >
                            {moduleText(module.menuDescription)}
                          </span>
                        </span>
                      </span>
                      <span
                        aria-hidden
                        className={cn('my-2 h-px w-full', isActive ? 'bg-primary-foreground/20' : 'bg-border/60')}
                      />
                      <span
                        className={cn(
                          'text-[10px] font-medium tracking-wide',
                          isActive ? 'text-primary-foreground/70' : 'text-muted-text',
                        )}
                      >
                        {t('layout.header.myApps.frequentEntry')}
                      </span>
                      <Chip
                        size="sm"
                        radius="md"
                        variant="secondary"
                        className={cn(
                          'mt-1 max-w-full self-start',
                          isActive && 'border-primary-foreground/25 bg-primary-foreground/15 text-primary-foreground',
                        )}
                      >
                        <FrequentIcon className="h-3.5 w-3.5 shrink-0 opacity-80" />
                        <span className="truncate">
                          {moduleText((frequentEntry ?? module).menuName)}
                        </span>
                      </Chip>
                    </button>
                  );
                })}
            </div>
          </AnimCard>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
};
