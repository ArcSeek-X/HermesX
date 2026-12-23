/**
 * @file appRouter.test.ts
 * @description 登录入口、首次鉴权、深链重定向和受保护路由守卫。
 */
import { isValidElement } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { LoaderFunctionArgs } from 'react-router-dom';
import { useAuthStore } from '../../stores/AuthStore';
import LoginPage from '../../pages/CommonPage/LoginPage/LoginPage';
import NewLoginPage from '../../pages/CommonPage/NewLoginPage/NewLoginPage';
import { KEEP_ALIVE_CONFIG } from '../keepAliveConfig';
import { protectedLoader, router } from '../appRouter';

beforeEach(() => {
  useAuthStore.setState({ authEnabled: false, loggedIn: false, isLoading: false });
});

const makeArgs = (path: string): LoaderFunctionArgs =>
  ({ request: new Request(`http://localhost${path}`) }) as LoaderFunctionArgs;

const redirectLocation = (res: unknown): string =>
  (res as Response).headers.get('Location') ?? '';

describe('登录入口', () => {
  it('根路径重定向到新版 /login，旧版及其路由元数据保留在 /login2', async () => {
    await router.navigate('/');
    expect(router.state.location.pathname).toBe('/login');
    const current = router.state.matches.at(-1)?.route;
    expect(isValidElement(current?.element) && current.element.type).toBe(NewLoginPage);
    expect(current?.handle).toBeUndefined();

    await router.navigate('/login2');
    const legacy = router.state.matches.at(-1)?.route;
    expect(isValidElement(legacy?.element) && legacy.element.type).toBe(LoginPage);
    expect(legacy?.handle).toEqual({
      routerName: 'auth.login-old.title',
      routerDescription: 'auth.login-old.description',
    });
    expect(KEEP_ALIVE_CONFIG.exclude).toEqual(expect.arrayContaining(['/login', '/login2']));
  });
});

describe('protectedLoader', () => {
  it('首次鉴权完成前保留未注册的业务深链，避免提前跳到 /404', async () => {
    useAuthStore.setState({ isLoading: true });
    const navigation = router.navigate('/home?market=hk');
    useAuthStore.setState({ authEnabled: true, isLoading: false });
    await navigation;
    expect(router.state.location.pathname).toBe('/login');
    expect(new URLSearchParams(router.state.location.search).get('redirect')).toBe('/home?market=hk');
  });

  it('未登录且开启鉴权 → 返回重定向 /login（保留路径和查询参数）', async () => {
    useAuthStore.setState({ authEnabled: true });
    const response = await protectedLoader(makeArgs('/home?market=hk'));
    expect(response?.status).toBe(302);
    expect(redirectLocation(response)).toBe(`/login?redirect=${encodeURIComponent('/home?market=hk')}`);
  });

  it('已登录 → 放行（返回 null）', async () => {
    useAuthStore.setState({ authEnabled: true, loggedIn: true });
    expect(await protectedLoader(makeArgs('/home'))).toBeNull();
  });

  it('未开启鉴权 → 放行（返回 null）', async () => {
    expect(await protectedLoader(makeArgs('/home'))).toBeNull();
  });
});
