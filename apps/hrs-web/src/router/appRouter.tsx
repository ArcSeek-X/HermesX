/**
 * @file appRouter.tsx
 * @description 数据路由实例与守卫：创建 createBrowserRouter，定义登录路由、受保护布局（Shell），
 *   并暴露 protectedLoader。业务路由经 routeRegistration.registerAsyncRoutes 动态注入 protected 下的 business 子路由（404 兜底固定在 Shell 内，不在此注入）。
 * @author Lensgcx (GaoCangxiong)
 * @date 2026-09-21
 */
import {
  createBrowserRouter,
  redirect,
  type LoaderFunctionArgs,
} from 'react-router-dom';
import { useAuthStore } from '../stores/AuthStore';
import { useRouterStore } from '../stores/RouterStore';
import type { RouteHandle } from '../types/router';
import { buildAsyncRoutes } from './asyncRouteFactory';
import { attachRouter } from './routeRegistration';
import { Spinner } from '@heroui/react';
import { useUiLanguage } from '../contexts/UiLanguageContext';
import { Shell } from '@components/layout/Shell';
import { RouteErrorBoundary } from '../pages/CommonPage/ErrorPage/RouteBoundary';
import LoginPage from '../pages/CommonPage/LoginPage/LoginPage';
import NotFoundPage from '../pages/CommonPage/ErrorPage/NotFoundPage';

/**
 * 鉴权守卫：未登录且开启鉴权时返回「跳登录页」的 Response（携来源路径），否则返回 null 放行。
 * 受保护布局与 * 兜底共用。createBrowserRouter 在 main.tsx 完成 bootstrap 前就会执行首屏 loader，
 * 必须等待首次鉴权，否则未加载菜单的深链会先被改写为 /404，丢失登录后的返回地址。
 */
export const protectedLoader = async ({ request }: LoaderFunctionArgs): Promise<Response | null> => {
  if (useAuthStore.getState().isLoading) {
    await new Promise<void>((resolve) => {
      const unsubscribe = useAuthStore.subscribe(({ isLoading }) => {
        if (isLoading) return;
        unsubscribe();
        resolve();
      });
    });
  }
  const { authEnabled, loggedIn } = useAuthStore.getState();
  if (authEnabled && !loggedIn) {
    const url = new URL(request.url);
    return redirect(`/login?redirect=${encodeURIComponent(url.pathname + url.search)}`);
  }
  return null;
};

/** 业务路由种子：从持久化的 asyncRouteData 同步还原，作为 protected 下 business 子路由的初始值。
 *  必须写进 createBrowserRouter 初始配置（而非仅运行时 patchRoutes）：否则刷新时初始匹配早于注入，
 *  会把已登录业务地址（如 /home）误判为未匹配而落到 * 兜底跳 /404。登录后 registerAsyncRoutes 以 patchRoutes('business') 整体替换。 */
const initialBusinessRoutes = buildAsyncRoutes(useRouterStore.getState().asyncRouteData);

/** 初始 hydration 占位：React Router v7 数据路由在首屏初始化（跑 loader）期间会渲染 HydrateFallback；
 *  若不提供，开发期会告警 "No `HydrateFallback` element provided to render during initial hydration"。
 *  这里给一个轻量加载占位，等价于原先空白渲染，但消除告警并避免首屏白屏闪烁。 */
function RouteHydrateFallback() {
  const { t } = useUiLanguage();
  return (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-3 bg-background">
      {/* 用 current 让 Spinner 继承主色：HeroUI 的 accent 映射到项目 --accent（淡底色），不是品牌色 */}
      <Spinner size="lg" color="current" className="text-primary" />
      <span className="text-sm text-foreground-soft">{t('common.loading')}</span>
    </div>
  );
}

export const router = createBrowserRouter([
  {
    // 显式根路由：包裹登录 / 受保护布局 / 兜底路由；挂 HydrateFallback 消除上述 dev 告警。
    // 等价于原先的隐式根，不影响现有匹配与 patchRoutes('business') 注入。
    HydrateFallback: RouteHydrateFallback,
    children: [
      // 根路径：重定向至登录页（顶层 index 路由，无需再包一层 path: '/'）
      { index: true, loader: () => redirect('/login'), errorElement: <RouteErrorBoundary /> },
      {
        path: '/login',
        lazy: async () => ({ Component: (await import('../pages/CommonPage/NewLoginPage/NewLoginPage')).default }),
        // 懒加载失败时保留本级匹配，让错误边界提供“返回登录”，避免回退到空的父路由。
        HydrateFallback: RouteHydrateFallback,
        errorElement: <RouteErrorBoundary />,
      },
      {
        path: '/login2',
        element: <LoginPage />,
        errorElement: <RouteErrorBoundary />,
        // 旧版登录页的路由元数据，页面标题仍由两个登录页各自设置。
        handle: {
          routerName: 'auth.login-old.title',
          routerDescription: 'auth.login-old.description',
        } satisfies RouteHandle,
      },
      {
        id: 'protected',
        element: <Shell />,
        loader: protectedLoader,
        errorElement: <RouteErrorBoundary />,
        children: [
          // 异常兜底 404：固定在 Shell 内（底座为 Shell），不参与动态注入，避免被 patchRoutes 整体替换时冲掉
          {
            path: '404',
            loader: () => null,
            element: <NotFoundPage />,
          },
          // 动态业务路由容器：刷新时初始匹配即可命中；登录后由 registerAsyncRoutes 以 patchRoutes('business') 整体替换
          {
            id: 'business',
            children: initialBusinessRoutes,
          },
        ],
      },
      // 异常兜底：顶层 * 路由，未匹配路径统一收口（未登录跳登录，已登录跳 /404）
      {
        path: '*',
        loader: async (args) => (await protectedLoader(args)) ?? redirect('/404'),
      },
    ],
  },
]);

// 将 router 实例回注 routeRegistration，解耦其「routeRegistration → appRouter」的静态反向依赖（避免循环依赖）
attachRouter(router);

