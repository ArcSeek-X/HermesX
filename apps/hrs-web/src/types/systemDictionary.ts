/**
 * 字典页面与 API 共用的数据契约：分类、字典值、编辑上下文及分页筛选。
 * 分组树节点定义在 dictCategoryTree.types.ts，由字典树组件维护。
 */
import type { DictCategoryDef } from '@/pages/SystemMode/dictManagementPage/components/DictCategoryTree/dictCategoryTree.types';

/** 固定标签样式，不依赖字典查询自身。 */
export type DictTagCode =
  "default" | "primary" | "success" | "warning" | "danger";
/** 可信审计字段，前端不回写；分组树节点也复用该契约。 */
export interface DictAuditDef {
  /** 记录主键。 */ id: number;
  /** 企业归属，当前为空。 */ enterpriseId: number | null;
  /** 组织归属，当前为空。 */ organizationId: number | null;
  /** 创建人。 */ createBy: string;
  /** 更新人。 */ updateBy: string;
  /** 创建UTC时间。 */ createTime: string;
  /** 更新UTC时间。 */ updateTime: string;
}
/** 分类归属分组，本身为平铺记录。 */
export interface DictTypeDef extends DictAuditDef {
  /** 所属分组。 */ categoryId: number;
  /** 分类名称。 */ dictTypeName: string;
  /** 业务引用编码。 */ dictTypeCode: string;
  /** 1启用，0停用。 */ status: number;
  /** 分类备注。 */ dictTypeRemark: string | null;
}
/** 分类下的具体字典值。 */
export interface DictDataDef extends DictAuditDef {
  /** 所属分类。 */ dictTypeId: number;
  /** 显示标签。 */ dictLabel: string;
  /** 稳定保存值。 */ dictValue: string;
  /** 显示顺序。 */ sort: number;
  /** 1启用，0停用。 */ status: number;
  /** 标签语义样式。 */ dictTag: DictTagCode;
  /** 是否默认，JSON使用布尔。 */ isDefault: boolean;
  /** 值备注。 */ dictRemark: string | null;
}
/** 当前业务实体种类。 */
export type DictKindCode = "category" | "type" | "data";
/** 管理行联合，渲染按kind收敛。 */
export type DictRowDef = DictCategoryDef | DictTypeDef | DictDataDef;
/** 表单只承载可写标量，业务DTO由服务端校验。 */
export type DictFormDef = Record<string, string | number | boolean | null>;
/** common分页结构。 */
export interface DictPageDef<T> {
  /** 当前页。 */ list: T[];
  /** 总记录。 */ total: number;
  /** 总页数。 */ pages: number;
  /** 页码。 */ pageNum: number;
  /** 页容量。 */ pageSize: number;
}
/** 与公共筛选器共用条件契约，页面无需二次转换。 */
export type { SearchFilterDef as DictFilterDef } from '@/components/common/SearchConditions';
/** 编辑上下文，不在API层持有UI状态。 */
export interface DictEditorDef {
  /** 实体种类。 */ kind: DictKindCode;
  /** 编辑主键，新增为空。 */ id: number | null;
  /** 初始可写字段。 */ fields: DictFormDef;
}
/** 业务下拉项，不含审计或内部主键。 */
export interface DictOptionDef {
  /** 显示文案。 */ dictLabel: string;
  /** 业务保存值。 */ dictValue: string;
  /** 排序。 */ sort: number;
  /** 标签样式。 */ dictTag: DictTagCode;
  /** 默认值建议，不自动覆盖草稿。 */ isDefault: boolean;
}
/** 分类状态与有效选项，空选项不等于请求失败。 */
export interface DictOptionsDef {
  /** 稳定分类编码。 */ dictTypeCode: string;
  /** 分类名称。 */ dictTypeName: string;
  /** 分类有效性。 */ status: number;
  /** 完整有效选项。 */ options: DictOptionDef[];
}
