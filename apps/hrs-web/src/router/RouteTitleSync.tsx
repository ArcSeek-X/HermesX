/**
 * @file RouteTitleSync.tsx
 * @description 路由标题同步器：监听当前匹配路由 handle 中的 menuName（routerName），
 *   路由切换或语言切换时按「HermesX · 菜单名」格式更新 document.title。
 * @author Lensgcx (GaoCangxiong)
 */
import { useEffect } from 'react';
import { useMatches } from 'react-router-dom';
import { useUiLanguage } from '../contexts/UiLanguageContext';
import type { UiTextKey } from '../i18n/uiText';
import type { RouteHandle } from '../types/router';

/** 浏览器标题的品牌前缀。 */
const BRAND_PREFIX = 'HermesX';

/**
 * 将路由 handle 中的标题文案解析为当前语言文本；不是已知 i18n 键时原样返回。
 * @param value i18n 键或直接文案。
 * @param t 当前语言的翻译函数。
 * @returns 解析后的展示文本。
 */
function resolveTitleText(value: string, t: (key: UiTextKey) => string): string {
  return t(value as UiTextKey) || value;
}

/**
 * 路由标题同步器：不渲染 DOM，仅在路由或语言变化时同步浏览器标签标题。
 * @returns 空内容。
 */
export function RouteTitleSync() {
  /** 当前路由匹配链路，用于查找最深层级的路由菜单名。 */
  const matches = useMatches();
  /** 界面语言翻译函数，语言切换时引用变化会触发标题重新解析。 */
  const { t } = useUiLanguage();

  useEffect(() => {
    /** 最深层且声明了菜单名的路由 handle。 */
    const handle = [...matches]
      .reverse()
      .map((match) => match.handle as RouteHandle | undefined)
      .find((item) => item?.routerName);
    if (!handle?.routerName) return;

    document.title = `${BRAND_PREFIX} · ${resolveTitleText(handle.routerName, t)}`;
  }, [matches, t]);

  return null;
}
