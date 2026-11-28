/**
 * @file TreeItemMenu.tsx
 * @description 树节点的操作菜单适配器：只负责树专有的触发器（悬停/聚焦显隐、触屏常显、尺寸跟随节点），
 *   菜单弹层与动作渲染完全交给通用组件 HrsDropdown。菜单只描述操作，不含业务请求或删除确认。
 * @author Lensgcx (GaoCangxiong)
 */
import { cn } from '../../../utils/cn';
import { Ellipsis } from 'lucide-react';
import { HrsButton } from '../HrsButton';
import { HrsDropdown, type HrsDropdownActionDef, type HrsDropdownSectionDef } from '../HrsDropdown';

/** 兼容别名：树菜单动作定义即通用菜单动作定义，避免调用方随抽取一起改名。 */
export type TreeMenuActionDef = HrsDropdownActionDef;
/** 兼容别名：树菜单分区定义即通用菜单分区定义。 */
export type TreeMenuSectionDef = HrsDropdownSectionDef;

/** TreeItemContent操作插槽的菜单属性。 */
export interface TreeItemMenuProps {
  /** 与树节点一致的尺寸，默认 sm。 */
  size?: 'sm' | 'md' | 'lg';
  /** 触发按钮名称，须包含节点名称以区分不同行。 */
  treeMenuLabelMsg: string;
  /** 按展示顺序排列的操作分区；每个分区渲染为一块，块之间用分隔线隔开。 */
  treeActionsData: TreeMenuSectionDef[];
  /** 写入期间禁用所有菜单操作，默认 false。 */
  isTreeMenuDisabledState?: boolean;
}

/**
 * 悬停或聚焦树节点时展示“…”操作菜单。
 * 触发器显隐强依赖树的 group/tree-row 容器与 hover/focus/触屏策略，因此留在树组件内；
 * 其余（弹层、分区、动作、配色、尺寸字号）由 HrsDropdown 数据驱动渲染。
 */
export function TreeItemMenu({
  size = 'sm',
  treeMenuLabelMsg,
  treeActionsData,
  isTreeMenuDisabledState = false,
}: TreeItemMenuProps) {
  return (
    <HrsDropdown
      menuAriaLabelMsg={treeMenuLabelMsg}
      menuSectionsData={treeActionsData}
      isDisabledState={isTreeMenuDisabledState}
      size={size}
      triggerNode={
        <HrsButton
          aria-label={treeMenuLabelMsg}
          size="xs"
          variant="ghost"
          isDisabled={isTreeMenuDisabledState}
          className={cn('shrink-0 rounded-full p-0 text-foreground-dim opacity-0 group-hover/tree-row:opacity-100 group-focus-within/tree-row:opacity-100 group-data-[focus-visible]/tree-row:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 [@media(hover:none)]:opacity-100', size === 'sm' ? 'size-6' : 'size-7')}
        >
          <Ellipsis size={size === 'lg' ? 20 : size === 'md' ? 18 : 16} aria-hidden="true" className="outline-none" />
        </HrsButton>
      }
    />
  );
}
