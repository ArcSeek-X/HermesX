/**
 * 加载系统国家字典（GET /api/v1/system/countries）。
 * 为国家／市场选择器和消息日历等界面提供统一的国家元数据。
 * @author Lensgcx (GaoCangxiong)
 */
import { useEffect, useState } from 'react';
import { getSystemCountries } from '@/api/system/systemCountries';
import type { CountryMarketOptionDef } from '@components/common/CountryMarketSelect/types';

/** 国家字典选项及本次加载的结果。 */
interface DictCountriesResult {
  /** 国家选项，包含标识、名称、货币和国旗地址。初始为空，请求失败时保留已有选项。 */
  countryOptions: CountryMarketOptionDef[];
  /** 服务端返回的降级标记。初始为 false，降级响应仍可包含可用选项。 */
  countriesDegraded: boolean;
  /** 挂载时即为 true，当前请求成功或失败后变为 false。 */
  isFetchingCountries: boolean;
  /** 请求失败时的提示文案。尚在加载或成功时为 null。 */
  countriesError: string | null;
}

/** 组件挂载时查询国家字典，返回选项、降级标记、加载状态和错误提示。 */
export function useDictCountries(): DictCountriesResult {
  const [countryOptions, setCountryOptions] = useState<CountryMarketOptionDef[]>([]);
  const [countriesDegraded, setCountriesDegraded] = useState(false);
  const [isFetchingCountries, setIsFetchingCountries] = useState(true);
  const [countriesError, setCountriesError] = useState<string | null>(null);

  useEffect(() => {
    let subscribed = true;

    async function loadCountries() {
      try {
        const result = await getSystemCountries();
        if (!subscribed) return;
        setCountryOptions(result.items);
        setCountriesDegraded(result.degraded);
      } catch {
        if (subscribed) setCountriesError('国家字典加载失败');
      } finally {
        if (subscribed) setIsFetchingCountries(false);
      }
    }

    void loadCountries();
    return () => {
      // 清理后的响应不再写入本次挂载的状态。
      subscribed = false;
    };
  }, []);

  return { countryOptions, countriesDegraded, isFetchingCountries, countriesError };
}
