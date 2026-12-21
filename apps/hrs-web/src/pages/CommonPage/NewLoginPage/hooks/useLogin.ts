/**
 * @file useLogin.ts
 * @description 新登录页的登录逻辑 Hook：集中管理登录方式、账号密码、密码可见性，以及第三方登录与账号密码提交的交互处理和日志输出。
 * @author Lensgcx (GaoCangxiong)
 */
import { useCallback, useState } from 'react';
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

  /** 账号密码提交处理：校验必填项、打印输入内容并模拟认证失败提示，后续接入真实认证服务。 */
  const handleSubmit = useCallback(() => {
    if (!account.trim()) {
      setError('accountRequired');
      return;
    }
    if (!password) {
      setError('passwordRequired');
      return;
    }
    try {
      console.log('[login2] credentials submit', { account, password });
      setError('invalidCredentials');
    } catch {
      setError('unknown');
    }
  }, [account, password]);

  return {
    method,
    account,
    password,
    passwordVisible,
    error,
    onMethodChange: handleMethodChange,
    onAccountChange: handleAccountChange,
    onPasswordChange: handlePasswordChange,
    onPasswordVisibleChange: handlePasswordVisibleChange,
    onSocialLogin: handleSocialLogin,
    onSubmit: handleSubmit,
    onErrorDismiss: handleErrorDismiss,
  };
}
