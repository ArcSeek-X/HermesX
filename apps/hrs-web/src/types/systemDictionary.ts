/** 字典管理记录、编辑表单及业务选项的共用类型。分组节点由字典树组件定义。 */
import type { DictCategoryDef } from '@components/common/DictCategoryTree/dictCategoryTree.types';

/** 管理记录和业务选项共用的固定标签样式。 */
export type DictTagCode =
  "default" | "primary" | "success" | "warning" | "danger";

/** 分组、分类和字典值共用的只读记录信息。 */
export interface DictAuditDef {
  id: number;                    // 记录主键。
  enterpriseId: number | null;   // 企业归属，未分配时为 null。
  organizationId: number | null; // 组织归属，未分配时为 null。
  createBy: string;              // 创建人。
  updateBy: string;              // 最后更新人。
  createTime: string;            // 创建时间，UTC。
  updateTime: string;            // 最后更新时间，UTC。
}

/** 字典管理中的分类记录，关联一个分组。 */
export interface DictTypeDef extends DictAuditDef {
  categoryId: number;            // 所属分组的主键。
  dictTypeName: string;          // 分类显示名称。
  dictTypeCode: string;          // 查询选项和业务引用使用的分类编码。
  status: number;                // 1 为启用，0 为停用。
  dictTypeRemark: string | null; // 分类备注，无备注时为 null。
}

/** 字典管理中的单条字典值记录，含维护和审计所需字段。 */
export interface DictDataDef extends DictAuditDef {
  dictTypeId: number;        // 所属分类的主键。
  dictLabel: string;         // 展示给用户的标签。
  dictValue: string;         // 业务保存的字符串键值，保留前导零。
  sort: number;              // 展示排序值。
  status: number;            // 1 为启用，0 为停用。
  dictTag: DictTagCode;      // 标签样式。
  isDefault: boolean;        // 是否标记为该分类的默认项。
  dictRemark: string | null; // 字典值备注，无备注时为 null。
}

/** 字典管理接口的资源种类，分别表示分组、分类和字典值。 */
export type DictKindCode = "category" | "type" | "data";

/** 管理接口可能返回的三类记录，调用方按请求的资源种类识别。 */
export type DictRowDef = DictCategoryDef | DictTypeDef | DictDataDef;

/** 编辑草稿与提交字段的通用结构，具体可写字段按资源种类决定。 */
export type DictFormDef = Record<string, string | number | boolean | null>;

/** 字典管理列表接口的分页结果，T 是单条记录的类型。 */
export interface DictPageDef<T> {
  list: T[];       // 当前页记录。
  total: number;   // 符合查询条件的总记录数。
  pages: number;   // 总页数。
  pageNum: number; // 当前页码，从 1 开始。
  pageSize: number; // 每页容量。
}

/** 字典列表的查询条件，复用公共筛选器输出的字段名、比较符和值。 */
export type { SearchFilterDef as DictFilterDef } from '@/components/common/SearchConditions';

/** 打开字典编辑器所需的操作对象和表单初始值。 */
export interface DictEditorDef {
  kind: DictKindCode;  // 编辑的资源种类。
  id: number | null;  // 编辑时为记录主键，新增时为 null。
  fields: DictFormDef; // 初始可写字段。
}

/** 业务选项接口返回的单条有效选项，仅包含显示和提交所需信息。 */
export interface DictOptionDef {
  dictLabel: string;    // 选项显示文案。
  dictValue: string;    // 选中后提交或保存的字符串键值。
  sort: number;         // 展示排序值。
  dictTag: DictTagCode; // 标签样式。
  isDefault: boolean;   // 建议默认项，由调用方决定是否预选。
}

/** 已存在分类的业务选项查询结果，供单查和批查共用。 */
export interface DictOptionsDef {
  dictTypeCode: string;                  // 业务查询使用的分类编码。
  dictTypeName: string;                  // 分类显示名称。
  state: 'ready' | 'empty' | 'disabled'; // 有有效项、无有效项、分类已停用。
  options: DictOptionDef[];              // 有效选项列表，empty 和 disabled 时为空。
}

/** 批查对每个请求编码返回一组结果，分类不存在时保留该编码及其位置。 */
export type DictBatchOptionsDef = DictOptionsDef | {
  dictTypeCode: string; // 原请求中的分类编码。
  dictTypeName: null;   // 缺失分类没有名称。
  state: 'missing';     // 该编码对应的分类不存在。
  options: [];          // 缺失分类没有选项。
};
