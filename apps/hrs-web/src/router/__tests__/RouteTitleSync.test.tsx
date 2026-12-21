import { act, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { UiLanguageProvider, useUiLanguage } from '../../contexts/UiLanguageContext';
import type { RouteHandle } from '../../types/router';
import { RouteTitleSync } from '../RouteTitleSync';

/** 语言切换测试按钮，用于验证标题随语言刷新。 */
function LanguageProbe() {
  const { setLanguage } = useUiLanguage();
  return (
    <button type="button" onClick={() => setLanguage('en')}>
      switch language
    </button>
  );
}

describe('RouteTitleSync', () => {
  beforeEach(() => {
    window.localStorage.setItem('hrs.uiLanguage', 'zh');
    document.title = '';
  });

  it('路由切换时按路由菜单名更新标题，并在语言切换时刷新', async () => {
    const router = createMemoryRouter(
      [
        {
          element: (
            <>
              <RouteTitleSync />
              <LanguageProbe />
              <Outlet />
            </>
          ),
          children: [
            {
              path: '/home',
              element: <div>home</div>,
              handle: { routerName: 'layout.nav.home.title' } satisfies RouteHandle,
            },
            {
              path: '/settings',
              element: <div>settings</div>,
              handle: { routerName: 'layout.nav.settings.title' } satisfies RouteHandle,
            },
          ],
        },
      ],
      { initialEntries: ['/home'] },
    );

    render(
      <UiLanguageProvider>
        <RouterProvider router={router} />
      </UiLanguageProvider>,
    );

    expect(document.title).toBe('HermesX · 首页');

    await act(async () => {
      await router.navigate('/settings');
    });
    expect(document.title).toBe('HermesX · 设置');

    fireEvent.click(screen.getByRole('button', { name: 'switch language' }));
    expect(document.title).toBe('HermesX · Settings');

    await act(async () => {
      await router.navigate('/home');
    });
    expect(document.title).toBe('HermesX · Home');
  });
});
