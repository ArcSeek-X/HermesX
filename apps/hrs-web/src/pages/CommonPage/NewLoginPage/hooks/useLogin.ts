/**
 * @file useLogin.ts
 * @description 新登录页的登录逻辑 Hook：集中管理登录方式、账号密码、密码可见性与提交状态，接入真实认证、登录成功后的菜单与路由初始化以及跳转。
 * @author Lensgcx (GaoCangxiong)
 */
import { useCallback, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '@/stores/AuthStore';
import { loadMenuData } from '@/router/loadMenuData';
import { registerAsyncRoutes } from '@/router/routeRegistration';
import type { LoginErrorCode, LoginMethod, LoginPanelState, SocialProvider } from '../components/LoginPanel';

/**
 * 管理登录操作区的状态与交互回调，供 NewLoginPage 与 LoginPanel 双向绑定。
 * @returns 登录操作区受控状态及登录相关回调。
 */
export function useLogin(): LoginPanelState {
  /** 当前选择的登录方式，默认展示第三方登录入口。 */
  const [method, setMethod] = useState<LoginMethod>('social');
  /** 账号密码登录表单的账号输入值。 */
  const [account, setAccount] = useState('');
  /** 账号密码登录表单的密码输入值。 */
  const [password, setPassword] = useState('');
  /** 密码是否以明文显示。 */
  const [passwordVisible, setPasswordVisible] = useState(false);
  /** 当前登录错误码，null 表示无错误。 */
  const [error, setError] = useState<LoginErrorCode | null>(null);
  /** 是否正在提交登录请求。 */
  const [isSubmitting, setSubmitting] = useState(false);
  /** 登录方法，由认证 Store 统一维护登录态。 */
  const login = useAuthStore((state) => state.login);
  /** 路由导航函数。 */
  const navigate = useNavigate();
  /** URL 查询参数，用于提取登录成功后的重定向地址。 */
  const [searchParams] = useSearchParams();
  /** 原始重定向地址，从查询参数 redirect 中获取。 */
  const rawRedirect = searchParams.get('redirect') ?? '';
  /** 安全校验后的重定向地址：仅允许相对路径，缺省跳转首页。 */
  const redirect =
    rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '/home';

  /** 切换登录方式，同时清除上一次错误提示。 */
  const handleMethodChange = useCallback((nextMethod: LoginMethod) => {
    setMethod(nextMethod);
    setError(null);
  }, []);

  /** 更新账号输入值，同时清除错误提示。 */
  const handleAccountChange = useCallback((value: string) => {
    setAccount(value);
    setError(null);
  }, []);

  /** 更新密码输入值，同时清除错误提示。 */
  const handlePasswordChange = useCallback((value: string) => {
    setPassword(value);
    setError(null);
  }, []);

  /** 切换密码可见性。 */
  const handlePasswordVisibleChange = useCallback((visible: boolean) => setPasswordVisible(visible), []);

  /** 关闭当前错误提示。 */
  const handleErrorDismiss = useCallback(() => setError(null), []);

  /** 第三方登录入口点击处理，记录点击时间；当前仅打印日志，后续接入认证服务。 */
  const handleSocialLogin = useCallback((provider: SocialProvider) => {
    console.log('[login2] social login click', { provider, clickedAt: new Date().toISOString() });
  }, []);

  /** 账号密码提交处理：校验必填项，调用认证接口，成功后加载菜单、注册路由并跳转目标页。 */
  const handleSubmit = useCallback(async () => {
    if (isSubmitting) return;
    if (!account.trim()) {
      setError('accountRequired');
      return;
    }
    if (!password) {
      setError('passwordRequired');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const result = await login(password);
      if (!result.success) {
        const status = result.error?.status;
        if (status === 429) {
          setError('rateLimited');
        } else if (status === 401) {
          setError('invalidCredentials');
        } else {
          setError('unknown');
        }
        return;
      }
      await loadMenuData();
      registerAsyncRoutes();
      navigate(redirect, { replace: true });
    } catch {
      setError('unknown');
    } finally {
      setSubmitting(false);
    }
  }, [account, password, isSubmitting, login, redirect, navigate]);

  return {
    method,
    account,
    password,
    passwordVisible,
    error,
    isSubmitting,
    onMethodChange: handleMethodChange,
    onAccountChange: handleAccountChange,
    onPasswordChange: handlePasswordChange,
    onPasswordVisibleChange: handlePasswordVisibleChange,
    onSocialLogin: handleSocialLogin,
    onSubmit: handleSubmit,
    onErrorDismiss: handleErrorDismiss,
  };
}
