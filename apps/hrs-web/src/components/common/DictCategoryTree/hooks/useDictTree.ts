/**
 * 字典分组唯一请求入口：加载、选择、详情、增删改、刷新和通知的完整生命周期。
 * UI组件组合本Hook和现有编辑/确认组件；分类与字典值接口不在此调用。
 * @author Lensgcx (GaoCangxiong)
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { showToast } from '@components/basic/Toast';
import { dictionaryApi } from '@/api/system/dictionary';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { dictCategoryErrorMessageFn } from '../dictCategoryMessages';
import type {
  DictCategoryDef, DictCategoryEditorDef, DictCategoryFieldsDef, DictCategoryTreeChangeDef, DictCategoryTreeProps,
} from '../dictCategoryTree.types';

function indexDictCategoriesFn(dictCategoriesData: DictCategoryDef[], dictIndex = new Map<number, string>()) {
  for (const dictCategoryData of dictCategoriesData) {
    dictIndex.set(dictCategoryData.id, dictCategoryData.dictCategoryCode);
    indexDictCategoriesFn(dictCategoryData.children, dictIndex);
  }
  return dictIndex;
}

/** 分组状态仅在当前树实例内维护，外部回调变化不会重新触发初始请求。 */
export function useDictTree(dictOptionsData: Pick<DictCategoryTreeProps, 'onDictCategoryChangeFn' | 'onDictTreeChangeFn'> = {}) {
  const { t } = useUiLanguage();
  const [dictCategoriesData, setDictCategoriesFn] = useState<DictCategoryDef[]>([]);
  const [dictCategoryId, setDictCategoryIdFn] = useState(0);
  const [dictEditorData, setDictEditorFn] = useState<DictCategoryEditorDef | null>(null);
  const [dictDeletionData, setDictDeletionFn] = useState<DictCategoryDef | null>(null);
  const [dictActionErrorData, setDictActionErrorFn] = useState<unknown>(null);
  const [dictQueryErrorData, setDictQueryErrorFn] = useState<unknown>(null);
  const [isDictFetchingState, setDictFetchingFn] = useState(true);
  const [isDictWritingState, setDictWritingFn] = useState(false);
  const [isDictPreparingState, setDictPreparingFn] = useState(false);
  const dictCallbacksRefData = useRef(dictOptionsData);
  const dictCategoriesRefData = useRef<DictCategoryDef[]>([]);
  const dictCategoryCodesRefData = useRef(new Map<number, string>());
  const dictSelectedIdRefData = useRef(0);
  const dictGenerationRefData = useRef({ query: 0, editor: 0 });
  const isDictMountedRefData = useRef(false);
  const isDictLockedRefData = useRef(false);

  useEffect(() => { dictCallbacksRefData.current = dictOptionsData; }, [dictOptionsData]);

  /** 将服务端或联动失败交给Toast，保留业务错误码与已有数据。 */
  const notifyDictErrorFn = useCallback((dictErrorData: unknown) => {
    showToast.danger({ title: t('component.dictCategoryTree.feedback.error'), description: dictCategoryErrorMessageFn(dictErrorData, t) });
  }, [t]);
  const notifyDictErrorRefData = useRef(notifyDictErrorFn);
  useEffect(() => { notifyDictErrorRefData.current = notifyDictErrorFn; }, [notifyDictErrorFn]);

  /** 同步选择并通知页面；重复选择保持原节点，不重复触发关联查询。 */
  const changeDictCategoryFn = useCallback((dictNextIdCode: number) => {
    if (dictSelectedIdRefData.current === dictNextIdCode) return;
    dictSelectedIdRefData.current = dictNextIdCode;
    setDictCategoryIdFn(dictNextIdCode);
    dictCallbacksRefData.current.onDictCategoryChangeFn?.(dictNextIdCode, dictCategoryCodesRefData.current.get(dictNextIdCode) ?? '');
  }, []);

  /** 加载并发布快照；旧响应与卸载后的响应均不得写回或通知页面。 */
  const queryDictCategoriesFn = useCallback(async (
    dictReasonCode: DictCategoryTreeChangeDef['actionCode'] = 'loaded',
    isSelectionResetState = false,
  ): Promise<boolean> => {
    const dictQueryCode = ++dictGenerationRefData.current.query;
    setDictFetchingFn(true);
    setDictQueryErrorFn(null);
    let isFreshState = false;
    try {
      try {
        const dictNextCategoriesData = await dictionaryApi.queryCategoriesFn();
        if (!isDictMountedRefData.current || dictQueryCode !== dictGenerationRefData.current.query) return false;
        dictCategoriesRefData.current = dictNextCategoriesData;
        dictCategoryCodesRefData.current = indexDictCategoriesFn(dictNextCategoriesData);
        setDictCategoriesFn(dictNextCategoriesData);
        isFreshState = true;
      } catch (dictErrorData) {
        if (!isDictMountedRefData.current || dictQueryCode !== dictGenerationRefData.current.query) return false;
        setDictQueryErrorFn(dictErrorData);
        notifyDictErrorRefData.current(dictErrorData);
        // 初始加载失败不发布假空树；写入成功后的刷新失败仍需通知关联业务。
        if (dictReasonCode === 'loaded') return false;
      }
      let isSelectionChangedState = isSelectionResetState;
      if (isFreshState && dictSelectedIdRefData.current && !dictCategoryCodesRefData.current.has(dictSelectedIdRefData.current)) {
        changeDictCategoryFn(0);
        isSelectionChangedState = true;
      }
      try {
        const dictLinkedResultData = await dictCallbacksRefData.current.onDictTreeChangeFn?.({
          actionCode: dictReasonCode, dictCategoriesData: dictCategoriesRefData.current,
          dictCategoryId: dictSelectedIdRefData.current,
          dictCategoryCode: dictCategoryCodesRefData.current.get(dictSelectedIdRefData.current) ?? '',
          isSelectionChangedState, isFreshState,
        });
        return isFreshState && dictLinkedResultData !== false;
      } catch (dictErrorData) {
        // 关联页面刷新失败不改变树查询结果，也不能重放已经成功的写操作。
        if (isDictMountedRefData.current) notifyDictErrorRefData.current(dictErrorData);
        return false;
      }
    } finally {
      if (isDictMountedRefData.current && dictQueryCode === dictGenerationRefData.current.query) setDictFetchingFn(false);
    }
  }, [changeDictCategoryFn]);

  useEffect(() => {
    isDictMountedRefData.current = true;
    let isDictCancelledState = false;
    const dictGenerationData = dictGenerationRefData.current;
    void Promise.resolve().then(() => { if (!isDictCancelledState) void queryDictCategoriesFn(); });
    return () => {
      isDictCancelledState = true;
      isDictMountedRefData.current = false;
      dictGenerationData.query++;
      dictGenerationData.editor++;
    };
  }, [queryDictCategoriesFn]);

  /** 打开根分组或下级表单；详情就绪后才挂载弹窗，避免空表单闪现。 */
  const openDictEditorFn = useCallback(async (dictCategoryData?: DictCategoryDef, dictParentIdCode = 0) => {
    if (isDictLockedRefData.current) return;
    const dictEditorCode = ++dictGenerationRefData.current.editor;
    setDictDeletionFn(null);
    setDictEditorFn(null);
    setDictActionErrorFn(null);
    setDictPreparingFn(!!dictCategoryData);
    try {
      const dictDetailData = dictCategoryData ? await dictionaryApi.queryDetailFn('category', dictCategoryData.id) : null;
      if (!isDictMountedRefData.current || dictEditorCode !== dictGenerationRefData.current.editor) return;
      // 详情缺失或请求失败时不打开空弹窗。
      if (dictCategoryData && (!dictDetailData || !('parentId' in dictDetailData))) return;
      const dictDetail = dictDetailData && 'parentId' in dictDetailData ? dictDetailData : null;
      setDictEditorFn({
        id: dictDetail?.id ?? null,
        fields: {
          parentId: dictDetail?.parentId ?? dictParentIdCode,
          dictCategoryName: dictDetail?.dictCategoryName ?? '',
          dictCategoryCode: dictDetail?.dictCategoryCode ?? '',
          sort: dictDetail?.sort ?? 0,
          dictCategoryRemark: dictDetail?.dictCategoryRemark ?? null,
        },
      });
    } catch (dictErrorData) {
      if (isDictMountedRefData.current && dictEditorCode === dictGenerationRefData.current.editor) notifyDictErrorRefData.current(dictErrorData);
    } finally {
      if (isDictMountedRefData.current && dictEditorCode === dictGenerationRefData.current.editor) setDictPreparingFn(false);
    }
  }, []);

  /** 关闭编辑器并作废尚未到达的详情请求。 */
  const closeDictEditorFn = () => {
    if (isDictLockedRefData.current) return;
    dictGenerationRefData.current.editor++;
    setDictPreparingFn(false);
    setDictEditorFn(null);
    setDictActionErrorFn(null);
  };

  /** 打开/关闭删除确认；确认框和编辑器互斥，写入期间不得切换。 */
  const openDictDeletionFn = useCallback((dictCategoryData: DictCategoryDef | null) => {
    if (isDictLockedRefData.current) return;
    dictGenerationRefData.current.editor++;
    setDictPreparingFn(false);
    setDictEditorFn(null);
    setDictDeletionFn(dictCategoryData);
    setDictActionErrorFn(null);
  }, []);

  /** 提交一次分组写入，等待树及关联列表刷新后关闭弹窗；失败保留草稿，成功不重放。 */
  const submitDictActionFn = async (dictFieldsData?: DictCategoryFieldsDef) => {
    if (isDictLockedRefData.current) return;
    const dictTargetData = dictFieldsData ? dictEditorData : dictDeletionData;
    if (!dictTargetData) return;
    isDictLockedRefData.current = true;
    setDictWritingFn(true);
    setDictActionErrorFn(null);
    try {
      try {
        if (dictFieldsData) await dictionaryApi.submitFormFn('category', dictTargetData.id, dictFieldsData);
        else await dictionaryApi.deleteRowFn('category', dictTargetData.id!);
      } catch (dictErrorData) {
        if (isDictMountedRefData.current) setDictActionErrorFn(dictErrorData);
        return;
      }
      if (!isDictMountedRefData.current) return;
      const isSelectionResetState = !dictFieldsData && dictTargetData.id === dictSelectedIdRefData.current;
      if (isSelectionResetState) changeDictCategoryFn(0);
      const dictReasonCode = !dictFieldsData ? 'deleted' : dictTargetData.id === null ? 'created' : 'updated';
      const isDictRefreshedState = await queryDictCategoriesFn(dictReasonCode, isSelectionResetState);
      if (!isDictMountedRefData.current) return;
      setDictEditorFn(null);
      setDictDeletionFn(null);
      showToast.success({ title: t(isDictRefreshedState ? 'component.dictCategoryTree.feedback.updated' : 'component.dictCategoryTree.feedback.refreshFailed'), description: '' });
    } finally {
      isDictLockedRefData.current = false;
      if (isDictMountedRefData.current) setDictWritingFn(false);
    }
  };

  return { dictCategoriesData, dictCategoryId, dictEditorData, dictDeletionData, dictActionErrorData, dictQueryErrorData,
    isDictFetchingState, isDictWritingState, isDictPreparingState, changeDictCategoryFn, queryDictCategoriesFn,
    openDictEditorFn, closeDictEditorFn, openDictDeletionFn, submitDictActionFn };
}
