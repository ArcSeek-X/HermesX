import { useCallback, useEffect, useRef, useState } from 'react';
import { dictionaryApi } from '@/api/system/dictionary';
import type { DictBatchOptionsDef, DictOptionsDef } from '@/types/systemDictionary';

/** 合并前端请求状态与服务端分类状态（ready、empty、disabled、missing）。 */
type DictOptionsState = 'idle' | 'loading' | 'error' | DictBatchOptionsDef['state'];

/** 记录请求所属编码，切换编码时旧结果立即退出渲染。 */
type DictOptionsRequest = { code: string } & (
  | { state: 'loading' | 'error' }
  | { state: 'success'; data: DictBatchOptionsDef }
);

/** 批查结束后用于结算单个编码的共享 Promise。 */
interface PendingDictOptions {
  resolve: (data: DictBatchOptionsDef) => void;
  reject: (error: unknown) => void;
}

/** 等待下一次批查发出的编码及回调。 */
const queuedOptions = new Map<string, PendingDictOptions>();
/** 跨组件共享排队中及在途请求。完成后释放，下一次读取重新查询。 */
const activeOptions = new Map<string, Promise<DictBatchOptionsDef>>();

/** 取出当前批次，按接口返回顺序分发结果。新编码可进入下一批。 */
async function flushDictOptions() {
  const entries = [...queuedOptions.entries()];
  queuedOptions.clear();
  try {
    const data = await dictionaryApi.queryOptionsBatchFn(entries.map(([code]) => code));
    entries.forEach(([, request], index) => request.resolve(data[index]));
  } catch (error) {
    entries.forEach(([, request]) => request.reject(error));
  } finally {
    entries.forEach(([code]) => activeOptions.delete(code));
  }
}

/** 优先复用同编码的请求。每批只在首个编码入队时安排一次微任务。 */
function enqueueDictOptions(code: string): Promise<DictBatchOptionsDef> {
  const activeRequest = activeOptions.get(code);
  if (activeRequest) return activeRequest;

  const request = new Promise<DictBatchOptionsDef>((resolve, reject) => {
    queuedOptions.set(code, { resolve, reject });
    if (queuedOptions.size === 1) queueMicrotask(() => void flushDictOptions());
  });
  activeOptions.set(code, request);
  return request;
}

/**
 * 挂载时按分类编码查询字典选项，编码或查询函数变化时重新查询。
 * @param dictTypeCode 分类编码。空字符串返回 idle，跳过查询。
 * @param loadOptions 选项查询函数，默认使用共享批查。自定义时请保持引用稳定。
 */
export function useDictOptions(dictTypeCode: string, loadOptions = enqueueDictOptions) {
  const [request, setRequest] = useState<DictOptionsRequest | null>(null);
  const generationRef = useRef({ sequence: 0 });

  /** 只接收本实例最新一次查询的结果，过期成功和失败均丢弃。 */
  const queryDictOptionsFn = useCallback(async () => {
    if (!dictTypeCode) return;
    const generation = generationRef.current;
    const sequence = ++generation.sequence;
    setRequest({ code: dictTypeCode, state: 'loading' });
    try {
      const data = await loadOptions(dictTypeCode);
      if (sequence === generation.sequence)
        setRequest({ code: dictTypeCode, state: 'success', data });
    } catch {
      if (sequence === generation.sequence)
        setRequest({ code: dictTypeCode, state: 'error' });
    }
  }, [dictTypeCode, loadOptions]);

  useEffect(() => {
    let subscribed = true;
    const generation = generationRef.current;
    // 同一次提交中挂载的组件在批查发出前登记各自的编码。
    queueMicrotask(() => {
      if (subscribed) void queryDictOptionsFn();
    });
    return () => {
      // 取消尚未开始的查询，并让本实例已发出的请求结果失效。
      subscribed = false;
      generation.sequence++;
    };
  }, [queryDictOptionsFn]);

  const current = request?.code === dictTypeCode ? request : null;
  const result = current?.state === 'success' ? current.data : null;
  const dictOptionsData: DictOptionsDef | null = result && result.state !== 'missing' ? result : null;
  const state: DictOptionsState = dictTypeCode
    ? current?.state === 'success' ? current.data.state : current?.state ?? 'loading'
    : 'idle';

  return {
    /** 分类及选项。查询中、失败或缺失时为 null。空分类和停用分类仍返回分类信息。 */
    dictOptionsData,
    /** 手动刷新或重试，默认复用同编码的在途请求。 */
    queryDictOptionsFn,
    /** 当前编码的请求或分类状态。 */
    state,
  };
}
