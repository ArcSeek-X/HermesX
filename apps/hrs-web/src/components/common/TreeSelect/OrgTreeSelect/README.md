# OrgTreeSelect 组织树下拉选择

`OrgTreeSelect` 用于按组织名称搜索并选择组织。组件优先使用 `treeOption` 提供的组织树。省略该属性时自行加载，加载失败时可在弹层内重试。单选和多选均使用复选框，默认父子节点独立勾选。

`useOrgTreeSelect` 维护组织数据、显式选中项及父子关联规则，`OrgTreeSelect` 提供组织名称匹配规则，并通过 `@components/common/TreeSelect/basicTreeSelect` 的 `BasicTreeSelect` 统一渲染触发器、搜索弹层和节点。调用方提交组织 ID 和 `nodeCascade`，由服务端决定查询或操作范围。

## 1. 快速使用

```tsx
import { useState } from 'react';
import { OrgTreeSelect } from '@components/common/TreeSelect/OrgTreeSelect';

export function OrganizationFilterExample() {
  const [organizationFilter, setOrganizationFilter] = useState<{
    organizationIds: number[];
    nodeCascade: boolean;
  }>({ organizationIds: [], nodeCascade: true });

  return (
    <>
      <OrgTreeSelect
        value={organizationFilter.organizationIds}
        label="负责组织"
        placeholder="请选择组织"
        selectionMode="multiple"
        nodeCascade={organizationFilter.nodeCascade}
        onChange={(organizationIds, _organizationNodes, nodeCascade) =>
          setOrganizationFilter({ organizationIds, nodeCascade })}
      />
      <pre>{JSON.stringify(organizationFilter, null, 2)}</pre>
    </>
  );
}
```

示例使用受控模式，在回调中更新 `value`，并将 ID 和模式组合成请求参数预览。若由组件维护选择，可省略 `value`，用 `defaultValue` 设置初始选择。

## 2. 组件 Props

| 属性 | 类型 | 必填 / 默认值 | 作用 |
| --- | --- | --- | --- |
| `treeOption` | `OrganizationTreeItemDef[]` | 可选 | 使用外部组织树，空数组表示无候选组织；省略时自行查询 |
| `value` | `number[] \| number \| null` | 可选 | 受控选中值。多选传 ID 数组，单选可传单个 ID、单元素数组或 `null` |
| `defaultValue` | `number[] \| number \| null` | 可选 | 非受控模式的初始选择 |
| `selectionMode` | `'single' \| 'multiple'` | `'multiple'` | 单选最多保留一个显式选择，多选可保留多个 |
| `nodeCascade` | `boolean` | `false` | `false` 为父子独立，`true` 启用节点级联 |
| `onChange` | `(organizationIds: number[], organizationNodes: Omit<OrganizationTreeItemDef, 'children'>[], nodeCascade: boolean) => void` | 可选 | 选中 ID 变化时，回传 ID 数组、对应节点（不含 `children`）及当前勾选模式 |
| `isNodeDisabledFn` | `(node: OrganizationTreeItemDef) => boolean` | 可选 | 返回 `true` 时，该节点及其后代不可勾选。请使用模块级函数或 `useCallback` 保持引用稳定 |
| `label` | `string` | 可选 | 触发器上方的可见标签 |
| `description` | `string` | 可选 | 触发器下方的说明 |
| `errorMessage` | `string` | 可选 | 优先于 `description` 显示的错误提示 |
| `placeholder` | `string` | 公共多语言占位文案 | 未选中时显示。传空字符串时使用默认文案 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg'` | `'sm'` | 设置触发器、搜索框和组织树的尺寸档位 |
| `isDisabled` | `boolean` | `false` | 禁用整个控件 |
| `isInvalid` | `boolean` | `false` | 标记表单字段为无效，并应用对应样式 |
| `isRequired` | `boolean` | `false` | 标记字段为必填，提交校验由表单处理 |
| `fullWidth` | `boolean` | `false` | 为 `true` 时铺满父容器。默认宽度为 `w-50` |
| `ariaLabel` | `string` | 公共多语言名称 | 提供触发器和弹层的可访问名称，触发器优先使用可见标签或 `ariaLabelledBy` |
| `ariaLabelledBy` | `string` | 可选 | 无内置 `label` 时，将触发器关联到外部标签的 ID |
| `className` | `string` | 可选 | 根容器的附加类名 |
| `popoverClassName` | `string` | 可选 | 弹层的附加类名 |

## 3. 父子勾选规则

假设组织树为「总部 `1` → 研发中心 `2` → 开发组 `5`」，总部下还有同级分支「市场部 `3`」。以下示例使用多选，所有节点均可用。

| 操作 | 独立模式 `nodeCascade: false` | 关联模式 `nodeCascade: true` |
| --- | --- | --- |
| 从空值勾选总部 `1` | 界面只勾选总部，回传 `[1]` | 界面勾选总部及 `2`、`5`、`3`，回传 `[1]` |
| 先选研发中心 `2`，再选总部 `1` | 两项独立保留，回传 `[2, 1]` | 总部覆盖已选后代，回传 `[1]` |
| 只勾选研发中心 `2` | 只勾选 `2`，回传 `[2]` | 勾选 `2` 及其后代 `5`，总部不勾选，回传 `[2]` |
| 已勾选总部时，点击其下已勾选的研发中心 | 可独立取消研发中心，总部保持勾选 | 研发中心由总部带选，不能单独取消，回调不触发 |
| 在「先选研发中心，再选总部」后取消总部 | 研发中心仍勾选，回传 `[2]` | 总部和随其勾选的后代清除，回传 `[]`。先前被覆盖的 `2` 不会恢复 |

关联模式按完整组织树计算后代，搜索只过滤弹层中可见的节点。由 `isNodeDisabledFn` 禁用的节点及其后代不会被父级带选。多选回显只统计 ID 数组里的显式选择，自动勾选的后代不计入「+ N」。

单选模式始终最多回传一个 ID。关联单选仍会在界面带选可用后代，回调只返回选中节点的 ID。单选发生变化后关闭弹层，多选保持展开。

## 4. 回调与请求参数

| 回调参数 | 含义 |
| --- | --- |
| `organizationIds` | 显式选中的 ID 数组。单选为 `[]` 或 `[id]`。关联模式下，选中的祖先覆盖已选后代 |
| `organizationNodes` | 显式选中节点的自身字段，顺序与 ID 数组一致，已移除 `children`；提交范围以第一个参数的 ID 数组为准 |
| `nodeCascade` | 当前模式。`false` 对应逐个处理传入 ID，`true` 对应按传入 ID 展开子树 |

用户清空选择后，`onChange` 回传 `([], [], 当前模式)`。初次渲染、从外部设置 `value` 或只切换 `nodeCascade` 时，组件不会主动触发 `onChange`。提供模式切换入口的页面应同时更新待提交的模式，并明确保留还是清空当前选择。文档页示例采用切换时清空。

关联模式下勾选总部的请求参数示例：

```json
{ "organizationIds": [1], "nodeCascade": true }
```

由服务端从总部展开其子树。独立模式下分别勾选总部和研发中心的请求参数示例：

```json
{ "organizationIds": [1, 2], "nodeCascade": false }
```

服务端只按传入 ID 处理，不自动纳入其他下级。字段名和空数组的业务含义以目标接口为准。展开后的节点范围、权限和组织状态由服务端按业务规则校验，界面的禁用规则无法代替服务端校验。现有用户资料保存接口的 `organizationId` 表示一个直属组织，仍按该接口契约提交。

## 5. 弹层与表单交互

- 弹层按组织名称搜索，保留匹配节点的祖先路径。关闭后清除本次搜索词和临时展开状态，保留选择结果。
- 单选显示已选组织名称。多选以可移除的标签展示首个选中组织，其余项折叠为「+ N」。
- 默认宽度为 `w-50`。在已有表单布局中可设置 `fullWidth`，由父容器控制宽度。弹层高度随内容和可视空间调整。
- 可直接用 `label` 显示字段标题，也可在外部已有标题时用 `ariaLabelledBy` 关联。错误文案由 `errorMessage` 控制，无效样式由 `isInvalid` 控制。

## 6. 目录与文件职责

| 路径 | 职责 |
| --- | --- |
| `OrgTreeSelect.tsx` | 渲染表单字段、触发器、搜索弹层和组织树，处理弹层开合与回显 |
| `hooks/useOrgTreeSelect.ts` | 请求组织树、处理禁用和选中状态、计算关联勾选集合、生成回调参数 |
| `index.ts` | 提供组件与公共类型入口 |
| `__tests__/OrgTreeSelect.test.tsx` | 验证组件交互、父子勾选模式和回调 |
| `hooks/__tests__/useOrgTreeSelect.test.tsx` | 验证数据加载、禁用和受控状态等行为 |

## 7. 完整 Demo

页面提供单选、默认多选与预选三个组织、父子关联切换、尺寸、禁用和表单字段示例。父子关联示例会实时展示 `nodeCascade`、选中 ID 和节点摘要。[OrgTreeSelect 组件示例](http://localhost:1022/docs/component/orgTreeSelect)
