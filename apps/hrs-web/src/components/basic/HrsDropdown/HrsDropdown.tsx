/**
 * @file HrsDropdown.tsx
 * @description 数据驱动的通用下拉菜单：调用方提供触发元素 + 分区动作数据，组件渲染完整的 HeroUI Dropdown UI。
 *   职责边界：触发器（样式/显隐/aria-label/禁用）由调用方决定，本组件只负责菜单弹层与动作渲染。
 *   菜单只描述操作，不含业务请求或确认弹窗，回调由业务方在 actionFn 内实现。
 * @author Lensgcx (GaoCangxiong)
 */
import type { ReactNode } from 'react';
import { cn } from '../../../utils/cn';
import { Description, Dropdown, Header, Label, Separator } from '@heroui/react';

/** 菜单只描述操作，不包含业务请求或删除确认。 */
export interface HrsDropdownActionDef {
  /** 当前菜单内唯一的操作标识，对应 Dropdown.Item 的 id 与 disabledKeys。 */
  code: string;
  /** 展示及可访问名称（textValue）。 */
  label: string;
  /** 操作下方补充说明，有值时渲染 Description。 */
  description?: string;
  /** 可选装饰图标，由调用方标注 aria-hidden；在菜单项内占独立一列。 */
  iconNode?: ReactNode;
  /** 操作配色，五种语义色，默认 default。 */
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'danger';
  /** 选择后回调，由业务方打开表单或确认弹窗。 */
  actionFn: () => void;
  /** 单独禁用该项，默认 false；与整体 isDisabledState 叠加生效。 */
  disabled?: boolean;
}

/** 一个操作分区：title 有值时渲染 Header，content 为该区内的动作列表。 */
export interface HrsDropdownSectionDef {
  /** 分区标题，有值时在分区顶部渲染 Header，无值则不渲染。 */
  title?: string;
  /** 该分区内的操作列表。 */
  content: HrsDropdownActionDef[];
}

/** 通用下拉菜单属性。 */
export interface HrsDropdownProps {
  /**
   * 调用方提供的触发元素，自身即菜单触发器（HrsDropdown 不再包一层 Dropdown.Trigger）。
   * 须为可交互元素（如 HrsButton / HeroUI Button）；传原生 button 同样可用。
   * 样式、显隐策略、aria-label、isDisabled 全由调用方决定；
   * HeroUI 会通过 MenuTrigger 注入 aria-haspopup / aria-expanded，调用方可据此保持菜单打开时入口可见。
   */
  triggerNode: ReactNode;
  /** 菜单（Dropdown.Menu）的可访问名称；省略时取组件内默认值「菜单」。 */
  menuAriaLabelMsg?: string;
  /**
   * 菜单上方的自定义区域，渲染在 Popover 内、Dropdown.Menu 之前。
   * 用于放置用户信息卡片、账号摘要等非动作内容；布局与样式由调用方自行控制，组件原样透传。
   */
  menuHeaderNode?: ReactNode;
  /** 按展示顺序排列的操作分区；每个分区渲染为一块，块之间用 Separator 隔开。 */
  menuSectionsData: HrsDropdownSectionDef[];
  /** 整体禁用所有菜单项，默认 false；触发器的禁用由调用方自行处理。 */
  isDisabledState?: boolean;
  /** 菜单字号档位，跟随宿主组件尺寸，默认 sm。 */
  size?: 'sm' | 'md' | 'lg';
}

/**
 * 数据驱动的下拉菜单：渲染触发器挂载点 + 弹层 + 分区菜单。
 * 自身不感知树/表格/卡片等宿主语义，任何「触发器 + 动作列表」场景均可复用。
 */
export function HrsDropdown({
  triggerNode,
  menuAriaLabelMsg = '菜单',
  menuHeaderNode,
  menuSectionsData,
  isDisabledState = false,
  size = 'sm',
}: HrsDropdownProps) {
  // 菜单整体字号：sm/md/lg 分别对应 12/14/16px，lg 额外锁定行高避免换行时行距跳动。
  const menuSizeClassData = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-md leading-6',
  } as const;
  // Label/Description/Header 自带固定字号的 CSS 类，需显式传类覆盖，否则不跟随 size；说明文字比主文字小一档。
  const labelSizeClassData = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-md',
  } as const;
  const descSizeClassData = {
    sm: 'text-xxs',
    md: 'text-xs',
    lg: 'text-sm',
  } as const;
  // 展开所有分区的动作只为计算禁用键，渲染时仍按分组对象逐块输出，保持分区结构。
  const flatActionsData = menuSectionsData.flatMap(sectionData => sectionData.content);
  // Dropdown.Item 的 variant 只支持 default/danger，五种语义色统一用 class 表达；Item 自身继承即可。
  const variantClassData = {
    default: 'text-foreground-dim',
    primary: 'text-primary',
    success: 'text-success',
    warning: 'text-warning',
    danger: 'text-danger',
  } as const;
  // HeroUI 的 Label/Description 是无 layer 的裸类，优先级高于 tailwind utilities，文字色须用 important 覆盖。
  const textColorClassData = {
    default: '!text-foreground-dim',
    primary: '!text-primary',
    success: '!text-success',
    warning: '!text-warning',
    danger: '!text-danger',
  } as const;

  return (
    <Dropdown>
      {/** 触发器由调用方元素自身承担：Dropdown 的 MenuTrigger 会通过 PressResponder 注入按压与 aria 状态，无需再包一层 Dropdown.Trigger（否则会嵌套 button）。 */}
      {triggerNode}
      {/** 弹层贴触发器右下方展开，层级高于普通内容；placement/offset 挂在 Popover 上（Dropdown 根不支持）。 */}
      <Dropdown.Popover placement="bottom end" offset={4} className="z-[110] min-w-36 rounded-md border border-subtle bg-elevated p-1 shadow-lg outline-none">
        {/** 自定义头部区域：原样透传，常用于用户信息卡片等展示内容；布局与内边距由调用方掌控。 */}
        {menuHeaderNode}
        {/** 菜单集中管理禁用键与整体字号；单个动作或整体禁用都映射到 disabledKeys。 */}
        <Dropdown.Menu
          aria-label={menuAriaLabelMsg}
          disabledKeys={flatActionsData.filter(actionData => isDisabledState || actionData.disabled).map(actionData => actionData.code)}
          className={cn(menuSizeClassData[size], 'text-foreground-dim outline-none')}
        >
          {/** 每个分区对象渲染为一个 Section，分区间由下方 reduce 插入 Separator。 */}
          {menuSectionsData.map((sectionData, sectionIndexCode) => (
            <Dropdown.Section key={`section-${sectionIndexCode}`}>
              {/** 分区标题有值时才渲染 Header，避免空标题占用行高。 */}
              {sectionData.title && (
                <Header className={cn('px-3 py-1.5 font-medium !text-foreground-dim', descSizeClassData[size])}>
                  {sectionData.title}
                </Header>
              )}
              {/** 逐项渲染动作：id 对应 disabledKeys，variant 决定配色，回调透传给业务层。 */}
              {sectionData.content.map(actionData => {
                const actionVariantCode = actionData.variant ?? 'default';
                return (
                  <Dropdown.Item
                    key={actionData.code}
                    id={actionData.code}
                    textValue={actionData.label}
                    onAction={actionData.actionFn}
                    isDisabled={isDisabledState || actionData.disabled}
                    variant={actionData.variant === 'danger' ? 'danger' : 'default'}
                    className={cn('flex cursor-pointer rounded-md px-3 py-2 mb-1 outline-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50', menuSizeClassData[size], variantClassData[actionVariantCode])}
                  >
                    {/** 图标与 Label 同行居中；Description 缩进到 Label 文字左边缘（size-4 + gap-2 = ml-6）。 */}
                    <div className="flex min-w-0 flex-col">
                      <div className="flex items-center gap-2">
                        <div className="flex size-4 shrink-0 items-center justify-center">
                          {actionData.iconNode}
                        </div>
                        <Label className={cn(labelSizeClassData[size], textColorClassData[actionVariantCode])}>{actionData.label}</Label>
                      </div>
                      {/** 说明文案有值时才渲染，弱化显示以突出动作名。 */}
                      {actionData.description && (
                        <Description className={cn(descSizeClassData[size], textColorClassData[actionVariantCode], 'ml-6 opacity-70')}>{actionData.description}</Description>
                      )}
                    </div>
                  </Dropdown.Item>
                );
              })}
            </Dropdown.Section>
          )).reduce<ReactNode[]>((childrenData, sectionData, sectionIndexCode) => {
            // 首个分区前不加分隔线，其余分区之间插入 Separator 形成视觉分组。
            if (sectionIndexCode > 0) childrenData.push(<Separator key={`separator-${sectionIndexCode}`} className="my-1" />);
            childrenData.push(sectionData);
            return childrenData;
          }, [])}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
