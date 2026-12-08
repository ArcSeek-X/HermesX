/**
 * @file useDictOptions.ts
 * @description 取字典选项的小工具：传入一个字典分类编码（如 user_sex），
 *   向后端 GET /api/system/dict-type/get-dict-options/{code} 拉取该分类下的全部选项（如男/女、身份证/护照），
 *   并维护「正在加载 / 加载失败 / 拿到结果」三种状态；不生成伪枚举，也不覆盖调用方的表单值。
 * @author Lensgcx (GaoCangxiong)
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { dictionaryApi } from "@/api/system/dictionary";
import type { DictOptionsDef } from "@/types/systemDictionary";
/** 编码变化或离页时，前一请求结果作废；错误不伪装为空字典。 */
export function useDictOptions(dictTypeCode: string) {
  /** 当前选项、错误及加载状态，各自区分成功空结果。 */
  const [dictOptionsData, setDictOptionsFn] = useState<DictOptionsDef | null>(
    null,
  );
  const [dictOptionsErrorData, setDictOptionsErrorFn] = useState<unknown>(null);
  const [isDictOptionsFetchingState, setDictOptionsFetchingFn] = useState(true);
  /** 请求代次用于过滤迟到响应。 */
  const dictOptionsGenerationData = useRef({ sequence: 0 });
  /** 显式重新读取，不使用HTTP客户端GET缓存。 */
  const queryDictOptionsFn = useCallback(async () => {
    const dictGenerationCode = ++dictOptionsGenerationData.current.sequence;
    setDictOptionsFetchingFn(true);
    setDictOptionsErrorFn(null);
    setDictOptionsFn(null);
    try {
      const dictResultData = await dictionaryApi.queryOptionsFn(dictTypeCode);
      if (dictGenerationCode === dictOptionsGenerationData.current.sequence)
        setDictOptionsFn(dictResultData);
    } catch (dictErrorData) {
      if (dictGenerationCode === dictOptionsGenerationData.current.sequence)
        setDictOptionsErrorFn(dictErrorData);
    } finally {
      if (dictGenerationCode === dictOptionsGenerationData.current.sequence)
        setDictOptionsFetchingFn(false);
    }
  }, [dictTypeCode]);
  useEffect(() => {
    let isDictCancelledState = false;
    const dictGenerationRefData = dictOptionsGenerationData.current;
    void Promise.resolve().then(() => {
      if (!isDictCancelledState) void queryDictOptionsFn();
    });
    return () => {
      isDictCancelledState = true;
      dictGenerationRefData.sequence++;
    };
  }, [queryDictOptionsFn]);
  return {
    dictOptionsData,
    dictOptionsErrorData,
    isDictOptionsFetchingState,
    queryDictOptionsFn,
  };
}
