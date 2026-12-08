/**
 * @file types.ts
 * @description 数据驱动树的公开契约；业务数据通过data携带，组件不请求接口。
 * @author Lensgcx (GaoCangxiong)
 */
import type { FileTreeProps } from '@heroui-pro/react/file-tree';
import type { ComponentType, Ref } from 'react';
import type { Key, Selection } from 'react-aria-components';
import type { TreeMenuSectionDef } from './TreeItemMenu';

/** 一条树节点；id须全树唯一，children为空或省略时为叶节点。 */
export interface TreeNodeDef<T = unknown> {
  /** 全树唯一标识，字符串和数字属于不同标识。 */
  id: Key;
  /** 节点名称，同时用于键盘文字定位和可访问名称。 */
  label: string;
  /** 图标名称，匹配内置注册表或iconComponentsData；未知名称不显示图标。 */
  icon?: string;
  /** 展开时替换图标的名称，默认沿用icon。 */
  expandedIcon?: string;
  /** 下级节点，默认无下级。 */
  children?: TreeNodeDef<T>[];
  /** 业务原始记录，组件只随回调透传。 */
  data?: T;
  /** 禁用该节点，默认false；禁用祖先下的节点也不可交互或移动。 */
  isDisabled?: boolean;
}

/** 可通过名称注册额外图标；图标应接受className和aria-hidden。 */
export type TreeIconComponents = Record<string, ComponentType<{ className?: string; 'aria-hidden'?: boolean }>>;

/** 拖放完成时的位置信息，目标id仍指移动前的目标节点。 */
export interface TreeMoveDef {
  /** 实际移动的顶层节点标识，父子同时选中时只移动父节点。 */
  nodeIdsData: Key[];
  /** 放置目标节点。 */
  targetIdCode: Key;
  /** on表示作为目标的最后一个子节点，before/after表示同级插入。 */
  positionCode: 'before' | 'after' | 'on';
}

/** 拖放必须由调用方接收新数组；不提供仅修改组件内部副本的模式。 */
type TreeDragProps<T> = {
  /** 是否允许树内拖放，默认false；不接受外部树或文件拖入。 */
  isDraggable?: false;
  /** 可选数据变更回调，非拖放模式不会调用。 */
  onItemsChange?: (treeNodesData: TreeNodeDef<T>[], treeMoveData: TreeMoveDef) => void;
} | {
  isDraggable: true;
  onItemsChange: (treeNodesData: TreeNodeDef<T>[], treeMoveData: TreeMoveDef) => void;
};

/** 数据驱动树的完整参数清单；核心交互显式配置，通用辅助属性按本清单透传。 */
export type TreeProps<T = unknown> = TreeDragProps<T> & {
  /** 嵌套节点数组，必填；替换数组即可更新树，不修改入参。 */
  items: TreeNodeDef<T>[];
  /** 根元素DOM标识，默认不设置。 */
  id?: string;
  /** 根元素引用，用于定位、滚动或聚焦，默认不设置。 */
  ref?: Ref<HTMLDivElement>;
  /** 根元素样式类，也可用函数按树的原生状态返回类名，默认无附加类。 */
  className?: FileTreeProps<TreeNodeDef<T>>['className'];
  /** 根元素内联样式或原生状态样式函数，默认无附加样式。 */
  style?: FileTreeProps<TreeNodeDef<T>>['style'];
  /** 树的可访问名称，与aria-labelledby至少提供一项。 */
  'aria-label'?: string;
  /** 提供名称的元素id，与aria-label至少提供一项。 */
  'aria-labelledby'?: string;
  /** 提供补充说明的元素id，默认无。 */
  'aria-describedby'?: string;
  /** 标记数据正在更新，仅用于可访问性，不负责禁用或显示加载界面。 */
  'aria-busy'?: boolean;
  /** 节点尺寸，默认sm；md/lg依次增大文字、间距及图标。 */
  size?: 'sm' | 'md' | 'lg';
  /** 选择模式：none不选择，single单选，multiple多选，默认none。 */
  selectionMode?: 'none' | 'single' | 'multiple';
  /** 受控选中标识集合；'all'表示全选，默认非受控。 */
  selectedKeys?: 'all' | Iterable<Key>;
  /** 非受控模式的初始选择，仅初始化使用，默认无选中项。 */
  defaultSelectedKeys?: 'all' | Iterable<Key>;
  /** 选择变化回调，接收选中集合或'all'，默认不处理。 */
  onSelectionChange?: (treeSelectedIdsData: Selection) => void;
  /** 是否禁止取消最后一个选中项，默认false；不自动选择初始节点。 */
  disallowEmptySelection?: boolean;
  /** 受控展开标识集合，默认非受控。 */
  expandedKeys?: Iterable<Key>;
  /** 非受控模式的初始展开集合，仅初始化使用，默认全部折叠。 */
  defaultExpandedKeys?: Iterable<Key>;
  /** 展开变化回调，接收当前展开节点集合，默认不处理。 */
  onExpandedChange?: (treeExpandedIdsData: Set<Key>) => void;
  /** 禁用节点标识，后代同时禁用，默认无。 */
  disabledKeys?: Iterable<Key>;
  /** 层级引导线：true常显、false隐藏、hover悬停显示，默认true。 */
  showGuideLines?: boolean | 'hover';
  /** 是否关闭展开动画，默认false；同时尊重系统减少动态效果偏好。 */
  reduceMotion?: boolean;
  /** 空树内容的渲染函数，默认使用底层组件行为。 */
  renderEmptyState?: FileTreeProps<TreeNodeDef<T>>['renderEmptyState'];
  /** 额外的节点渲染依赖；原数组未变但外部展示数据变化时用于更新缓存，默认无。 */
  dependencies?: readonly unknown[];
  /** 自动聚焦配置，沿用FileTree的boolean/first/last语义，默认false。 */
  autoFocus?: FileTreeProps<TreeNodeDef<T>>['autoFocus'];
  /** 节点激活动作，接收节点标识；触发规则沿用原生组件，默认不处理。 */
  onAction?: (treeIdCode: Key) => void;
  /** 选择模式非none时显示checkbox，默认true；false改为点击行选择。 */
  showCheckboxes?: boolean;
  /** 是否禁用整棵树（含操作菜单和拖放），默认false。 */
  isDisabled?: boolean;
  /** 按节点生成操作菜单；返回空数组时不显示“…”入口。 */
  nodeActionsFn?: (treeNodeData: TreeNodeDef<T>) => TreeMenuSectionDef[];
  /** 可访问的操作按钮名称，默认“节点名称 · 操作”。 */
  nodeActionsLabelFn?: (treeNodeData: TreeNodeDef<T>) => string;
  /** 按名称扩展或覆盖内置图标，不影响其他树实例。 */
  iconComponentsData?: TreeIconComponents;
};
