import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLanguageProvider } from '@/contexts/UiLanguageContext';
import { LoginPanel } from '../CommonPage/NewLoginPage/components/LoginPanel';
import { useLogin } from '../CommonPage/NewLoginPage/hooks/useLogin';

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
    window.localStorage.setItem('hrs.uiLanguage', 'zh');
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

  it('toggles password visibility and logs the credentials on submit', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    render(<LoginPanelHarness />);

    fireEvent.click(screen.getByRole('button', { name: '显示其他选项' }));
    fireEvent.change(screen.getByLabelText('账号'), { target: { value: 'alice' } });
    fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'secret' } });

    const passwordInput = screen.getByLabelText('密码');
    expect(passwordInput).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: '显示内容' }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    fireEvent.click(screen.getByRole('button', { name: '登录' }));
    expect(logSpy).toHaveBeenCalledWith('[login2] credentials submit', { account: 'alice', password: 'secret' });
    expect(screen.getByRole('alert')).toHaveTextContent('验证未通过');
    expect(screen.getByRole('alert')).toHaveTextContent('密码错误，请重新输入');

    fireEvent.click(screen.getByRole('button', { name: '关闭' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    logSpy.mockRestore();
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
