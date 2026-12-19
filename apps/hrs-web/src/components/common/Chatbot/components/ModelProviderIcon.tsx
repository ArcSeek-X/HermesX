/**
 * @file ModelProviderIcon.tsx
 * @description 模型厂商标识：按 provider 映射到对应厂商图标，作为模型选择器触发器与列表项前置图标。
 *              图标固定为 16px 且禁止收缩，不依赖父级百分比宽高，避免组件库样式未就绪时被内容撑大。
 * @author Lensgcx (GaoCangxiong)
 */

/** 模型厂商标识属性。 */
export interface ModelProviderIconProps {
  /** 模型厂商标识，按关键词匹配 Anthropic、OpenAI 或 Google，未匹配时展示通用图标。 */
  provider?: string;
}

/** Anthropic / Claude 厂商图标。 */
const AnthropicMark = () => (
  <svg className="size-4 shrink-0 text-[#D97757]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9 4.9 19.1" />
  </svg>
);

/** OpenAI 厂商图标。 */
const OpenAIMark = () => (
  <svg className="size-4 shrink-0 text-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <ellipse cx="12" cy="12" rx="4.2" ry="9" />
    <ellipse cx="12" cy="12" rx="4.2" ry="9" transform="rotate(60 12 12)" />
    <ellipse cx="12" cy="12" rx="4.2" ry="9" transform="rotate(120 12 12)" />
  </svg>
);

/** Google / Gemini 厂商图标。 */
const GoogleMark = () => (
  <svg className="size-4 shrink-0 text-primary" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2c.6 5.5 4.5 9.4 10 10-5.5.6-9.4 4.5-10 10-.6-5.5-4.5-9.4-10-10 5.5-.6 9.4-4.5 10-10Z" />
  </svg>
);

/** 未识别厂商时使用的通用模型图标。 */
const DefaultProviderMark = () => (
  <svg className="size-4 shrink-0 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <path d="M8 12h8M12 8v8" strokeLinecap="round" />
  </svg>
);

export const ModelProviderIcon = ({ provider }: ModelProviderIconProps) => {
  const providerKey = provider?.toLowerCase() ?? '';
  if (providerKey.includes('anthropic') || providerKey.includes('claude')) {
    return <AnthropicMark />;
  }
  if (providerKey.includes('openai')) {
    return <OpenAIMark />;
  }
  if (providerKey.includes('gemini') || providerKey.includes('google')) {
    return <GoogleMark />;
  }
  return <DefaultProviderMark />;
};
