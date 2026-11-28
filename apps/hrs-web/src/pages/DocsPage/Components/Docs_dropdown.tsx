/**
 * @file Docs_dropdown.tsx
 * @description HrsDropdown 组件文档演示页：基础用法、分区与分隔线、语义配色、说明文案、单项禁用与整体禁用。
 * @author Lensgcx (GaoCangxiong)
 */
import React from 'react';
import { Ellipsis, Pencil, Plus, Trash2, Copy, ChevronDown } from 'lucide-react';
import { Avatar } from '@heroui/react';
import { HrsButton, HrsDropdown, type HrsDropdownSectionDef } from '@components';
import { AppPage } from '@components/layout/AppPage';
import { useUiLanguage } from '../../../contexts/UiLanguageContext';
import { DocsSection } from '../DocsSection';

/** 触发器形态一：纯图标（横向三点），紧凑、带可访问名称。 */
function IconTrigger({ labelMsg }: { labelMsg: string }) {
  return (
    <HrsButton size="xs" variant="ghost" aria-label={labelMsg}>
      <Ellipsis size={16} aria-hidden="true" />
    </HrsButton>
  );
}

/** 触发器形态二：纯文字按钮，浅灰圆角底 + 主色文字（与 HeroUI 文档 Actions 按钮同款）。 */
function TextTrigger({ labelMsg }: { labelMsg: string }) {
  return (
    <HrsButton size="sm" variant="primary">
      {labelMsg}
    </HrsButton>
  );
}

/** 触发器形态三：图标 + 文字，下拉箭头贴合 Dropdown 语义。 */
function IconTextTrigger({ labelMsg }: { labelMsg: string }) {
  return (
    <HrsButton size="sm" variant="primary-soft">
      <ChevronDown size={16} aria-hidden="true" />
      {labelMsg}
    </HrsButton>
  );
}

/**
 * 数据驱动下拉菜单文档页。
 *
 * HrsDropdown 只接收「触发器 + 分区动作数据」，弹层、分区、分隔线、配色、字号、禁用全部数据驱动。
 * 触发器样式/显隐/aria-label 由调用方决定，组件不感知宿主场景。
 */
export const DocsDropdownPage: React.FC = () => {
  const { t } = useUiLanguage();

  /** 示例一：最简用法——单分区、带图标的动作。 */
  const basicSectionsData: HrsDropdownSectionDef[] = [
    { content: [
      { code: 'edit', label: '编辑', iconNode: <Pencil size={14} aria-hidden="true" />, actionFn: () => undefined },
      { code: 'copy', label: '复制', iconNode: <Copy size={14} aria-hidden="true" />, actionFn: () => undefined },
    ] },
  ];

  /** 示例二：多分区 + 分区标题 + 自动分隔线 + 说明文案 + 五种语义色。 */
  const richSectionsData: HrsDropdownSectionDef[] = [
    { title: '常规操作', content: [
      { code: 'add', label: '新增下级', description: '在该节点下新增分组', iconNode: <Plus size={14} aria-hidden="true" />, variant: 'primary', actionFn: () => undefined },
      { code: 'edit', label: '编辑', iconNode: <Pencil size={14} aria-hidden="true" />, variant: 'success', actionFn: () => undefined },
    ] },
    { title: '危险操作', content: [
      { code: 'delete', label: '删除', description: '请确保该节点下没有子节点', iconNode: <Trash2 size={14} aria-hidden="true" />, variant: 'danger', actionFn: () => undefined },
    ] },
  ];

  /** 示例三：单项禁用（复制）与整体禁用的对照。 */
  const disabledSectionsData: HrsDropdownSectionDef[] = [
    { title: '禁用演示', content: [
      { code: 'edit', label: '可编辑', actionFn: () => undefined },
      { code: 'copy', label: '已禁用（单项）', disabled: true, actionFn: () => undefined },
      { code: 'delete', label: '危险且禁用', variant: 'danger', disabled: true, actionFn: () => undefined },
    ] },
  ];

  /** 示例六：账号菜单的动作列表。 */
  const accountSectionsData: HrsDropdownSectionDef[] = [
    { content: [
      { code: 'dashboard', label: 'Dashboard', actionFn: () => undefined },
      { code: 'profile', label: 'Profile', actionFn: () => undefined },
      { code: 'settings', label: 'Settings', iconNode: <ChevronDown size={14} aria-hidden="true" />, actionFn: () => undefined },
      { code: 'logout', label: 'Log Out', variant: 'danger', actionFn: () => undefined },
    ] },
  ];

  return (
    <AppPage>
      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-lg font-semibold text-primary-text">{t('layout.nav.development.docsDropdown.title')}</h1>
          <p className="text-xs text-muted">
            HrsDropdown 是基于 HeroUI Dropdown 的数据驱动操作菜单：调用方只提供触发元素与分区动作数据，
            弹层定位、分区标题、分隔线、说明文案、语义配色与禁用态全部由数据决定。
          </p>
        </header>

        <DocsSection title="示例一：基础用法" description="单分区菜单，动作带图标。触发器用纯图标（HrsButton + Ellipsis），样式与可访问名称完全由调用方传入。">
          <div className="flex items-center gap-3">
            <HrsDropdown
              triggerNode={<IconTrigger labelMsg="基础操作" />}
              menuAriaLabelMsg="基础操作"
              menuSectionsData={basicSectionsData}
            />
            <span className="text-xs text-muted">点击左侧三点按钮展开菜单</span>
          </div>
        </DocsSection>

        <DocsSection title="示例二：分区、说明与语义配色" description="两个分区之间自动插入 Separator；分区 title 渲染为 Header；description 在动作名下弱化显示；variant 支持 default / primary / success / warning / danger。此处触发器用纯文字按钮（Actions）。">
          <div className="flex items-center gap-3">
            <HrsDropdown
              triggerNode={<TextTrigger labelMsg="Actions" />}
              menuAriaLabelMsg="分组操作"
              menuSectionsData={richSectionsData}
              size="sm"
            />
            <span className="text-xs text-muted">新增（primary）、编辑（success）、删除（danger）</span>
          </div>
        </DocsSection>

        <DocsSection title="示例三：单项禁用与整体禁用" description="在动作上设置 disabled 可单独禁用该项；组件 props 的 isDisabledState 会禁用全部菜单项，两者叠加生效。触发器的禁用由调用方自行处理。">
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-3">
              <HrsDropdown
                triggerNode={<IconTextTrigger labelMsg="单项禁用" />}
                menuAriaLabelMsg="单项禁用"
                menuSectionsData={disabledSectionsData}
              />
              <span className="text-xs text-muted">单项禁用</span>
            </div>
            <div className="flex items-center gap-3">
              <HrsDropdown
                triggerNode={<IconTextTrigger labelMsg="整体禁用" />}
                menuAriaLabelMsg="整体禁用"
                menuSectionsData={disabledSectionsData}
                isDisabledState
              />
              <span className="text-xs text-muted">整体禁用（isDisabledState）</span>
            </div>
          </div>
        </DocsSection>

        <DocsSection title="示例四：尺寸档位" description="size 控制菜单文字大小：sm(12px) / md(14px) / lg(16px)，跟随宿主组件尺寸；触发器尺寸由调用方自行匹配。">
          <div className="flex flex-wrap items-center gap-6">
            {(['sm', 'md', 'lg'] as const).map(size => (
              <div key={size} className="flex items-center gap-3">
                <HrsDropdown
                  triggerNode={<IconTrigger labelMsg={`尺寸 ${size}`} />}
                  menuAriaLabelMsg={`尺寸 ${size}`}
                  menuSectionsData={basicSectionsData}
                  size={size}
                />
                <span className="text-xs text-muted">size={size}</span>
              </div>
            ))}
          </div>
        </DocsSection>

        <DocsSection title="示例五：触发器形态自由定制" description="trigger 完全由调用方提供：可以是纯图标、纯文字按钮（浅灰圆角底 + 主色文字，如 Actions）、图标 + 文字，甚至是自定义元素；HrsDropdown 不干涉其样式与交互。">
          <div className="flex flex-wrap items-center gap-8">
            <div className="flex items-center gap-3">
              <HrsDropdown
                triggerNode={<IconTrigger labelMsg="纯图标" />}
                menuAriaLabelMsg="纯图标"
                menuSectionsData={basicSectionsData}
              />
              <span className="text-xs text-muted">纯图标</span>
            </div>
            <div className="flex items-center gap-3">
              <HrsDropdown
                triggerNode={<TextTrigger labelMsg="Actions" />}
                menuAriaLabelMsg="纯文字"
                menuSectionsData={basicSectionsData}
              />
              <span className="text-xs text-muted">纯文字按钮</span>
            </div>
            <div className="flex items-center gap-3">
              <HrsDropdown
                triggerNode={<IconTextTrigger labelMsg="更多操作" />}
                menuAriaLabelMsg="图标加文字"
                menuSectionsData={basicSectionsData}
              />
              <span className="text-xs text-muted">图标 + 文字</span>
            </div>
          </div>
        </DocsSection>

        <DocsSection title="示例六：菜单上方自定义区域" description="通过 menuHeaderNode 在 Popover 内、菜单之前插入任意内容（如用户信息卡片）；内容与布局由调用方掌控，组件原样透传。触发器自身即按钮，头像等非按钮元素须由按钮包裹以保证键盘可访问。">
          <div className="flex items-center gap-3">
            <HrsDropdown
              triggerNode={
                <HrsButton size="sm" variant="ghost" aria-label="账号菜单" className="rounded-full p-0 ring-2 ring-cyan/40">
                  <Avatar size="sm">
                    <Avatar.Fallback delayMs={600}>JD</Avatar.Fallback>
                  </Avatar>
                </HrsButton>
              }
              menuAriaLabelMsg="账号菜单"
              menuHeaderNode={
                <div className="px-3 pt-3 pb-1">
                  <div className="flex items-center gap-2">
                    <Avatar size="sm">
                      <Avatar.Fallback delayMs={600}>JD</Avatar.Fallback>
                    </Avatar>
                    <div className="flex flex-col gap-0">
                      <p className="text-sm leading-5 font-medium">Jane Doe</p>
                      <p className="text-xs leading-none text-muted">jane@example.com</p>
                    </div>
                  </div>
                </div>
              }
              menuSectionsData={accountSectionsData}
              size="sm"
            />
            <span className="text-xs text-muted">点击头像展开账号菜单（含自定义用户信息卡片）</span>
          </div>
        </DocsSection>
      </div>
    </AppPage>
  );
};

export default DocsDropdownPage;
