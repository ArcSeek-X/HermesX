import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLanguageProvider } from '@/contexts/UiLanguageContext';
import type { ParsedApiError } from '@/api/error/error';
import { LoginPanel } from '../CommonPage/NewLoginPage/components/LoginPanel';
import { useLogin } from '../CommonPage/NewLoginPage/hooks/useLogin';

const { navigateMock, loginMock, loadMenuDataMock, registerAsyncRoutesMock, searchParamsMock } = vi.hoisted(() => ({
  navigateMock: vi.fn(),
  loginMock: vi.fn(),
  loadMenuDataMock: vi.fn(),
  registerAsyncRoutesMock: vi.fn(),
  searchParamsMock: vi.fn(),
}));

vi.mock('@/stores/AuthStore', () => ({
  useAuthStore: (selector: (state: { login: typeof loginMock }) => unknown) => selector({ login: loginMock }),
}));

vi.mock('@/router/loadMenuData', () => ({
  loadMenuData: loadMenuDataMock,
}));

vi.mock('@/router/routeRegistration', () => ({
  registerAsyncRoutes: registerAsyncRoutesMock,
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => navigateMock,
    useSearchParams: () => searchParamsMock(),
  };
});

/** 构造登录失败时后端返回的解析错误。 */
function loginError(status: number): ParsedApiError {
  return {
    title: '请求失败',
    message: '登录失败',
    rawMessage: 'login error',
    status,
    category: 'http_error',
  };
}

/** 承载登录操作区受控状态的测试容器，复用真实登录逻辑 Hook。 */
function LoginPanelHarness() {
  const loginPanel = useLogin();

  return (
    <UiLanguageProvider>
      <LoginPanel
        theme="light"
        {...loginPanel}
      />
    </UiLanguageProvider>
  );
}

describe('LoginPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.setItem('hrs.uiLanguage', 'zh');
    searchParamsMock.mockReturnValue([new URLSearchParams()]);
    loginMock.mockResolvedValue({ success: true });
    loadMenuDataMock.mockResolvedValue(undefined);
  });

  it('switches between social options and the credentials form', async () => {
    render(<LoginPanelHarness />);

    expect(screen.getByRole('button', { name: '使用 Google 继续' })).toBeInTheDocument();
    expect(screen.queryByLabelText('账号')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '显示其他选项' }));

    expect(screen.getByLabelText('账号')).toBeInTheDocument();
    expect(screen.getByLabelText('密码')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: '使用 Google 继续' })).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: '返回其他登录方式' }));

    expect(screen.getByRole('button', { name: '使用 Google 继续' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByLabelText('账号')).not.toBeInTheDocument());
  });

  it('toggles password visibility and signs in with the password only', async () => {
    searchParamsMock.mockReturnValue([new URLSearchParams('redirect=%2Fsettings')]);
    render(<LoginPanelHarness />);

    fireEvent.click(screen.getByRole('button', { name: '显示其他选项' }));
    fireEvent.change(screen.getByLabelText('账号'), { target: { value: 'alice' } });
    fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'secret' } });

    const passwordInput = screen.getByLabelText('密码');
    expect(passwordInput).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: '显示内容' }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    fireEvent.click(screen.getByRole('button', { name: '登录' }));

    await waitFor(() => expect(loginMock).toHaveBeenCalledWith('secret'));
    await waitFor(() => expect(loadMenuDataMock).toHaveBeenCalledTimes(1));
    expect(registerAsyncRoutesMock).toHaveBeenCalledTimes(1);
    expect(navigateMock).toHaveBeenCalledWith('/settings', { replace: true });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('rejects unsafe redirect targets and falls back to /home', async () => {
    searchParamsMock.mockReturnValue([new URLSearchParams('redirect=%2F%2Fevil.example')]);
    render(<LoginPanelHarness />);

    fireEvent.click(screen.getByRole('button', { name: '显示其他选项' }));
    fireEvent.change(screen.getByLabelText('账号'), { target: { value: 'alice' } });
    fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'secret' } });
    fireEvent.click(screen.getByRole('button', { name: '登录' }));

    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/home', { replace: true }));
  });

  it('shows an invalid credentials error when the backend rejects the password', async () => {
    loginMock.mockResolvedValue({ success: false, error: loginError(401) });
    render(<LoginPanelHarness />);

    fireEvent.click(screen.getByRole('button', { name: '显示其他选项' }));
    fireEvent.change(screen.getByLabelText('账号'), { target: { value: 'alice' } });
    fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'secret' } });
    fireEvent.click(screen.getByRole('button', { name: '登录' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('验证未通过');
    expect(screen.getByRole('alert')).toHaveTextContent('密码错误，请重新输入');
    expect(navigateMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '关闭' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows a rate limited error when login attempts are throttled', async () => {
    loginMock.mockResolvedValue({ success: false, error: loginError(429) });
    render(<LoginPanelHarness />);

    fireEvent.click(screen.getByRole('button', { name: '显示其他选项' }));
    fireEvent.change(screen.getByLabelText('账号'), { target: { value: 'alice' } });
    fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'secret' } });
    fireEvent.click(screen.getByRole('button', { name: '登录' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('尝试次数过多，请稍后再试');
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it('shows validation errors for empty account or password and clears them on input', () => {
    render(<LoginPanelHarness />);
    fireEvent.click(screen.getByRole('button', { name: '显示其他选项' }));

    fireEvent.click(screen.getByRole('button', { name: '登录' }));
    expect(screen.getByRole('alert')).toHaveTextContent('请输入账号');
    expect(screen.getByLabelText('账号')).toHaveAttribute('aria-describedby', 'login-credentials-error');
    expect(screen.getByLabelText('账号')).not.toHaveAttribute('aria-invalid');

    fireEvent.change(screen.getByLabelText('账号'), { target: { value: 'alice' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '登录' }));
    expect(screen.getByRole('alert')).toHaveTextContent('请输入密码');
    expect(screen.getByLabelText('密码')).toHaveAttribute('aria-describedby', 'login-credentials-error');
    expect(screen.getByLabelText('密码')).not.toHaveAttribute('aria-invalid');
    expect(loginMock).not.toHaveBeenCalled();
  });

  it('logs social login clicks with provider and click time', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    render(<LoginPanelHarness />);

    fireEvent.click(screen.getByRole('button', { name: '使用 Google 继续' }));
    expect(logSpy).toHaveBeenCalledWith(
      '[login2] social login click',
      expect.objectContaining({ provider: 'google', clickedAt: expect.any(String) }),
    );

    fireEvent.click(screen.getByRole('button', { name: '使用 Apple 继续' }));
    expect(logSpy).toHaveBeenCalledWith(
      '[login2] social login click',
      expect.objectContaining({ provider: 'apple', clickedAt: expect.any(String) }),
    );

    logSpy.mockRestore();
  });
});
