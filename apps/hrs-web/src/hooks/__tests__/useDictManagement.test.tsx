/**
 * @file useDictManagement.test.tsx
 * @description 覆盖迟到响应、写入互斥及保存后刷新失败，HTTP/SQLite另有真实集成测试。
 * @author Lensgcx (GaoCangxiong)
 */
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { dictionaryApi } from '@/api/system/dictionary';
import { useDictManagement } from '../pages/System/useDictManagement';
import type { DictPageDef, DictRowDef, DictTypeDef } from '@/types/systemDictionary';
vi.mock('@/api/system/dictionary', () => ({dictionaryApi:{queryCategoriesFn:vi.fn(),queryPageFn:vi.fn(),submitFormFn:vi.fn(),queryDetailFn:vi.fn(),deleteRowFn:vi.fn()}}));
/** 独立分页响应，total用于识别响应来源。 */
const createDictPageFn = (dictTotalCode = 0): DictPageDef<DictRowDef> => ({list:[],total:dictTotalCode,pages:dictTotalCode ? 1 : 0,pageNum:1,pageSize:20});
beforeEach(() => {vi.resetAllMocks();vi.mocked(dictionaryApi.queryCategoriesFn).mockResolvedValue([]);vi.mocked(dictionaryApi.queryPageFn).mockResolvedValue(createDictPageFn());});
/** 字典值不继承分类筛选，翻页仍只带所属分类条件，切换分类回到第一页。 */
it('queries drawer values only by parent and resets pagination when changing categories', async () => {
  const notifyDictErrorFn = vi.fn();
  const notifyDictSuccessFn = vi.fn();
  const { result } = renderHook(() => useDictManagement(notifyDictErrorFn, notifyDictSuccessFn));
  await waitFor(() => expect(result.current.dictFetchingData.type).toBe(false));
  act(() => result.current.setDictTypeFiltersFn([
    { fieldName: 'dictTypeName', comparison: 'LIKE', fieldValue: '组织' },
  ]));
  act(() => result.current.setDictCurrentTypeFn({ id: 7 } as DictTypeDef));
  const dictParentFiltersData = [{ fieldName: 'dictTypeId', comparison: 'EQUAL', fieldValue: 7 }];
  await waitFor(() => expect(dictionaryApi.queryPageFn).toHaveBeenCalledWith('data', 1, dictParentFiltersData, undefined));
  await act(async () => { await result.current.queryDictPageFn('data', 2); });
  expect(dictionaryApi.queryPageFn).toHaveBeenCalledWith('data', 2, dictParentFiltersData, undefined);
  act(() => result.current.setDictCurrentTypeFn({ id: 8 } as DictTypeDef));
  await waitFor(() => expect(dictionaryApi.queryPageFn).toHaveBeenCalledWith('data', 1, [
    { fieldName: 'dictTypeId', comparison: 'EQUAL', fieldValue: 8 },
  ], undefined));
});
/** 切分组后，前一请求迟到不覆盖当前表格。 */
it('ignores stale classification responses after group changes', async () => {
  let resolveDictOldFn!: (dictPageData: DictPageDef<DictRowDef>) => void;
  vi.mocked(dictionaryApi.queryPageFn).mockImplementationOnce(() => new Promise(dictResolveFn => {resolveDictOldFn=dictResolveFn;})).mockResolvedValue(createDictPageFn(5));
  const notifyDictErrorFn=vi.fn();const notifyDictSuccessFn=vi.fn();
  const {result}=renderHook(() => useDictManagement(notifyDictErrorFn,notifyDictSuccessFn));
  await waitFor(() => expect(dictionaryApi.queryPageFn).toHaveBeenCalledOnce());
  act(() => result.current.changeDictCategoryFn(2, 'organization'));
  await waitFor(() => expect(result.current.dictTypePageData.total).toBe(5));
  await act(async () => resolveDictOldFn(createDictPageFn(9)));
  expect(result.current.dictTypePageData.total).toBe(5);
});
/** 写成功后刷新失败只能重新查询，不能重放创建请求。 */
it('prevents duplicate writes and reports refresh failure after successful creation', async () => {
  const notifyDictErrorFn=vi.fn();const notifyDictSuccessFn=vi.fn();
  const {result}=renderHook(() => useDictManagement(notifyDictErrorFn,notifyDictSuccessFn));
  await waitFor(() => expect(result.current.dictFetchingData.type).toBe(false));
  await act(async () => result.current.openDictEditorFn('type'));
  vi.mocked(dictionaryApi.submitFormFn).mockResolvedValue({id:1} as DictRowDef);
  vi.mocked(dictionaryApi.queryPageFn).mockRejectedValue(new Error('offline'));
  await act(async () => {await Promise.all([result.current.submitDictActionFn({categoryId:1,dictTypeName:'group',dictTypeCode:'group',status:1,dictTypeRemark:null}),result.current.submitDictActionFn({categoryId:1})]);});
  expect(dictionaryApi.submitFormFn).toHaveBeenCalledOnce();
  expect(result.current.dictEditorData).toBeNull();
  expect(result.current.dictQueryErrorData.type).toBeInstanceOf(Error);
  expect(notifyDictSuccessFn).toHaveBeenCalledWith(true);
});
/** 分组删除由树组件通知：列表切回全部，不重复请求分组树。 */
it('accepts a deleted-selection notification without fetching or deleting groups', async () => {
  const notifyDictErrorFn = vi.fn();
  const { result } = renderHook(() => useDictManagement(notifyDictErrorFn, vi.fn()));
  await waitFor(() => expect(result.current.dictFetchingData.type).toBe(false));
  act(() => result.current.changeDictCategoryFn(2, 'organization'));
  await waitFor(() => expect(dictionaryApi.queryPageFn).toHaveBeenCalledTimes(2));
  await act(async () => result.current.updateDictTreeFn({actionCode:'deleted',dictCategoriesData:[],dictCategoryId:0,dictCategoryCode:'',isSelectionChangedState:true,isFreshState:true}));
  await waitFor(() => expect(result.current.dictCategoryId).toBe(0));
  expect(dictionaryApi.queryCategoriesFn).not.toHaveBeenCalled();
  expect(dictionaryApi.deleteRowFn).not.toHaveBeenCalled();
  expect(notifyDictErrorFn).not.toHaveBeenCalled();
});
/** 分组加载只投影候选数据；分组写入仅刷新关联分类，分类写入不刷新树。 */
it('does not duplicate initial tree or table requests and refreshes types after group changes', async () => {
  const notifyErrorFn=vi.fn();const notifySuccessFn=vi.fn();
  const { result } = renderHook(() => useDictManagement(notifyErrorFn, notifySuccessFn));
  await waitFor(() => expect(dictionaryApi.queryPageFn).toHaveBeenCalledOnce());
  await act(async () => result.current.updateDictTreeFn({actionCode:'loaded',dictCategoriesData:[],dictCategoryId:0,dictCategoryCode:'',isSelectionChangedState:false,isFreshState:true}));
  expect(dictionaryApi.queryPageFn).toHaveBeenCalledOnce();
  await act(async () => result.current.updateDictTreeFn({actionCode:'updated',dictCategoriesData:[],dictCategoryId:0,dictCategoryCode:'',isSelectionChangedState:false,isFreshState:true}));
  expect(dictionaryApi.queryPageFn).toHaveBeenCalledTimes(2);
  expect(dictionaryApi.queryCategoriesFn).not.toHaveBeenCalled();
});

/** 分组选择使用业务编码；筛选、翻页保持编码，“全部”清空编码并回到第一页。 */
it('queries by top-level group code while retaining search filters and numeric editor ownership', async () => {
  const notifyErrorFn = vi.fn();
  const notifySuccessFn = vi.fn();
  const { result } = renderHook(() => useDictManagement(notifyErrorFn, notifySuccessFn));
  await waitFor(() => expect(result.current.dictFetchingData.type).toBe(false));
  expect(dictionaryApi.queryPageFn).toHaveBeenLastCalledWith('type', 1, [], '');
  act(() => result.current.changeDictCategoryFn(2, 'organization'));
  await waitFor(() => expect(dictionaryApi.queryPageFn).toHaveBeenLastCalledWith('type', 1, [], 'organization'));
  const dictFiltersData = [{ fieldName: 'dictTypeName', comparison: 'LIKE' as const, fieldValue: '组织' }];
  act(() => result.current.setDictTypeFiltersFn(dictFiltersData));
  await waitFor(() => expect(dictionaryApi.queryPageFn).toHaveBeenLastCalledWith('type', 1, dictFiltersData, 'organization'));
  await act(async () => result.current.queryDictPageFn('type', 2));
  expect(dictionaryApi.queryPageFn).toHaveBeenLastCalledWith('type', 2, dictFiltersData, 'organization');
  await act(async () => result.current.openDictEditorFn('type'));
  expect(result.current.dictEditorData?.fields.categoryId).toBe(2);
  act(() => result.current.changeDictCategoryFn(0, ''));
  await waitFor(() => expect(dictionaryApi.queryPageFn).toHaveBeenLastCalledWith('type', 1, dictFiltersData, ''));
});
