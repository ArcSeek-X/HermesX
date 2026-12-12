/**
 * 字典管理编排 Hook。
 * 集中处理分类分页、字典值分页，以及编辑器详情准备、写入互斥和写入后刷新。
 * 查询失败只记录错误并上报，不把空结果当作成功；两份列表分别计代次，避免旧响应覆盖。
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { dictionaryApi } from "@/api/system/dictionary";
import type {
  DictEditorDef,
  DictFilterDef,
  DictPageDef,
  DictRowDef,
  DictTypeDef,
  DictFormDef,
} from "@/types/systemDictionary";
import type { DictCategoryDef } from "@components/common/DictCategoryTree/dictCategoryTree.types";
import type { DictCategoryTreeChangeDef } from "@components/common/DictCategoryTree/dictCategoryTree.types";

type DictItemKindCode = "type" | "data";

/** 创建分类或字典值的表单草稿。 */
function createDictFieldsFn(
  dictKindCode: DictItemKindCode,
  dictParentIdCode = 0,
): DictFormDef {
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

/** 从详情提取可写字段，保留 null、0 和 false。 */
function buildDictFieldsFn(
  dictKindCode: DictItemKindCode,
  dictRowData: DictRowDef,
): DictFormDef {
  const dictFieldsData = createDictFieldsFn(dictKindCode);
  for (const dictFieldCode of Object.keys(dictFieldsData))
    dictFieldsData[dictFieldCode] = (dictRowData as unknown as DictFormDef)[
      dictFieldCode
    ];
  return dictFieldsData;
}

/**
 * 生成一份全新的空分页。
 * 每次返回新对象，避免多个列表共享引用；查询失败时不拿它冒充成功结果。
 */
const createDictPageFn = (): DictPageDef<DictRowDef> => ({
  list: [],
  total: 0,
  pages: 0,
  pageNum: 1,
  pageSize: 20,
});
/**
 * 字典管理状态与操作的统一入口。
 * @param notifyDictErrorFn 查询或写入失败时的错误上报回调
 * @param notifyDictSuccessFn 写入完成后上报刷新结果；参数为 true 表示至少有一次刷新失败
 */
export function useDictManagement(
  notifyDictErrorFn: (dictErrorData: unknown) => void,
  notifyDictSuccessFn: (isDictRefreshFailedState: boolean) => void,
) {
  /** 分组树及当前选中的分组 ID；0 表示“全部分组”。 */
  const [dictCategoriesData, setDictCategoriesFn] = useState<DictCategoryDef[]>(
    [],
  );
  const [dictCategorySelectionData, setDictCategorySelectionFn] = useState({ id: 0, code: '' });
  const { id: dictCategoryId, code: dictCategoryCode } = dictCategorySelectionData;
  /** ID与编码同步更新，避免一次切换产生两次查询或使用不匹配的分组。 */
  const changeDictCategoryFn = useCallback((dictNextIdCode: number, dictNextCode: string) => {
    setDictCategorySelectionFn(dictPreviousData => dictPreviousData.id === dictNextIdCode && dictPreviousData.code === dictNextCode
      ? dictPreviousData : { id: dictNextIdCode, code: dictNextCode });
  }, []);
  /** 分类列表与字典值列表各自的分页，互不复用。 */
  const [dictTypePageData, setDictTypePageFn] = useState(createDictPageFn);
  const [dictDataPageData, setDictDataPageFn] = useState(createDictPageFn);
  /** 当前展开的字典类型，作为字典值列表的父级。 */
  const [dictCurrentTypeData, setDictCurrentTypeFn] =
    useState<DictTypeDef | null>(null);
  /** 分类列表已提交的筛选条件；输入框草稿由组件自行持有。 */
  const [dictTypeFiltersData, setDictTypeFiltersFn] = useState<DictFilterDef[]>(
    [],
  );
  /** 按查询种类分别记录失败原因，使错误只显示在对应列表上。 */
  const [dictQueryErrorData, setDictQueryErrorFn] = useState<
    Record<DictItemKindCode, unknown>
  >({ type: null, data: null });
  /** 表单编辑器与删除确认的当前目标。 */
  const [dictEditorData, setDictEditorFn] = useState<(DictEditorDef & { kind: DictItemKindCode }) | null>(
    null,
  );
  const [dictDeletionData, setDictDeletionFn] = useState<{
    kind: DictItemKindCode;
    id: number;
  } | null>(null);
  /** 最近一次写入失败的原因，供弹窗内展示。 */
  const [dictActionErrorData, setDictActionErrorFn] = useState<unknown>(null);
  /** 写入中标记，供界面禁用提交按钮。 */
  const [isDictWritingState, setDictWritingFn] = useState(false);
  /** 详情准备期间阻止另一个业务编辑器同时打开。 */
  const [isDictPreparingState, setDictPreparingFn] = useState(false);
  /** 各查询的加载标记；字典值列表需先选中类型，初始不加载。 */
  const [dictFetchingData, setDictFetchingFn] = useState({
    type: true,
    data: false,
  });
  /**
   * 查询代次：每次发起请求递增，只有响应代次与当前一致时才写入状态。
   * 使用 ref 而非 state，避免 React 批量更新让代次判断失效。
   */
  const dictGenerationData = useRef({
    type: 0,
    data: 0,
    editor: 0,
  });
  /** 同步互斥锁，覆盖从提交到刷新结束的整个写入过程。 */
  const isDictLockedState = useRef(false);
  /**
   * 查询分类或字典值列表。
   * @param dictKindCode type=分类列表，data=字典值列表
   * @param dictPageCode 请求页码，默认第一页
   * 分页由服务端截取；页码越界时按总页数回查一次，最多纠正一次。
   */
  const queryDictPageFn = useCallback(
    async (dictKindCode: "type" | "data", dictPageCode = 1) => {
      // 递增对应列表的代次，避免旧筛选或旧父级的结果写入。
      const dictGenerationCode = ++dictGenerationData.current[dictKindCode];
      // 分组编码在分类请求顶层传递；字典值仍以所属分类ID作为固定条件。
      const dictParentCode = dictCurrentTypeData?.id;
      if (dictKindCode === "data" && !dictParentCode) return true;
      const dictFiltersData: DictFilterDef[] = dictKindCode === "type" ? dictTypeFiltersData : [
        { fieldName: "dictTypeId", comparison: "EQUAL", fieldValue: dictParentCode! },
      ];
      setDictQueryErrorFn((dictOldData) => ({
        ...dictOldData,
        [dictKindCode]: null,
      }));
      setDictFetchingFn((dictOldData) => ({
        ...dictOldData,
        [dictKindCode]: true,
      }));
      try {
        let dictPageData = await dictionaryApi.queryPageFn(
          dictKindCode,
          dictPageCode,
          dictFiltersData,
          dictKindCode === "type" ? dictCategoryCode : undefined,
        );
        // 页码超出总页数时回查最后一页，避免展示空白列表。
        if (dictPageData.pages > 0 && dictPageData.pageNum > dictPageData.pages)
          dictPageData = await dictionaryApi.queryPageFn(
            dictKindCode,
            dictPageData.pages,
            dictFiltersData,
            dictKindCode === "type" ? dictCategoryCode : undefined,
          );
        // 仅最新代次的响应写入对应列表，加载态也由同代次请求清除。
        if (dictGenerationCode === dictGenerationData.current[dictKindCode])
          (dictKindCode === "type" ? setDictTypePageFn : setDictDataPageFn)(
            dictPageData,
          );
        return true;
      } catch (dictErrorData) {
        if (dictGenerationCode === dictGenerationData.current[dictKindCode]) {
          setDictQueryErrorFn((dictOldData) => ({
            ...dictOldData,
            [dictKindCode]: dictErrorData,
          }));
          notifyDictErrorFn(dictErrorData);
        }
        return false;
      } finally {
        if (dictGenerationCode === dictGenerationData.current[dictKindCode])
          setDictFetchingFn((dictOldData) => ({
            ...dictOldData,
            [dictKindCode]: false,
          }));
      }
    },
    [
      dictCategoryCode,
      dictCurrentTypeData,
      dictTypeFiltersData,
      notifyDictErrorFn,
    ],
  );
  /** 接收字典树的只读快照；本Hook不再请求或修改分组。 */
  const updateDictTreeFn = useCallback(async (dictChangeData: DictCategoryTreeChangeDef) => {
    setDictCategoriesFn(dictChangeData.dictCategoriesData);
    const isSelectionChangedState = dictCategoryId !== dictChangeData.dictCategoryId || dictChangeData.isSelectionChangedState;
    changeDictCategoryFn(dictChangeData.dictCategoryId, dictChangeData.dictCategoryCode);
    // 选择变化由分类查询effect处理；初始树加载也不重复请求已在加载的列表。
    if (dictChangeData.actionCode === 'loaded' || isSelectionChangedState) return true;
    return queryDictPageFn('type', dictTypePageData.pageNum);
  }, [dictCategoryId, changeDictCategoryFn, queryDictPageFn, dictTypePageData.pageNum]);

  useEffect(() => {
    // 延后首轮分类列表请求到微任务；清理时取消未发请求并作废旧响应。
    let isDictCancelledState = false;
    const dictGenerationRefData = dictGenerationData.current;
    void Promise.resolve().then(() => {
      if (!isDictCancelledState) void queryDictPageFn("type");
    });
    return () => {
      isDictCancelledState = true;
      dictGenerationRefData.type++;
    };
  }, [queryDictPageFn]);
  useEffect(() => {
    // 延后首轮字典值请求到微任务；未选中类型时不发请求，清理时作废响应。
    let isDictCancelledState = false;
    const dictGenerationRefData = dictGenerationData.current;
    void Promise.resolve().then(() => {
      if (!isDictCancelledState) void queryDictPageFn("data");
    });
    return () => {
      isDictCancelledState = true;
      dictGenerationRefData.data++;
    };
  }, [queryDictPageFn]);

  /**
   * 打开编辑器：编辑时先拉取详情，新增时按当前层级生成初始字段。
   * 详情就绪后才挂载弹窗，避免空表单闪现；关闭或切换后旧详情不再写入。
   */
  const openDictEditorFn = async (
    dictKindCode: DictItemKindCode,
    dictRowData?: DictRowDef,
    dictParentCode?: number,
  ) => {
    // 递增代次，使本次打开之前发出的详情请求失效。
    const dictGenerationCode = ++dictGenerationData.current.editor;
    setDictActionErrorFn(null);
    setDictPreparingFn(!!dictRowData);
    try {
      // 编辑已有记录需要读取详情；新增时无需请求。
      const dictDetailData = dictRowData
        ? await dictionaryApi.queryDetailFn(dictKindCode, dictRowData.id)
        : null;
      // 弹窗已关闭或已切换到另一条时，丢弃旧详情。
      if (dictGenerationCode !== dictGenerationData.current.editor) return;
      // 详情缺失或请求失败时不打开空弹窗。
      if (dictRowData && !dictDetailData) return;
      setDictEditorFn({
        kind: dictKindCode,
        id: dictDetailData?.id ?? null,
        fields: dictDetailData
          ? buildDictFieldsFn(dictKindCode, dictDetailData)
          : createDictFieldsFn(
              dictKindCode,
              dictParentCode ??
                (dictKindCode === "type"
                  ? dictCategoryId
                  : dictKindCode === "data"
                    ? (dictCurrentTypeData?.id ?? 0)
                    : 0),
            ),
      });
    } catch (dictErrorData) {
      if (dictGenerationCode === dictGenerationData.current.editor) notifyDictErrorFn(dictErrorData);
    } finally {
      if (dictGenerationCode === dictGenerationData.current.editor) setDictPreparingFn(false);
    }
  };
  /**
   * 提交表单或删除确认，并在成功后刷新受影响的数据。
   * 写入期间用同步锁阻止重复提交；失败只记录错误，不自动重放业务请求。
   */
  const submitDictActionFn = async (dictFieldsData?: DictFormDef) => {
    // 同步锁先于 state 更新，挡住同一轮事件里的重复点击。
    if (isDictLockedState.current) return;
    const dictTargetData = dictFieldsData ? dictEditorData : dictDeletionData;
    if (!dictTargetData) return;
    isDictLockedState.current = true;
    setDictWritingFn(true);
    setDictActionErrorFn(null);
    try {
      // 带表单数据走新增/编辑，否则走删除。
      if (dictFieldsData)
        await dictionaryApi.submitFormFn(
          dictTargetData.kind,
          dictTargetData.id,
          dictFieldsData,
        );
      else
        await dictionaryApi.deleteRowFn(
          dictTargetData.kind,
          dictTargetData.id!,
        );
    } catch (dictErrorData) {
      // 失败立即解锁并保留弹窗，方便用户修改后重试。
      setDictActionErrorFn(dictErrorData);
      isDictLockedState.current = false;
      setDictWritingFn(false);
      return;
    }
    // 先关闭弹窗再刷新，避免刷新期间旧弹窗仍然可见。
    setDictEditorFn(null);
    setDictDeletionFn(null);
    // 删除当前分组/类型后先回到上层，避免用已删除的 ID 刷新而误报 404。
    const isDictOpenedTypeDeletedState =
      !dictFieldsData &&
      dictTargetData.kind === "type" &&
      dictTargetData.id === dictCurrentTypeData?.id;
    if (isDictOpenedTypeDeletedState) setDictCurrentTypeFn(null);
    // 仅刷新分类和字典值列表，不重复请求分组树。
    const dictResultsData = await Promise.all([
      queryDictPageFn("type", dictTypePageData.pageNum),
      isDictOpenedTypeDeletedState
        ? Promise.resolve(true)
        : queryDictPageFn("data", dictDataPageData.pageNum),
    ]);
    // 编辑或删除的是当前类型时同步本地类型：删除置空，编辑合并最新字段。
    if (
      dictCurrentTypeData &&
      dictTargetData.kind === "type" &&
      dictTargetData.id === dictCurrentTypeData.id
    ) {
      if (!dictFieldsData) setDictCurrentTypeFn(null);
      else
        setDictCurrentTypeFn((dictOldData) =>
          dictOldData
            ? ({ ...dictOldData, ...dictFieldsData } as DictTypeDef)
            : null,
        );
    }
    // 刷新失败也告知调用方，避免误报完全成功。
    notifyDictSuccessFn(dictResultsData.includes(false));
    isDictLockedState.current = false;
    setDictWritingFn(false);
  };
  return {
    /** 各查询各自的失败原因，用于只在对应列表显示错误态。 */
    dictQueryErrorData,
    /** 字典树发布的只读快照，仅用于分类编辑器的所属分组选项。 */
    dictCategoriesData,
    /** 字典树加载或变更后的唯一接收入口。 */
    updateDictTreeFn,
    /** 当前选中的分组 ID；0 表示“全部分组”。 */
    dictCategoryId,
    /** 切换选中分组，分类列表会按新分组重新查询。 */
    changeDictCategoryFn,
    /** 分类列表的分页结果。 */
    dictTypePageData,
    /** 字典值列表的分页结果。 */
    dictDataPageData,
    /** 当前展开的字典类型，作为字典值列表的父级。 */
    dictCurrentTypeData,
    /** 切换当前类型，字典值列表会按新类型重新查询。 */
    setDictCurrentTypeFn,
    /** 更新分类列表已提交的筛选条件。 */
    setDictTypeFiltersFn,
    /** 当前编辑器状态；null 表示未打开。 */
    dictEditorData,
    /** 当前待删除目标；null 表示未打开删除确认。 */
    dictDeletionData,
    /** 打开删除确认框，同时清除上一次写入错误。 */
    openDictDeletionFn: (
      dictTargetData: { kind: DictItemKindCode; id: number } | null,
    ) => {
      setDictActionErrorFn(null);
      setDictDeletionFn(dictTargetData);
    },
    /** 最近一次写入失败的原因，供弹窗内展示。 */
    dictActionErrorData,
    /** 是否正在写入，供界面禁用提交按钮。 */
    isDictWritingState,
    isDictPreparingState,
    /** 各查询的加载标记；字典值列表需先选中类型。 */
    dictFetchingData,
    /** 重新查询分类或字典值列表，支持指定页码。 */
    queryDictPageFn,
    /** 打开编辑器：编辑时拉取详情，新增时按当前层级生成字段。 */
    openDictEditorFn,
    /** 提交表单或删除，成功后刷新受影响的数据。 */
    submitDictActionFn,
    /** 关闭编辑器时递增代次，丢弃尚未返回的详情请求。 */
    closeDictEditorFn: () => {
      // 写入中不关闭，避免提交后刷新时弹窗状态与结果不一致。
      if (!isDictLockedState.current) {
        dictGenerationData.current.editor++;
        setDictPreparingFn(false);
        setDictEditorFn(null);
        setDictActionErrorFn(null);
      }
    },
  };
}
