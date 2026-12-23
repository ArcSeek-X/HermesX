/**
 * @file LoginPanel.tsx
 * @description 新登录页的核心操作区，在第三方登录入口与账号密码登录表单之间切换。
 * @author Lensgcx (GaoCangxiong)
 */
import type { CSSProperties, ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronRight, X } from 'lucide-react';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { HrsButton } from '@components/basic/HrsButton';
import { HrsInput } from '@components/basic/HrsInput';
import { EyeToggleIcon } from '@components/common/EyeToggleIcon/EyeToggleIcon';
import { cn } from '@utils/cn';

/** 第三方登录服务提供方。 */
export type SocialProvider = 'google' | 'apple';

/** 登录方式。 */
export type LoginMethod = 'social' | 'credentials';

/** 登录错误码，由登录逻辑层给出，界面按当前语言展示对应提示。 */
export type LoginErrorCode = 'accountRequired' | 'passwordRequired' | 'invalidCredentials' | 'rateLimited' | 'unknown';

/** 登录错误码与 i18n 文案 key 的对应关系。 */
const LOGIN_ERROR_TEXT = {
  accountRequired: 'auth.login.error.accountRequired',
  passwordRequired: 'auth.login.error.passwordRequired',
  invalidCredentials: 'auth.login.error.invalidCredentials',
  rateLimited: 'auth.login.error.rateLimited',
  unknown: 'auth.login.error.unknown',
} as const;

/** 登录操作区的受控状态与回调。 */
export interface LoginPanelState {
  /** 当前登录方式。 */
  method: LoginMethod;
  /** 账号输入值。 */
  account: string;
  /** 密码输入值。 */
  password: string;
  /** 密码是否以明文显示。 */
  passwordVisible: boolean;
  /** 当前登录错误，null 表示无错误。 */
  error: LoginErrorCode | null;
  /** 是否正在提交登录请求。 */
  isSubmitting: boolean;
  /** 切换登录方式。 */
  onMethodChange: (method: LoginMethod) => void;
  /** 账号输入变化回调。 */
  onAccountChange: (value: string) => void;
  /** 密码输入变化回调。 */
  onPasswordChange: (value: string) => void;
  /** 密码可见性变化回调。 */
  onPasswordVisibleChange: (visible: boolean) => void;
  /** 第三方登录入口点击回调。 */
  onSocialLogin: (provider: SocialProvider) => void;
  /** 账号密码表单提交回调。 */
  onSubmit: () => void;
  /** 关闭登录错误提示回调。 */
  onErrorDismiss: () => void;
}

/** 登录操作区的展示属性。 */
interface LoginPanelProps extends LoginPanelState {
  /** 画面采用的固定主题。 */
  theme: 'light' | 'dark';
}

/** Google 品牌图标，沿用登录页设计稿的单色路径。 */
function GoogleIcon() {
  return (
    <svg className="size-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.45c-.28 1.47-1.12 2.72-2.39 3.57a7.32 7.32 0 0 1-4.06 1.14 7.2 7.2 0 1 1 4.91-12.46l3.47-3.46A11.93 11.93 0 0 0 12 0a12 12 0 1 0 0 24c6.91 0 11.49-4.77 11.49-11.73Z" />
    </svg>
  );
}

/** Apple 品牌图标，沿用登录页设计稿的单色路径。 */
function AppleIcon() {
  return (
    <svg className="size-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M17.04 0c.18 1.43-.46 2.88-1.27 3.86-.86 1.03-2.26 1.82-3.6 1.71-.18-1.38.5-2.83 1.28-3.71C14.31.85 15.8.09 17.04 0ZM21.9 17.55c-.48 1.45-.99 2.33-1.81 3.59-1.15 1.75-2.3 2.84-3.72 2.86-1.39.02-1.85-.88-3.92-.88s-2.6.85-3.91.9c-1.42.06-2.65-1.25-3.8-3C1.52 16.13 1.19 10.4 3.18 7.91a5.66 5.66 0 0 1 4.55-2.4c1.68 0 2.74.97 4.14.97 1.36 0 2.2-.97 4.13-.97 1.52 0 3.39.82 4.56 2.29-4.01 2.25-3.35 8.08 1.34 9.75Z" />
    </svg>
  );
}

/**
 * 登录操作区副标题行：欢迎说明文案或带分隔线的提示，两种登录方式共用同一间距与行高。
 * @param props 副标题内容及是否渲染两侧分隔线。
 * @returns 与登录方式内容一同进出场的副标题行。
 */
function SubTitle({ children, divider = false }: { children: ReactNode; divider?: boolean }) {
  return (
    <p
      className={cn(
        'mt-[calc(var(--login-unit)*0.5625)] mb-[calc(var(--login-unit)*1.75)] leading-[calc(var(--login-unit)*1.375)] text-[var(--login-muted)] max-[740px]:mt-2 max-[740px]:mb-5',
        divider && 'flex items-center gap-3 before:h-px before:flex-1 before:bg-[var(--login-line)] after:h-px after:flex-1 after:bg-[var(--login-line)]',
      )}
    >
      {children}
    </p>
  );
}

/**
 * 渲染登录核心操作区：欢迎标题、说明文案与可切换的登录方式。
 * @param props 画面主题及受控的登录方式表单状态。
 * @returns 居中的登录操作区内容。
 */
export function LoginPanel({
  theme, method, account, password, passwordVisible, error, isSubmitting,
  onMethodChange, onAccountChange, onPasswordChange, onPasswordVisibleChange,
  onSocialLogin, onSubmit, onErrorDismiss,
}: LoginPanelProps) {
  /** 界面语言翻译函数，用于产出操作区文案。 */
  const { t } = useUiLanguage();
  /** 是否采用深色画面配色。 */
  const isDark = theme === 'dark';
  /** 两种主题共享的登录按钮布局。 */
  const actionClass = 'w-full h-[calc(var(--login-unit)*2.875)] gap-2.5 rounded-[6px] border shadow-none disabled:opacity-100';
  /** 主操作按钮的反色配色。 */
  const primaryClass = isDark
    ? 'border-transparent bg-[#efeff0] text-[#0b0b0c] hover:bg-[#d4d4d8]'
    : 'border-transparent bg-[#101012] text-[#fafafa] hover:bg-[#27272a]';
  /** 次要操作按钮与输入框的灰色配色。 */
  const secondaryClass = isDark
    ? 'border-[#28282a] bg-[#141415] text-[#fafafa] hover:bg-[#202022]'
    : 'border-[#dadadb] bg-[#e8e8e8] text-[#101012] hover:bg-[#dcdcdc]';
  /** 是否遵循系统「减少动态效果」偏好，开启时跳过方式切换动画。 */
  const reducedMotion = useReducedMotion();
  /** 账号密码输入框的统一外观，需覆盖全局主题下的表单字段样式。 */
  const inputClass = cn(
    'h-[calc(var(--login-unit)*2.875)] w-full rounded-[6px] px-3.5 shadow-none transition-colors select-text',
    isDark
      ? 'border-[#28282a] bg-[#141415] text-[#fafafa] placeholder:text-[#8a8a8e] hover:border-[#3a3a3d] hover:bg-[#18181a]'
      : 'border-[#dadadb] bg-[#e8e8e8] text-[#101012] placeholder:text-[#77777a] hover:border-[#c8c8ca] hover:bg-[#e2e2e2]',
  );
  /** 覆盖全局表单字段在聚焦与悬停时读取的主题变量，使输入框配色跟随画面主题。 */
  const inputStyle = {
    '--field-border': isDark ? '#28282a' : '#dadadb',
    '--field-border-hover': isDark ? '#3a3a3d' : '#c8c8ca',
    '--field-border-focus': '#599fff',
    '--field-focus': isDark ? '#18181a' : '#e2e2e2',
    '--field-foreground': isDark ? '#fafafa' : '#101012',
    '--field-placeholder': isDark ? '#8a8a8e' : '#77777a',
  } as CSSProperties;
  /** 错误提示卡片读取的主题变量：左侧边框与标题语义色、半透明卡片底色。 */
  const errorToastStyle = {
    '--destructive': isDark ? '349 100% 63%' : '349 82% 56%',
    '--toast-surface': isDark ? 'hsl(230 20% 20% / 0.4)' : 'hsl(0 0% 95% / 0.55)',
  } as CSSProperties;

  /** 新旧登录方式切换时的缓动曲线，进退对称。 */
  const swapEase: [number, number, number, number] = [0.22, 1, 0.36, 1];
  /** 登录方式内容容器的进入与退场动效。 */
  const panelMotion = {
    initial: { opacity: 0, y: 0 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: 0, transition: { duration: reducedMotion ? 0 : 0.18, ease: swapEase } },
    transition: { duration: reducedMotion ? 0 : 0.26, delay: reducedMotion ? 0 : 0.06, ease: swapEase },
  };

  return (
    <div className="w-[min(80%,calc(var(--login-unit)*25))] translate-y-[calc(var(--login-unit)*0.2)] text-center text-[calc(var(--login-unit)*0.875)] max-[740px]:w-[min(78%,380px)] max-[740px]:-translate-y-3.5">
      <h1 className="text-[calc(var(--login-unit)*2.125)] leading-[calc(var(--login-unit)*2.625)] font-medium tracking-[-0.037em] max-[1000px]:text-[30px] max-[1000px]:leading-9 max-[740px]:text-[27px] max-[740px]:leading-[31px]">
        {t('auth.login.welcome.title')}<br/>
        {t('auth.login.welcome.brand')}
        <span className="ml-0.4 bg-gradient-to-r from-[var(--login-brand-start)] to-[var(--login-brand-end)] bg-clip-text text-transparent drop-shadow-[0_0_20px_var(--login-accent-glow)]">X</span>
      </h1>
      {/* 预留账号密码模式的高度，切换登录方式时标题与页面布局不跳动。 */}
      <div className="grid min-h-[calc(56px+var(--login-unit)*17.5125)] max-[740px]:min-h-[calc(84px+var(--login-unit)*15.2)]">
        <AnimatePresence initial={false}>
          {/* 快捷登录（Google、apple）*/}
          {method === 'social' ? (
            <motion.div
              key="social"
              className="col-start-1 row-start-1"
              {...panelMotion}
            >
              <SubTitle>{t('auth.login.welcome.description')}</SubTitle>
              <HrsButton
                className={cn(actionClass, 'mb-[calc(var(--login-unit)*0.8)]', primaryClass)}
                size="md"
                variant="outline"
                isDisabled={isSubmitting}
                onClick={() => onSocialLogin('google')}
              >
                <GoogleIcon />
                {t('auth.login.action.continueGoogle')}
              </HrsButton>
              <HrsButton
                className={cn(actionClass, secondaryClass)}
                size="md"
                variant="outline"
                isDisabled={isSubmitting}
                onClick={() => onSocialLogin('apple')}
              >
                <AppleIcon />
                {t('auth.login.action.continueApple')}
              </HrsButton>
              <div className="flex h-[calc(var(--login-unit)*2.5)] items-center gap-3 text-xs text-[var(--login-muted)] before:h-px before:flex-1 before:bg-[var(--login-line)] after:h-px after:flex-1 after:bg-[var(--login-line)] max-[740px]:h-10">
                {t('auth.login.action.or')}
              </div>
              <HrsButton
                className={cn(actionClass, secondaryClass)}
                size="md"
                variant="outline"
                isDisabled={isSubmitting}
                onClick={() => onMethodChange('credentials')}
              >
                {t('auth.login.action.showOtherOptions')}
              </HrsButton>
            </motion.div>
          ) :
          /* 账号密码登录 */
          (
            <motion.div
              key="credentials"
              className="col-start-1 row-start-1"
              {...panelMotion}
            >
              <SubTitle divider>{t('auth.login.credentials.divider')}</SubTitle>
              <form
                className="flex flex-col gap-[calc(var(--login-unit)*0.7)]"
                onSubmit={(event) => {
                  event.preventDefault();
                  onSubmit();
                }}
              >
                <HrsInput
                  className={inputClass}
                  style={inputStyle}
                  name="account"
                  type="text"
                  value={account}
                  placeholder={t('auth.login.credentials.account')}
                  size="lg"
                  autoComplete="username"
                  clearable={false}
                  disabled={isSubmitting}
                  aria-label={t('auth.login.credentials.account')}
                  aria-describedby={error ? 'login-credentials-error' : undefined}
                  onChange={(event) => onAccountChange(event.target.value)}
                />
                <div className="relative">
                  <HrsInput
                    className={cn(inputClass, 'w-full pr-11')}
                    style={inputStyle}
                    name="password"
                    type={passwordVisible ? 'text' : 'password'}
                    value={password}
                    placeholder={t('auth.login.credentials.password')}
                    size="lg"
                    autoComplete="current-password"
                    clearable={false}
                    disabled={isSubmitting}
                    aria-label={t('auth.login.credentials.password')}
                    aria-describedby={error ? 'login-credentials-error' : undefined}
                    onChange={(event) => onPasswordChange(event.target.value)}
                  />
                  <button
                    className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[6px] text-[var(--login-muted)] transition-colors hover:text-current"
                    type="button"
                    disabled={isSubmitting}
                    aria-label={passwordVisible ? t('common.hideContent') : t('common.showContent')}
                    onClick={() => onPasswordVisibleChange(!passwordVisible)}
                  >
                    <EyeToggleIcon visible={passwordVisible} className="size-4" />
                  </button>
                </div>
                {/* 登录错误的提示 */}
                {error && (
                  <div
                    id="login-credentials-error"
                    role="alert"
                    style={errorToastStyle}
                    className="flex w-full items-center gap-2 rounded-md border-l-4 border-l-danger bg-[var(--toast-surface)] pl-4 pr-1 py-2 text-left shadow-sm backdrop-blur"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm leading-5 font-semibold text-danger">{t('auth.login.error.title')}</p>
                      <p className="mt-1 text-xs leading-4 text-[var(--login-muted)]">{t(LOGIN_ERROR_TEXT[error])}</p>
                    </div>
                    <button
                      type="button"
                      aria-label={t('common.close')}
                      onClick={onErrorDismiss}
                      className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-[var(--login-muted)] transition-colors hover:bg-[var(--login-line)] hover:text-current"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
                <HrsButton
                  className={cn(actionClass, primaryClass, 'mt-[calc(var(--login-unit)*0.5)]')}
                  size="lg"
                  type="submit"
                  variant="outline"
                  isLoading={isSubmitting}
                  loadingText={t('auth.login-old.loginSubmitting')}
                >
                  {t('auth.login.credentials.submit')}
                  <ChevronRight className="size-4" strokeWidth={2} aria-hidden="true" />
                </HrsButton>
              </form>

              {/* 返回其他登录方式 */}
              <HrsButton
                className="mt-[calc(var(--login-unit)*0.75)] h-[calc(var(--login-unit)*1.5)] gap-0 rounded-[6px] border-none bg-transparent px-2 py-0 !text-[calc(var(--login-unit)*0.8125)] leading-none font-normal text-[var(--login-muted)] shadow-none hover:bg-transparent hover:text-current"
                size="xs"
                variant="ghost"
                isDisabled={isSubmitting}
                onClick={() => onMethodChange('social')}
              >
                {t('auth.login.credentials.back')}
              </HrsButton>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
