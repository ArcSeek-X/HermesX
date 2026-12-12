/**
 * @file dictionary.ts
 * @description 字典HTTP边界，复用apiClient并校验common响应；不弹窗或管理业务状态。
 * @author Lensgcx (GaoCangxiong)
 */
import axios from "axios";
import apiClient from "@/api";
import type {
  DictFilterDef,
  DictKindCode,
  DictPageDef,
  DictRowDef,
  DictFormDef,
  DictOptionsDef,
} from "@/types/systemDictionary";
import type { DictCategoryDef } from "@components/common/DictCategoryTree/dictCategoryTree.types";
/** 保留服务端业务码，展示层可映射三语消息。 */
export class DictionaryApiError extends Error {
  /** 业务码或本地契约码。 */ readonly resultCode: string;
  /** 创建保留业务语义的异常。 */
  constructor(resultCode: string, errorMsg: string) {
    super(errorMsg);
    this.resultCode = resultCode;
  }
}
/** 收敛未知JSON对象，禁止把null/数组当响应外壳。 */
function requireDictRecordFn(
  dictResponseData: unknown,
): Record<string, unknown> {
  if (
    !dictResponseData ||
    typeof dictResponseData !== "object" ||
    Array.isArray(dictResponseData)
  )
    throw new DictionaryApiError(
      "INVALID_RESPONSE",
      "Invalid dictionary response",
    );
  return dictResponseData as Record<string, unknown>;
}
/** 请求并解包common；失败不返回假空数组，写请求不自动重试。 */
async function queryDictRequestFn(
  dictPathCode: string,
  dictBodyData?: unknown,
): Promise<unknown> {
  try {
    const dictResponseData = await apiClient.request<unknown>({
      url: `/api/system/${dictPathCode}`,
      method: dictBodyData === undefined ? "get" : "post",
      data: dictBodyData,
      skipCache: true,
      handleErrorLocally: true,
    });
    const dictEnvelopeData = requireDictRecordFn(dictResponseData.data);
    if (
      typeof dictEnvelopeData.resultCode !== "string" ||
      typeof dictEnvelopeData.resultMsg !== "string" ||
      !("resultData" in dictEnvelopeData)
    )
      throw new DictionaryApiError(
        "INVALID_RESPONSE",
        "Invalid common response",
      );
    if (dictEnvelopeData.resultCode !== "200")
      throw new DictionaryApiError(
        dictEnvelopeData.resultCode,
        dictEnvelopeData.resultMsg,
      );
    return dictEnvelopeData.resultData;
  } catch (dictErrorData) {
    if (dictErrorData instanceof DictionaryApiError) throw dictErrorData;
    if (axios.isAxiosError(dictErrorData) && dictErrorData.response?.data) {
      const dictFailureData = requireDictRecordFn(dictErrorData.response.data);
      if (
        typeof dictFailureData.resultCode === "string" &&
        typeof dictFailureData.resultMsg === "string"
      )
        throw new DictionaryApiError(
          dictFailureData.resultCode,
          dictFailureData.resultMsg,
        );
    }
    throw new DictionaryApiError(
      "SERVICE_UNAVAILABLE",
      "Dictionary service unavailable",
    );
  }
}
/** 校验每条管理数据及树结构，主键不能静默丢失精度。 */
function parseDictRowFn(
  dictRowData: unknown,
  dictKindCode: DictKindCode,
  dictDepthCode = 1,
  dictVisitedData = new Set<number>(),
): DictRowDef {
  const dictRecordData = requireDictRecordFn(dictRowData);
  const dictNameCode =
    dictKindCode === "category"
      ? "dictCategoryName"
      : dictKindCode === "type"
        ? "dictTypeName"
        : "dictLabel";
  if (
    !Number.isSafeInteger(dictRecordData.id) ||
    Number(dictRecordData.id) < 1 ||
    dictVisitedData.has(Number(dictRecordData.id)) ||
    typeof dictRecordData[dictNameCode] !== "string" ||
    dictDepthCode > 16
  )
    throw new DictionaryApiError("INVALID_RESPONSE", "Invalid dictionary row");
  const dictTextFieldsData =
    dictKindCode === "category"
      ? ["dictCategoryCode"]
      : dictKindCode === "type"
        ? ["dictTypeCode"]
        : ["dictValue", "dictTag"];
  if (
    !dictTextFieldsData.every(
      (dictFieldCode) => typeof dictRecordData[dictFieldCode] === "string",
    )
  )
    throw new DictionaryApiError("INVALID_RESPONSE", "Invalid dictionary text");
  if (
    dictKindCode !== "category" &&
    dictRecordData.status !== 0 &&
    dictRecordData.status !== 1
  )
    throw new DictionaryApiError(
      "INVALID_RESPONSE",
      "Invalid dictionary status",
    );
  if (
    dictKindCode === "type" &&
    (!Number.isSafeInteger(dictRecordData.categoryId) ||
      Number(dictRecordData.categoryId) < 1)
  )
    throw new DictionaryApiError("INVALID_RESPONSE", "Invalid category");
  if (
    dictKindCode === "data" &&
    (!Number.isSafeInteger(dictRecordData.dictTypeId) ||
      Number(dictRecordData.dictTypeId) < 1 ||
      typeof dictRecordData.isDefault !== "boolean" ||
      !["default", "primary", "success", "warning", "danger"].includes(
        String(dictRecordData.dictTag),
      ))
  )
    throw new DictionaryApiError(
      "INVALID_RESPONSE",
      "Invalid dictionary value",
    );
  dictVisitedData.add(Number(dictRecordData.id));
  if (dictKindCode === "category") {
    if (
      !Array.isArray(dictRecordData.children) ||
      !Number.isSafeInteger(dictRecordData.parentId)
    )
      throw new DictionaryApiError(
        "INVALID_RESPONSE",
        "Invalid dictionary tree",
      );
    dictRecordData.children = dictRecordData.children.map((dictChildData) => {
      const dictChildRecordData = parseDictRowFn(
        dictChildData,
        "category",
        dictDepthCode + 1,
        dictVisitedData,
      ) as DictCategoryDef;
      if (dictChildRecordData.parentId !== dictRecordData.id)
        throw new DictionaryApiError(
          "INVALID_RESPONSE",
          "Invalid dictionary parent",
        );
      return dictChildRecordData;
    });
  }
  return dictRecordData as unknown as DictRowDef;
}
/** 字典管理API，原生路径名保持后端契约。 */
export const dictionaryApi = {
  /** 完整分组树，不懒加载。 */
  async queryCategoriesFn(): Promise<DictCategoryDef[]> {
    const dictTreeData = await queryDictRequestFn(
      "dict-category/get-dict-category-tree",
    );
    if (!Array.isArray(dictTreeData))
      throw new DictionaryApiError("INVALID_RESPONSE", "Invalid tree");
    const dictVisitedData = new Set<number>();
    return dictTreeData.map(
      (dictNodeData) =>
        parseDictRowFn(
          dictNodeData,
          "category",
          1,
          dictVisitedData,
        ) as DictCategoryDef,
    );
  },
  /** 数据库分页；分类按顶层分组编码查询，空编码表示全部，筛选字段受服务端白名单约束。 */
  async queryPageFn(
    dictKindCode: "type" | "data",
    dictPageCode: number,
    dictFiltersData: DictFilterDef[],
    dictCategoryCode = "",
  ): Promise<DictPageDef<DictRowDef>> {
    const dictPageData = requireDictRecordFn(
      await queryDictRequestFn(
        `dict-${dictKindCode}/list-dict-${dictKindCode}`,
        { pageNum: dictPageCode, pageSize: 20,
          ...(dictKindCode === "type" ? { dictCategoryCode } : {}),
          filterList: dictFiltersData },
      ),
    );
    if (
      !Array.isArray(dictPageData.list) ||
      !["total", "pages", "pageNum", "pageSize"].every(
        (dictFieldCode) =>
          Number.isSafeInteger(dictPageData[dictFieldCode]) &&
          Number(dictPageData[dictFieldCode]) >= 0,
      )
    )
      throw new DictionaryApiError("INVALID_RESPONSE", "Invalid page");
    return {
      ...dictPageData,
      list: dictPageData.list.map((dictRowData) =>
        parseDictRowFn(dictRowData, dictKindCode),
      ),
    } as unknown as DictPageDef<DictRowDef>;
  },
  /** 编辑前获取最新详情。 */
  async queryDetailFn(dictKindCode: DictKindCode, dictIdCode: number) {
    return parseDictRowFn(
      await queryDictRequestFn(
        `dict-${dictKindCode}/detail-dict-${dictKindCode}/${dictIdCode}`,
      ),
      dictKindCode,
    );
  },
  /** 新增或完整编辑，调用方仅提供可写字段。 */
  async submitFormFn(
    dictKindCode: DictKindCode,
    dictIdCode: number | null,
    dictFieldsData: DictFormDef,
  ) {
    return parseDictRowFn(
      await queryDictRequestFn(
        `dict-${dictKindCode}/${dictIdCode === null ? "add" : "edit"}-dict-${dictKindCode}`,
        {
          ...dictFieldsData,
          ...(dictIdCode === null ? {} : { id: dictIdCode }),
        },
      ),
      dictKindCode,
    );
  },
  /** 逻辑删除，成功必须为true。 */
  async deleteRowFn(dictKindCode: DictKindCode, dictIdCode: number) {
    if (
      (await queryDictRequestFn(
        `dict-${dictKindCode}/delete-dict-${dictKindCode}`,
        { id: dictIdCode },
      )) !== true
    )
      throw new DictionaryApiError(
        "INVALID_RESPONSE",
        "Invalid deletion response",
      );
  },
  /** 根据中文名获取不带业务前缀的翻译编码；前缀由调用方拼接，失败不伪造编码。 */
  async draftCodeFn(dictKindCode: "category" | "type", dictName: string): Promise<string> {
    const dictCodeData = await queryDictRequestFn("dict-code/get-translation-code", {
      kind: dictKindCode,
      name: dictName,
    });
    if (typeof dictCodeData !== "string" || dictCodeData.length === 0)
      throw new DictionaryApiError("INVALID_RESPONSE", "Invalid dict code");
    return dictCodeData;
  },
  /** 业务选项入口；组织枚举确定前不自动配置或选中。 */
  async queryOptionsFn(dictTypeCode: string): Promise<DictOptionsDef> {
    const dictOptionsData = requireDictRecordFn(
      await queryDictRequestFn(
        `dict-type/get-dict-options/${encodeURIComponent(dictTypeCode)}`,
      ),
    );
    if (
      dictOptionsData.dictTypeCode !== dictTypeCode ||
      typeof dictOptionsData.dictTypeName !== "string" ||
      (dictOptionsData.status !== 0 && dictOptionsData.status !== 1) ||
      !Array.isArray(dictOptionsData.options)
    )
      throw new DictionaryApiError("INVALID_RESPONSE", "Invalid options");
    for (const dictOptionValueData of dictOptionsData.options) {
      const dictOptionData = requireDictRecordFn(dictOptionValueData);
      if (
        typeof dictOptionData.dictLabel !== "string" ||
        typeof dictOptionData.dictValue !== "string" ||
        typeof dictOptionData.isDefault !== "boolean" ||
        !Number.isSafeInteger(dictOptionData.sort) ||
        !["default", "primary", "success", "warning", "danger"].includes(
          String(dictOptionData.dictTag),
        )
      )
        throw new DictionaryApiError("INVALID_RESPONSE", "Invalid option");
    }
    if (dictOptionsData.status === 0 && dictOptionsData.options.length)
      throw new DictionaryApiError("INVALID_RESPONSE", "Disabled options");
    return dictOptionsData as unknown as DictOptionsDef;
  },
};
