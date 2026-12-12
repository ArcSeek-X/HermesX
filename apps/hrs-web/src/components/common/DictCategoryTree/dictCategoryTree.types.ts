/** 字典树的数据契约与对外接口：分组节点、选择通知、树组件参数。 */
import type { TreeProps } from '@components/basic/Tree';
import type { DictAuditDef } from '@/types/systemDictionary';

/** 分组只通过parentId构建层级，树组件以该结构渲染并管理节点。 */
export interface DictCategoryDef extends DictAuditDef {
  /** 上级分组，0为根。 */ parentId: number;
  /** 分组名称。 */ dictCategoryName: string;
  /** 稳定分组编码。 */ dictCategoryCode: string;
  /** 同级顺序。 */ sort: number;
  /** 分组备注。 */ dictCategoryRemark: string | null;
  /** 完整子树。 */ children: DictCategoryDef[];
}

/** 分组表单可写字段。 */
export type DictCategoryFieldsDef = Pick<DictCategoryDef,
  'parentId' | 'dictCategoryName' | 'dictCategoryCode' | 'sort' | 'dictCategoryRemark'>;

export interface DictCategoryEditorDef {
  id: number | null;
  fields: DictCategoryFieldsDef;
}

export interface DictCategoryEditorProps {
  dictEditorData: DictCategoryEditorDef;
  dictCategoriesData: DictCategoryDef[];
  dictErrorData: unknown;
  isDictWritingState: boolean;
  submitDictFormFn: (dictFieldsData: DictCategoryFieldsDef) => void;
  closeDictEditorFn: () => void;
}

/** 加载或分组写入后的只读业务通知；不包含内部操作方法。 */
export interface DictCategoryTreeChangeDef {
  /** loaded为查询，其他值表示已经提交成功的分组操作。 */
  actionCode: 'loaded' | 'created' | 'updated' | 'deleted';
  /** 当前树快照，供分类编辑器生成所属分组选项，调用方不得修改。 */
  dictCategoriesData: DictCategoryDef[];
  /** 当前选中分组ID，0表示全部分组。 */
  dictCategoryId: number;
  /** 当前分组业务编码，空字符串表示全部。 */
  dictCategoryCode: string;
  /** 本次操作是否清除了失效选择，供关联列表避免重复刷新。 */
  isSelectionChangedState: boolean;
  /** false表示写入成功但树刷新失败，此时快照仍是上次查询结果。 */
  isFreshState: boolean;
}

/** 独立字典树参数；直接使用<DictCategoryTree />即可完成分组管理。 */
export interface DictCategoryTreeProps {
  /** 选中分组通知：ID用于编辑归属，编码用于列表查询；全部为0和空字符串。 */
  onDictCategoryChangeFn?: (dictCategoryId: number, dictCategoryCode: string) => void;
  /** 查询/写入后的通知；可返回false表示关联列表刷新失败，不重放分组写入。 */
  onDictTreeChangeFn?: (dictChangeData: DictCategoryTreeChangeDef) => void | boolean | Promise<void | boolean>;
  /** 外部业务写入时可禁用交互，默认false；内部写入自动禁用。 */
  isDictDisabledState?: boolean;
  /** 基础树尺寸，默认sm。 */
  size?: TreeProps['size'];
  /** 滚动容器附加样式，卡片及宽度由使用方组合。 */
  className?: string;
}
