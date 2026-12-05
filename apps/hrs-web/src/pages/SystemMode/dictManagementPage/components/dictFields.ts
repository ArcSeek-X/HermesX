/**
 * @file dictFields.ts
 * @description 可写字段与默认值单一来源，防止编辑表单把审计字段回写服务端。
 * @author Lensgcx (GaoCangxiong)
 */
import type {
  DictFormDef,
  DictKindCode,
  DictRowDef,
} from "@/types/systemDictionary";
/** 创建各实体独立草稿，调用方覆盖当前父节点。 */
export function createDictFieldsFn(
  dictKindCode: DictKindCode,
  dictParentIdCode = 0,
): DictFormDef {
  if (dictKindCode === "category")
    return {
      parentId: dictParentIdCode,
      dictCategoryName: "",
      dictCategoryCode: "",
      sort: 0,
      dictCategoryRemark: null,
    };
  if (dictKindCode === "type")
    return {
      categoryId: dictParentIdCode,
      dictTypeName: "",
      dictTypeCode: "",
      status: 1,
      dictTypeRemark: null,
    };
  return {
    dictTypeId: dictParentIdCode,
    dictLabel: "",
    dictValue: "",
    sort: 0,
    status: 1,
    dictTag: "default",
    isDefault: false,
    dictRemark: null,
  };
}
/** 详情只提取对应可写字段，保留null、0、false。 */
export function buildDictFieldsFn(
  dictKindCode: DictKindCode,
  dictRowData: DictRowDef,
): DictFormDef {
  const dictFieldsData = createDictFieldsFn(dictKindCode);
  for (const dictFieldCode of Object.keys(dictFieldsData))
    dictFieldsData[dictFieldCode] = (dictRowData as unknown as DictFormDef)[
      dictFieldCode
    ];
  return dictFieldsData;
}
