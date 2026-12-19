/**
 * @file ChatPage.tsx
 * @description AI 对话页面（问股），提供智能问答交互功能。
 *              对应路由：/chat，是 Web 端核心交互页面之一。
 *
 * 主要功能：
 * - 多技能策略选择：用户可同时选择最多 3 个分析技能（如缠论、波浪理论等）
 * - 流式响应：通过 SSE 实时展示 AI 分析进度和结果
 * - 思考过程展示：可折叠查看 AI 的工具调用、推理步骤和耗时
 * - 历史会话管理：侧边栏展示历史对话列表，支持切换、删除、新建
 * - 追问上下文：从报告页跳转时自动携带股票上下文，支持连续追问
 * - 活跃股票上下文：根据用户消息自动解析当前分析的股票，支持自选股操作
 * - 上下文压缩开关：长会话场景下可启用 token 压缩以节省成本
 * - 消息导出：支持导出整段会话或单条消息为 Markdown 文件
 * - 通知渠道发送：可将会话内容发送到已配置的通知机器人/邮箱
 *
 * 核心依赖：
 * - useAgentChatStore：全局对话状态管理（消息列表、流式连接、会话切换等）
 * - agentApi：Agent 后端接口（技能列表、状态查询、会话删除、通知发送）
 * - systemConfigApi：系统配置接口（自选股管理、上下文压缩配置）
 * - useStockIndex：股票索引 Hook（用于从消息中匹配股票名称）
 * - useUiLanguage：UI 语言上下文（国际化文本）
 *
 * 性能约定：
 * - 流式进度和输入草稿更新频繁，消息行使用 React.memo 独立渲染，避免重新解析历史 Markdown；
 * - 模型列表、快捷问题、侧边栏与 Chatbot 回调按依赖记忆化，并仅订阅页面实际使用的状态。
 *
 * @author Lensgcx (GaoCangxiong)
 * @module pages
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  Clock3,
  Download,
  LoaderCircle,
  Menu,
  Plus,
  Send,
  Trash2,
  Zap,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { cn } from '@utils/cn';
import { downloadSession, formatSessionAsMarkdown } from '@utils/chatExport';
import { isNearBottom } from '@utils/chatScroll';
import { extractStockCodesFromMessage } from '@utils/chatStockCode';
import { findMatchingStockCode, includesStockCode, normalizeStockCode } from '@utils/stock/stockCode';
import type { ChatFollowUpContext } from '@utils/chatFollowUp';
import {
  buildFollowUpPrompt,
  parseFollowUpRecordId,
  resolveChatFollowUpContext,
  sanitizeFollowUpStockCode,
  sanitizeFollowUpStockName,
} from '@utils/chatFollowUp';
import { agentApi, type AgentModelDeployment, type AgentStatusResponse, type SkillInfo } from '@/api/agent/agent';
import type { ModelSelectorModel } from '@heroui-pro/react/model-selector';
import { systemConfigApi } from '@/api/system/systemConfig';
import { createParsedApiError, getParsedApiError } from '@/api/error/error';
import { InlineToast, Badge, Button, Chatbot, ConfirmDialog, InlineAlert, ScrollArea, Tooltip } from '@components';
import { EmptyState } from '@components/basic/EmptyState';
import { DashboardStateBlock } from '@components/dashboard/DashboardStateBlock';
import { useStockIndex } from '../../hooks/useStockIndex';
import type { StockIndexItem } from '../../types/stockIndex';
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import {
  useAgentChatStore,
  type Message,
} from '../../stores/agentChatStore';
import { ChatMessageItem } from './ChatPage/components/ChatMessageItem';
import { getCurrentStage, getMessageSkillLabel } from './ChatPage/utils/chatMessagePresentation';

/** Codex 后端不展示模型选择器，使用稳定空数组避免破坏子组件记忆化。 */
const EMPTY_MODEL_OPTIONS: ModelSelectorModel[] = [];
/** Chatbot 模型不可用时的稳定占位文案，避免内联字面量重复计算。 */
const CODEX_MODEL_PLACEHOLDER = 'Codex 管理模型';
const DEFAULT_MODEL_PLACEHOLDER = '问股默认模型';

// 当前活跃股票上下文类型，从追问上下文中提取股票代码和名称
type ActiveStockContext = Pick<ChatFollowUpContext, 'stock_code' | 'stock_name'>;

// 快捷问题列表：每个问题绑定一个分析技能和对应的股票上下文
const QUICK_QUESTIONS: Array<{
  label: string;
  skill: string;
  stockContext?: ActiveStockContext;
}> = [
  { label: '用缠论分析茅台', skill: 'chan_theory', stockContext: { stock_code: '600519', stock_name: '贵州茅台' } },
  { label: '波浪理论看宁德时代', skill: 'wave_theory', stockContext: { stock_code: '300750', stock_name: '宁德时代' } },
  { label: '分析比亚迪趋势', skill: 'bull_trend', stockContext: { stock_code: '002594', stock_name: '比亚迪' } },
  { label: '用箱体震荡分析 A 股中芯国际 688981', skill: 'box_oscillation', stockContext: { stock_code: '688981', stock_name: '中芯国际' } },
  { label: '分析腾讯 hk00700', skill: 'bull_trend', stockContext: { stock_code: 'HK00700', stock_name: '腾讯控股' } },
  { label: '用情绪周期分析东方财富', skill: 'emotion_cycle', stockContext: { stock_code: '300059', stock_name: '东方财富' } },
];

const MAX_SELECTED_SKILLS = 3; // 最多可选的分析技能数量
const CONTEXT_COMPRESSION_CONFIG_KEY = 'AGENT_CONTEXT_COMPRESSION_ENABLED'; // 上下文压缩配置项的 key
const AGENT_MODEL_CONFIG_KEY = 'AGENT_LITELLM_MODEL';
const INHERIT_AGENT_MODEL = '__inherit_model__';
const CHAT_ATTACHMENT_ACCEPT = '.txt,.md,.csv,.tsv,.json,.log';
/** 允许上传的文本附件扩展名列表，输入过滤与发送前校验共用，避免每次校验重复拆分字符串。 */
const CHAT_ATTACHMENT_EXTENSIONS = CHAT_ATTACHMENT_ACCEPT.split(',');
const MAX_CHAT_ATTACHMENT_BYTES = 64 * 1024;
const MAX_CHAT_ATTACHMENTS = 5;
const MODEL_PROVIDER_LABELS: Record<string, string> = {
  anthropic: 'Anthropic',
  openai: 'OpenAI',
  deepseek: 'DeepSeek',
  gemini: 'Google',
  google: 'Google',
  moonshot: 'Moonshot',
  dashscope: '通义千问',
  zhipu: '智谱',
  minimax: 'MiniMax',
  volcengine: '火山引擎',
  siliconflow: 'SiliconFlow',
  openrouter: 'OpenRouter',
  ollama: 'Ollama',
  aihubmix: 'AIHubmix',
  anspire: 'Anspire',
};
const DEFAULT_MODEL_PROVIDER = '其他';
const MODEL_EFFORT_META: Record<string, { label: string; description: string; tone?: 'max' | 'ultra' }> = {
  minimal: { label: '极低', description: '最快响应，消耗最少用量。' },
  low: { label: '低', description: '更快响应，消耗更少用量。' },
  medium: { label: '中', description: '平衡速度与推理深度。' },
  high: { label: '高', description: '更深入推理，消耗更多用量。' },
  max: { label: '最高', description: '使用更多用量额度以换取更深入推理。', tone: 'max' },
};
// 强比较信号：消息中包含明确的比较意图（如"比较""对比""vs"）
const STRONG_COMPARE_STOCK_MESSAGE_RE = /比较|对比|\bvs\b|和[^，。,.!?！？]{0,40}比/i;
// 弱比较信号：消息中出现差异、区别等词，需结合其他条件判断
const WEAK_COMPARE_STOCK_MESSAGE_RE = /差异(?!化)|区别|不同|相比|对照|比一比/;
// 选择类比较：消息中出现"哪个""二选一"等选择意图
const CHOICE_COMPARE_STOCK_MESSAGE_RE = /哪个|哪只|哪一个|谁更|更值得|更适合|怎么选|选哪|二选一/;
// 关联比较：消息中通过连词关联两只股票并提及差异/区别等
const LINKED_COMPARE_STOCK_MESSAGE_RE = /(?:和|与|跟|同)[^，。,.!?！？]{0,40}(?:差异(?!化)|区别|不同|相比|对照|比一比)/;
// 切换股票信号：消息中包含切换分析对象的意图（如"换成""改看"）
const SWITCH_STOCK_MESSAGE_RE = /换成|改看|分析|看看|研究|诊断/;

// 当前活跃股票解析结果：context 为股票上下文，useForCurrentSend 标记是否随本次请求发送
type ActiveStockResolution = {
  context: ActiveStockContext;
  useForCurrentSend: boolean;
};

/**
 * 根据用户消息中的股票名称，从股票索引中唯一匹配出对应的股票上下文。
 * 仅当消息中恰好匹配到一只股票时返回结果，避免歧义。
 * @param message - 用户输入的消息文本
 * @param index - 股票索引列表
 * @returns 唯一匹配的股票上下文，或 null
 */
const resolveUniqueStockNameContext = (
  message: string,
  index: StockIndexItem[],
): ActiveStockContext | null => {
  const normalizedMessage = message.trim().toLocaleLowerCase();
  if (!normalizedMessage) return null;

  // 遍历索引，通过中文名、英文名、别名收集所有匹配的股票
  const matches = new Map<string, ActiveStockContext>();
  for (const item of index) {
    if (!item.active) continue;
    // 中文名至少 2 个字，英文名至少 3 个字符，避免短词误匹配
    const terms = [item.name, item.nameEn, ...(item.aliases || [])]
      .map((term) => term?.trim())
      .filter((term): term is string => Boolean(term))
      .filter((term) => /[\u3400-\u9fff]/.test(term) ? term.length >= 2 : term.length >= 3);
    if (!terms.some((term) => normalizedMessage.includes(term.toLocaleLowerCase()))) {
      continue;
    }
    const stockCode = normalizeStockCode(item.canonicalCode);
    matches.set(stockCode, { stock_code: stockCode, stock_name: item.name || null });
  }

  // 仅当唯一匹配时返回，多匹配视为歧义
  return matches.size === 1 ? [...matches.values()][0] : null;
};

/** 单条消息基础操作按钮样式，对应原全局 .chat-copy-btn，统一使用 Tailwind。 */
const CHAT_ACTION_BUTTON_CLASS = 'inline-flex h-[1.625rem] cursor-pointer items-center gap-1 rounded-md border border-primary/20 bg-primary/10 px-[0.6rem] py-[0.6rem] text-[0.8rem] text-primary transition-[transform,background-color] duration-150 hover:bg-primary/18 active:translate-y-0 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/16';
/** 快捷问题按钮样式，对应原 .quick-question-btn，保留悬停和禁用态。 */
const QUICK_QUESTION_CLASS = 'rounded-full border border-border bg-card/70 px-3 py-1.5 text-sm text-secondary-text transition-all duration-200 hover:border-primary/40 hover:bg-primary/5 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60';

/**
 * 判断用户消息是否为股票比较类消息。
 * 通过强信号、选择类信号、弱信号等综合判断是否涉及多只股票比较。
 * @param message - 用户消息文本
 * @param stockCodes - 从消息中提取的股票代码列表
 * @param currentStockCode - 当前活跃的股票代码
 * @returns 是否为比较类消息
 */
const isCompareStockMessage = (
  message: string,
  stockCodes: string[],
  currentStockCode?: string | null,
): boolean => {
  // 强比较信号直接判定为比较消息
  if (STRONG_COMPARE_STOCK_MESSAGE_RE.test(message)) {
    return true;
  }
  const current = currentStockCode ? normalizeStockCode(currentStockCode) : null;
  // 过滤掉当前已选股票，只看新增的股票代码
  const newStockCodes = current
    ? stockCodes.filter((code) => code !== current)
    : stockCodes;
  // 新增股票 >= 2 只，视为比较
  if (newStockCodes.length >= 2) {
    return true;
  }
  // 选择类信号 + 总股票 >= 2 只，视为比较
  if (CHOICE_COMPARE_STOCK_MESSAGE_RE.test(message) && stockCodes.length >= 2) {
    return true;
  }
  // 无弱比较信号则不是比较
  if (!WEAK_COMPARE_STOCK_MESSAGE_RE.test(message)) {
    return false;
  }
  // 弱信号 + 总股票 >= 2 只，视为比较
  if (stockCodes.length >= 2) {
    return true;
  }
  // 无当前股票上下文则不判定
  if (!currentStockCode) {
    return false;
  }
  // 有新股票且消息中通过连词关联比较意图
  const hasNewStock = stockCodes.some((code) => code !== current);
  return hasNewStock && LINKED_COMPARE_STOCK_MESSAGE_RE.test(message);
};

/**
 * 从用户消息中解析出新的活跃股票上下文。
 * 根据消息中提取的股票代码、是否为比较消息、是否为切换操作等，
 * 决定是否更新活跃股票上下文以及是否随当前请求发送。
 * @param message - 用户消息文本
 * @param currentContext - 当前的活跃股票上下文
 * @returns 解析结果，包含新上下文和是否随本次发送的标记
 */
const resolveActiveStockContextFromMessage = (
  message: string,
  currentContext: ActiveStockContext | null,
): ActiveStockResolution | null => {
  const stockCodes = extractStockCodesFromMessage(message);
  const stockCode = stockCodes[0] ?? null;
  if (!stockCode) {
    return null;
  }

  const isCompare = isCompareStockMessage(message, stockCodes, currentContext?.stock_code);
  const isSwitch = SWITCH_STOCK_MESSAGE_RE.test(message);
  const currentStockCode = currentContext?.stock_code
    ? normalizeStockCode(currentContext.stock_code)
    : null;
  const newStockCodes = currentStockCode
    ? stockCodes.filter((code) => code !== currentStockCode)
    : stockCodes;
  // Explicit switches can mention the old stock; use the single new code when present.
  // 显式切换时可能提及旧股票，取唯一新增代码作为目标
  const targetStockCode = isSwitch && newStockCodes.length === 1
    ? newStockCodes[0]
    : stockCode;
  const isDifferentStock = currentStockCode !== targetStockCode;

  // Compare messages and implicit follow-ups must not rewrite the active stock context.
  // 比较消息和隐式追问不得覆盖活跃股票上下文
  if (isCompare || (currentContext && !isSwitch)) {
    return null;
  }

  return {
    context: {
      stock_code: targetStockCode,
      stock_name: currentContext && !isDifferentStock
        ? currentContext.stock_name
        : null,
    },
    // Only explicit switches should affect the context sent with the current request.
    // 仅显式切换操作才影响随当前请求发送的上下文
    useForCurrentSend: isSwitch && isDifferentStock,
  };
};

/**
 * 从历史消息列表中恢复活跃股票上下文。
 * 遍历所有用户消息，逐步解析并更新上下文，最终返回恢复后的上下文。
 * @param messages - 历史消息列表
 * @returns 恢复后的活跃股票上下文，或 null
 */
const restoreActiveStockContextFromMessages = (messages: Message[]): ActiveStockContext | null => {
  let restoredContext: ActiveStockContext | null = null;
  for (const message of messages) {
    if (message.role !== 'user') {
      continue;
    }
    const resolution = resolveActiveStockContextFromMessage(message.content, restoredContext);
    if (resolution) {
      restoredContext = resolution.context;
    }
  }
  return restoredContext;
};

/**
 * 将模型部署列表整理为模型选择器选项，并补充跟随主模型选项。
 * @param deployments - 后端返回的模型部署列表
 * @param selectedAgentModel - 当前已保存的问股默认模型 ID
 * @returns 按部署顺序去重后的模型选项；未配置模型时仍包含「跟随主模型」
 */
const buildModelOptions = (
  deployments: AgentModelDeployment[],
  selectedAgentModel: string,
): ModelSelectorModel[] => {
  /** 按模型 ID 去重后的可切换模型列表，相同 ID 以首次出现的部署信息为准。 */
  const options: ModelSelectorModel[] = [...new Map(deployments.map((deployment) => {
    const modelId = deployment.source === 'litellm_config'
      ? deployment.deployment_name || deployment.model
      : deployment.model;
    const providerKey = deployment.provider?.trim().toLowerCase() || '';
    const efforts = deployment.efforts?.map((id) => ({
      id,
      label: MODEL_EFFORT_META[id]?.label ?? id,
      description: MODEL_EFFORT_META[id]?.description,
      tone: MODEL_EFFORT_META[id]?.tone,
    }));
    return [modelId, {
      id: modelId,
      name: modelId,
      shortName: modelId,
      provider: providerKey ? MODEL_PROVIDER_LABELS[providerKey] || providerKey.toUpperCase() : DEFAULT_MODEL_PROVIDER,
      badge: deployment.is_primary ? '主' : deployment.is_fallback ? '备' : undefined,
      efforts: efforts && efforts.length >= 2 ? efforts : undefined,
    } satisfies ModelSelectorModel] as const;
  })).values()];
  // 已保存模型不在当前部署列表中时保留展示，便于用户看到历史配置并重新选择。
  if (selectedAgentModel && !options.some((option) => option.id === selectedAgentModel)) {
    options.push({
      id: selectedAgentModel,
      name: selectedAgentModel,
      shortName: selectedAgentModel,
      provider: DEFAULT_MODEL_PROVIDER,
    });
  }
  /** 主模型部署记录，用于在未指定默认模型时说明实际继承的模型。 */
  const inheritedModel = deployments.find((deployment) => deployment.is_primary)?.model;
  options.unshift({
    id: INHERIT_AGENT_MODEL,
    name: !selectedAgentModel && inheritedModel ? `默认 · ${inheritedModel}` : '跟随主模型',
    shortName: '跟随主模型',
    provider: '默认',
  });
  return options;
};

/**
 * AI 对话页面主组件。
 * 提供智能问答交互界面，支持技能策略选择、流式响应、思考过程展示、
 * 历史会话管理、追问上下文、自选股操作等功能。
 */
const ChatPage: React.FC = () => {
  const { t } = useUiLanguage();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [input, setInput] = useState(''); // 用户输入的消息文本
  const [attachments, setAttachments] = useState<File[]>([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [isReadingAttachments, setIsReadingAttachments] = useState(false);
  const [modelDeployments, setModelDeployments] = useState<AgentModelDeployment[]>([]);
  const [agentModel, setAgentModel] = useState('');
  const [isModelSaving, setIsModelSaving] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);
  const [skills, setSkills] = useState<SkillInfo[]>([]); // 可用的分析技能列表
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>([]); // 当前选中的技能 ID 列表
  const [expandedThinking, setExpandedThinking] = useState<Set<string>>(new Set()); // 展开思考过程的消息 ID 集合
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null); // 待确认删除的会话 ID
  const [sidebarOpen, setSidebarOpen] = useState(false); // 移动端侧边栏是否打开
  const [sending, setSending] = useState(false); // 是否正在发送会话到通知渠道
  const [isFollowUpContextLoading, setIsFollowUpContextLoading] = useState(false); // 追问上下文是否正在加载
  const [sendToast, setSendToast] = useState<{ // 发送到通知渠道的反馈提示
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [contextCompressionEnabled, setContextCompressionEnabled] = useState(false); // 上下文压缩是否启用
  const [contextCompressionLoaded, setContextCompressionLoaded] = useState(false); // 上下文压缩配置是否已加载
  const [contextCompressionSaving, setContextCompressionSaving] = useState(false); // 上下文压缩配置是否正在保存
  const [contextCompressionConfigVersion, setContextCompressionConfigVersion] = useState(''); // 上下文压缩配置版本号
  const [contextCompressionMaskToken, setContextCompressionMaskToken] = useState('******'); // 上下文压缩配置掩码 token
  const [contextCompressionError, setContextCompressionError] = useState<string | null>(null); // 上下文压缩配置错误信息
  const [copiedMessages, setCopiedMessages] = useState<Set<string>>(new Set()); // 已复制内容的消息 ID 集合
  const [showJumpToBottom, setShowJumpToBottom] = useState(false); // 是否显示"跳转到底部"按钮
  const [watchlistCodes, setWatchlistCodes] = useState<string[]>([]); // 自选股代码列表
  const [isWatchlistActioning, setIsWatchlistActioning] = useState(false); // 自选股操作是否进行中
  const [watchlistMessage, setWatchlistMessage] = useState<string | null>(null); // 自选股操作反馈消息
  const [activeStockCode, setActiveStockCode] = useState<string | null>(null); // 当前活跃股票代码
  const [activeStockContext, setActiveStockContext] = useState<ActiveStockContext | null>(null); // 当前活跃股票上下文
  const [agentStatus, setAgentStatus] = useState<AgentStatusResponse | null>(null); // Agent 后端状态
  const [agentStatusError, setAgentStatusError] = useState<string | null>(null); // Agent 状态获取错误
  const [agentStatusChecking, setAgentStatusChecking] = useState(true); // Agent 状态是否正在检查中
  const { index: stockIndex } = useStockIndex(
    agentStatus?.backend === 'codex_app_server',
  );
  const watchlistMessageTimerRef = useRef<number | null>(null); // 自选股消息自动消失的定时器
  const copyResetTimerRef = useRef<Partial<Record<string, number>>>({}); // 复制状态重置定时器映射
  const messagesViewportRef = useRef<HTMLDivElement>(null); // 消息列表视口引用
  const messagesEndRef = useRef<HTMLDivElement>(null); // 消息列表底部锚点引用
  const isMountedRef = useRef(true); // 组件是否已挂载（防止卸载后设置状态）
  const sendToastTimerRef = useRef<number | null>(null); // 发送反馈提示自动消失的定时器
  const followUpHydrationTokenRef = useRef(0); // 追问上下文水合令牌（防止竞态）
  const followUpContextRef = useRef<ChatFollowUpContext | null>(null); // 追问上下文引用
  const shouldStickToBottomRef = useRef(true); // 是否应保持滚动到底部
  const pendingScrollBehaviorRef = useRef<ScrollBehavior>('auto'); // 待执行的滚动行为
  const agentStatusRequestIdRef = useRef(0); // Agent 状态请求 ID（防止竞态）
  const lastSentMessageRef = useRef(''); // 最近一次发送的原始文本，暂停后回填输入框供修改重发

  // Cleanup timers on unmount
  // 组件卸载时清理全部页面定时器并使未完成的追问加载失效，避免异步回调继续更新状态或回写上下文。
  useEffect(() => {
    const copyTimers = copyResetTimerRef.current;
    return () => {
      isMountedRef.current = false;
      followUpHydrationTokenRef.current += 1;
      if (sendToastTimerRef.current !== null) {
        window.clearTimeout(sendToastTimerRef.current);
        sendToastTimerRef.current = null;
      }
      if (watchlistMessageTimerRef.current !== null) {
        window.clearTimeout(watchlistMessageTimerRef.current);
        watchlistMessageTimerRef.current = null;
      }
      Object.values(copyTimers).forEach((timerId) => {
        if (timerId !== undefined) {
          window.clearTimeout(timerId);
        }
      });
      copyResetTimerRef.current = {};
    };
  }, []);

  // Set page title
  // 设置页面标题
  useEffect(() => {
    document.title = '问股 - HRS';
  }, []);

  // 标记组件已挂载；挂载阶段立即置为 true，严格模式下重新挂载也不会丢失标记。
  useEffect(() => {
    isMountedRef.current = true;
  }, []);

  /**
   * 加载自选股列表。
   * 从系统配置接口获取当前用户的自选股代码列表。
   */
  const loadWatchlist = useCallback(async () => {
    try {
      const codes = await systemConfigApi.getWatchlist();
      if (isMountedRef.current) {
        setWatchlistCodes(codes);
      }
    } catch {
      // ignore error silently
    }
  }, []);

  // 组件挂载时加载自选股列表；异步加载结果只在存活实例中写入，属于必要的外部数据同步。
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 挂载后启动的自选股请求只在响应后更新状态
    void loadWatchlist();
  }, [loadWatchlist]);

  /** 判断指定股票是否已在自选股列表中 */
  const stockInWatchlist = useCallback(
    (stockCode: string) => includesStockCode(watchlistCodes, stockCode),
    [watchlistCodes],
  );

  /**
   * 切换自选股状态：若已在自选则移除，否则添加。
   * @param stockCode - 股票代码
   */
  const handleToggleWatchlist = useCallback(
    async (stockCode: string) => {
      if (!stockCode || isWatchlistActioning) return;
      setIsWatchlistActioning(true);
      setWatchlistMessage(null);
      try {
        const existingStockCode = findMatchingStockCode(watchlistCodes, stockCode);
        if (existingStockCode) {
          const codes = await systemConfigApi.removeFromWatchlist(existingStockCode);
          if (isMountedRef.current) {
            setWatchlistCodes(codes);
            setWatchlistMessage(`已从自选中移除 ${stockCode}`);
          }
        } else {
          const codes = await systemConfigApi.addToWatchlist(stockCode);
          if (isMountedRef.current) {
            setWatchlistCodes(codes);
            setWatchlistMessage(`已加入自选 ${stockCode}`);
          }
        }
      } catch {
        if (isMountedRef.current) {
          setWatchlistMessage('操作失败，请重试');
        }
      } finally {
        if (isMountedRef.current) {
          setIsWatchlistActioning(false);
          if (watchlistMessageTimerRef.current !== null) {
            window.clearTimeout(watchlistMessageTimerRef.current);
          }
          watchlistMessageTimerRef.current = window.setTimeout(() => {
            if (isMountedRef.current) {
              setWatchlistMessage(null);
            }
          }, 3000);
        }
      }
    },
    [isWatchlistActioning, watchlistCodes],
  );

  // 按字段订阅 agentChatStore，避免路由、完成徽章和内部流请求字段变化触发整页重渲染。
  const messages = useAgentChatStore((state) => state.messages);
  const loading = useAgentChatStore((state) => state.loading);
  const progressSteps = useAgentChatStore((state) => state.progressSteps);
  const sessionId = useAgentChatStore((state) => state.sessionId);
  const sessions = useAgentChatStore((state) => state.sessions);
  const sessionsLoading = useAgentChatStore((state) => state.sessionsLoading);
  const chatError = useAgentChatStore((state) => state.chatError);
  const stopping = useAgentChatStore((state) => state.stopping);
  const terminalStatus = useAgentChatStore((state) => state.terminalStatus);
  const stopError = useAgentChatStore((state) => state.stopError);
  /** 会话列表刷新方法，引用稳定，用于删除会话后的列表同步。 */
  const loadSessions = useAgentChatStore((state) => state.loadSessions);
  /** 初始会话加载方法，仅在路由页面挂载时触发一次。 */
  const loadInitialSession = useAgentChatStore((state) => state.loadInitialSession);
  /** 切换历史会话方法。 */
  const switchSession = useAgentChatStore((state) => state.switchSession);
  /** 停止当前流式请求方法。 */
  const stopStream = useAgentChatStore((state) => state.stopStream);
  /** 发起问股流式请求方法。 */
  const startStream = useAgentChatStore((state) => state.startStream);
  /** 清除导航完成徽章方法。 */
  const clearCompletionBadge = useAgentChatStore((state) => state.clearCompletionBadge);

  // 从历史消息中恢复活跃股票上下文（当无上下文且有消息时触发）
  useEffect(() => {
    if (activeStockContext || messages.length === 0) {
      return;
    }
    const restoredContext = restoreActiveStockContextFromMessages(messages);
    if (!restoredContext) {
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 仅在缺少上下文时按已加载历史消息恢复一次活跃股票
    setActiveStockContext(restoredContext);
    setActiveStockCode(restoredContext.stock_code);
  }, [activeStockContext, messages, sessionId]);

  /** 同步滚动状态：检测当前视口是否接近底部，更新 shouldStickToBottomRef 和"跳转到底部"按钮的显隐 */
  const syncScrollState = useCallback(() => {
    const viewport = messagesViewportRef.current;
    if (!viewport) return;
    const nearBottom = isNearBottom({
      scrollTop: viewport.scrollTop,
      clientHeight: viewport.clientHeight,
      scrollHeight: viewport.scrollHeight,
    });
    shouldStickToBottomRef.current = nearBottom;
    setShowJumpToBottom((prev) => (nearBottom ? false : prev));
  }, []);

  /** 将消息列表滚动到底部，behavior 控制滚动动画 */
  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  }, []);

  /** 请求滚动到底部：设置标记并清除"跳转到底部"按钮，实际滚动由 useEffect 执行 */
  const requestScrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    shouldStickToBottomRef.current = true;
    pendingScrollBehaviorRef.current = behavior;
    setShowJumpToBottom(false);
  }, []);

  /** 消息列表滚动事件处理：同步滚动状态 */
  const handleMessagesScroll = useCallback(() => {
    syncScrollState();
  }, [syncScrollState]);

  // 切换会话时重新检测滚动状态
  useEffect(() => {
    syncScrollState();
  }, [syncScrollState, sessionId]);

  // 暂停后把上一轮问题回填到输入框，便于修改后在同一会话内重新发送
  useEffect(() => {
    if (terminalStatus !== 'cancelled') return;
    const lastSentMessage = lastSentMessageRef.current;
    if (!lastSentMessage) return;
    setInput((current) => current.trim() ? current : lastSentMessage);
    lastSentMessageRef.current = '';
  }, [terminalStatus]);

  // 消息或进度更新时自动滚动到底部（仅当用户已处于底部附近时）
  useEffect(() => {
    const behavior = pendingScrollBehaviorRef.current;
    const shouldAutoScroll = shouldStickToBottomRef.current;
    if (!shouldAutoScroll) {
      // 用户不在底部时，显示"跳转到底部"按钮
      if (messages.length > 0 || progressSteps.length > 0 || loading) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- 仅在 DOM 滚动位置确认已离开底部后同步提示按钮
        setShowJumpToBottom(true);
      }
      return;
    }

    // 使用 requestAnimationFrame 确保在 DOM 更新后执行滚动
    const frame = window.requestAnimationFrame(() => {
      scrollToBottom(behavior);
      // 加载中使用即时滚动，加载完成后切换为平滑滚动
      pendingScrollBehaviorRef.current = loading ? 'auto' : 'smooth';
    });

    return () => window.cancelAnimationFrame(frame);
  }, [messages, progressSteps, loading, sessionId, scrollToBottom]);

  // 加载完成后，后续滚动行为切换为平滑滚动
  useEffect(() => {
    if (!loading) {
      pendingScrollBehaviorRef.current = 'smooth';
    }
  }, [loading]);

  // 组件挂载时清除完成徽章状态
  useEffect(() => {
    clearCompletionBadge();
  }, [clearCompletionBadge]);

  // 组件挂载时加载初始会话（恢复上次会话或创建新会话）
  useEffect(() => {
    loadInitialSession();
  }, [loadInitialSession]);

  // 组件挂载时从后端加载可用的分析技能列表，并设置默认选中技能；卸载或 effect 失效后丢弃过期响应。
  useEffect(() => {
    let active = true;
    agentApi.getSkills()
      .then((res) => {
        if (!active) return;
        setSkills(res.skills);
        const defaultId = res.default_skill_id || res.skills[0]?.id || '';
        setSelectedSkillIds(defaultId ? [defaultId] : []);
      })
      .catch((error) => {
        if (active) console.error('Failed to load chat skills:', error);
      });
    return () => {
      active = false;
    };
  }, []);

  /**
   * 加载 Agent 后端状态。
   * 通过 requestId 防止竞态条件，确保只有最新请求的结果会更新状态。
   */
  const loadAgentStatus = useCallback(async () => {
    if (!isMountedRef.current) return;
    const requestId = agentStatusRequestIdRef.current + 1;
    agentStatusRequestIdRef.current = requestId;
    setAgentStatusChecking(true);
    try {
      const status = await agentApi.getStatus();
      if (!isMountedRef.current || agentStatusRequestIdRef.current !== requestId) return;
      setAgentStatus(status);
      setAgentStatusError(null);
    } catch (error: unknown) {
      if (!isMountedRef.current || agentStatusRequestIdRef.current !== requestId) return;
      setAgentStatus(null);
      setAgentStatusError(getParsedApiError(error).message);
    } finally {
      if (isMountedRef.current && agentStatusRequestIdRef.current === requestId) {
        setAgentStatusChecking(false);
      }
    }
  }, []);

  // 组件挂载时加载 Agent 后端状态；请求通过 requestId 丢弃迟到响应，属于必要的外部状态同步。
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 初始状态检查发生在异步请求之后，同步写入仅标记检查中
    void loadAgentStatus();
  }, [loadAgentStatus]);

  // 模型列表与后端运行方式同步，Codex 的模型由其自身管理。
  useEffect(() => {
    if (agentStatus?.backend !== 'litellm') return;
    let active = true;
    void agentApi.getModels()
      .then((models) => {
        if (active) {
          setModelDeployments(models);
          setModelError(null);
        }
      })
      .catch((error) => {
        if (active) {
          setModelDeployments([]);
          setModelError(getParsedApiError(error).message || '无法读取问股模型');
        }
      });
    return () => { active = false; };
  }, [agentStatus]);

  // 组件挂载时从系统配置加载上下文压缩及问股模型的初始值
  useEffect(() => {
    let active = true;

    void systemConfigApi.getConfig(false)
      .then((config) => {
        if (!active) {
          return;
        }
        const enabledItem = config.items.find((item) => item.key === CONTEXT_COMPRESSION_CONFIG_KEY);
        setContextCompressionEnabled(String(enabledItem?.value ?? '').trim().toLowerCase() === 'true');
        setAgentModel(String(config.items.find((item) => item.key === AGENT_MODEL_CONFIG_KEY)?.value ?? '').trim());
        setContextCompressionConfigVersion(config.configVersion);
        setContextCompressionMaskToken(config.maskToken || '******');
        setContextCompressionLoaded(true);
        setContextCompressionError(null);
      })
      .catch((error) => {
        if (!active) {
          return;
        }
        const parsed = getParsedApiError(error);
        setContextCompressionLoaded(false);
        setContextCompressionError(parsed.message || '无法读取上下文压缩配置');
        console.error('Failed to load context compression setting:', error);
      });

    return () => {
      active = false;
    };
  }, []);

  /**
   * 更新上下文压缩开关状态。
   * 乐观更新 UI，失败时回滚到之前的值，同时更新配置版本号。
   * @param nextEnabled - 目标启用状态
   */
  const updateContextCompressionEnabled = useCallback(
    async (nextEnabled: boolean) => {
      if (!contextCompressionLoaded || contextCompressionSaving || isModelSaving) {
        return;
      }

      const previousEnabled = contextCompressionEnabled;
      setContextCompressionEnabled(nextEnabled);
      setContextCompressionSaving(true);
      setContextCompressionError(null);

      try {
        const result = await systemConfigApi.update({
          configVersion: contextCompressionConfigVersion,
          maskToken: contextCompressionMaskToken,
          reloadNow: true,
          items: [
            {
              key: CONTEXT_COMPRESSION_CONFIG_KEY,
              value: nextEnabled ? 'true' : 'false',
            },
          ],
        });
        if (isMountedRef.current) {
          setContextCompressionConfigVersion(result.configVersion || contextCompressionConfigVersion);
        }
      } catch (error) {
        if (isMountedRef.current) {
          const parsed = getParsedApiError(error);
          setContextCompressionEnabled(previousEnabled);
          setContextCompressionError(parsed.message || '上下文压缩设置保存失败');
        }
      } finally {
        if (isMountedRef.current) {
          setContextCompressionSaving(false);
        }
      }
    },
    [
      contextCompressionConfigVersion,
      contextCompressionEnabled,
      contextCompressionLoaded,
      contextCompressionMaskToken,
      contextCompressionSaving,
      isModelSaving,
    ],
  );

  /** 模型选项仅在部署列表或默认模型变更时重建，避免输入和流式进度更新时反复计算。 */
  const modelOptions = useMemo(
    () => buildModelOptions(modelDeployments, agentModel),
    [agentModel, modelDeployments],
  );

  /** 保存问股默认模型并更新运行时状态；保存成功、失败及回滚结果均只在组件存活时写回。 */
  const updateAgentModel = useCallback(async (modelId: string) => {
    if (!contextCompressionLoaded || contextCompressionSaving || isModelSaving || loading) return;
    const nextModel = modelId === INHERIT_AGENT_MODEL ? '' : modelId;
    if (nextModel === agentModel) return;
    setIsModelSaving(true);
    setModelError(null);
    try {
      const result = await systemConfigApi.update({
        configVersion: contextCompressionConfigVersion,
        maskToken: contextCompressionMaskToken,
        reloadNow: true,
        items: [{ key: AGENT_MODEL_CONFIG_KEY, value: nextModel }],
      });
      if (!result.success) throw new Error('问股默认模型保存失败');
      if (!isMountedRef.current) return;
      setContextCompressionConfigVersion(result.configVersion || contextCompressionConfigVersion);
      setAgentModel(nextModel);
      if (result.reloadTriggered) {
        await loadAgentStatus();
      } else {
        setModelError('模型配置已保存，但运行时重新加载失败，请在设置中重新加载配置。');
      }
    } catch (error) {
      if (isMountedRef.current) {
        setModelError(getParsedApiError(error).message || '问股默认模型保存失败');
      }
    } finally {
      if (isMountedRef.current) {
        setIsModelSaving(false);
      }
    }
  }, [
    agentModel,
    contextCompressionConfigVersion,
    contextCompressionLoaded,
    contextCompressionMaskToken,
    contextCompressionSaving,
    isModelSaving,
    loadAgentStatus,
    loading,
  ]);

  /** 校验附件扩展名、数量和总大小，通过后整体替换当前附件列表并清除旧错误。 */
  const updateAttachments = useCallback((files: File[]) => {
    if (files.some((file) => !CHAT_ATTACHMENT_EXTENSIONS.some((extension) => file.name.toLowerCase().endsWith(extension)))) {
      setAttachmentError('当前问股支持 TXT、Markdown、CSV、TSV、JSON 和 LOG 文本附件。');
      return;
    }
    if (
      files.length > MAX_CHAT_ATTACHMENTS
      || files.reduce((total, file) => total + file.size, 0) > MAX_CHAT_ATTACHMENT_BYTES
    ) {
      setAttachmentError('最多添加 5 个文本附件，合计不超过 64 KB。');
      return;
    }
    setAttachments(files);
    setAttachmentError(null);
  }, []);

  // ===== 派生值与 Agent 可用性判断 =====
  /** 根据当前可用技能过滤快捷问题，仅在技能列表变化时重新计算。 */
  const quickQuestions = useMemo(() => {
    const availableSkillIds = new Set(skills.map((skill) => skill.id));
    return QUICK_QUESTIONS.filter((question) => availableSkillIds.size === 0 || availableSkillIds.has(question.skill));
  }, [skills]);
  const agentConfirmedUnavailable = Boolean(agentStatus && !agentStatus.available); // Agent 已确认不可用
  const agentAvailable = Boolean(agentStatus?.available) && !agentStatusChecking; // Agent 当前可用
  /** Agent 不可用错误对象；仅在状态或语言变化时重建，避免通知组件收到新对象而重复渲染。 */
  const agentUnavailableError = useMemo(() => {
    if (!agentConfirmedUnavailable) return null;
    // 根据错误码选择对应的不可用提示文案
    const agentUnavailableMessage = agentStatus?.errorCode === 'agent_mode_disabled'
      ? t('chat.agentModeDisabled')
      : agentStatus?.errorCode === 'platform_unsupported'
        ? t('chat.agentPlatformUnsupported')
        : agentStatus?.backend === 'codex_app_server'
          ? t('chat.codexUnavailableMessage')
          : t('chat.defaultUnavailableMessage');
    // 构造 Agent 不可用时的结构化错误对象，供 InlineToast 展示
    return createParsedApiError({
      title: t('chat.agentBackendUnavailableTitle'),
      message: agentUnavailableMessage,
      rawMessage: `${agentStatus?.errorCode || 'capability_unsupported'}: ${agentStatus?.message || ''}`,
      category: 'upstream_network',
    });
  }, [agentConfirmedUnavailable, agentStatus, t]);

  /** 根据技能 ID 列表获取对应的技能名称列表 */
  const getSkillNames = useCallback(
    (skillIds: string[]) => skillIds.map((id) => skills.find((s) => s.id === id)?.name || id),
    [skills],
  );

  /** 规范化技能 ID 列表：去空、去重、截断到最大数量 */
  const normalizeSelectedSkillIds = useCallback((skillIds: string[]) => {
    const normalized: string[] = [];
    for (const skillId of skillIds) {
      const cleaned = skillId.trim();
      if (cleaned && !normalized.includes(cleaned)) {
        normalized.push(cleaned);
      }
    }
    return normalized.slice(0, MAX_SELECTED_SKILLS);
  }, []);

  /** 清空追问上下文并让尚未返回的追问加载失效，防止旧报告上下文写入新会话。 */
  const resetFollowUpState = useCallback(() => {
    followUpHydrationTokenRef.current += 1;
    followUpContextRef.current = null;
    setIsFollowUpContextLoading(false);
  }, []);

  /** 开启新对话：清空追问上下文、活跃股票上下文，并重置滚动状态 */
  const handleStartNewChat = useCallback(() => {
    resetFollowUpState();
    setActiveStockContext(null);
    setActiveStockCode(null);
    requestScrollToBottom('auto');
    useAgentChatStore.getState().startNewChat();
    setSidebarOpen(false);
  }, [requestScrollToBottom, resetFollowUpState]);

  /** 切换到指定会话：清空追问上下文和活跃股票上下文，重置滚动状态后切换会话 */
  const handleSwitchSession = useCallback((targetSessionId: string) => {
    if (targetSessionId === sessionId) {
      setSidebarOpen(false);
      return;
    }
    resetFollowUpState();
    setActiveStockContext(null);
    setActiveStockCode(null);
    requestScrollToBottom('auto');
    switchSession(targetSessionId);
    setSidebarOpen(false);
  }, [requestScrollToBottom, resetFollowUpState, sessionId, switchSession]);

  /** 确认删除会话：调用后端删除接口，刷新会话列表，若删除的是当前会话则开启新对话 */
  const confirmDelete = useCallback(() => {
    if (!deleteConfirmId) return;
    const deletingSessionId = deleteConfirmId;
    setDeleteConfirmId(null);
    agentApi.deleteChatSession(deletingSessionId)
      .then(() => {
        if (!isMountedRef.current) return;
        loadSessions();
        if (deletingSessionId === sessionId) {
          handleStartNewChat();
        }
      })
      .catch((error) => {
        console.error('Failed to delete chat session:', error);
      });
  }, [deleteConfirmId, sessionId, loadSessions, handleStartNewChat]);

  // Handle follow-up from report page: ?stock=600519&name=贵州茅台&recordId=xxx
  // 将路由查询参数水合到问股草稿、活跃股票及追问上下文；同路由再次导航时需按最新参数重新同步。
  useEffect(() => {
    const stock = sanitizeFollowUpStockCode(searchParams.get('stock'));
    const name = sanitizeFollowUpStockName(searchParams.get('name'));
    const recordId = parseFollowUpRecordId(searchParams.get('recordId'));

    if (!stock) {
      setSearchParams({}, { replace: true });
      return;
    }

    const hydrationToken = ++followUpHydrationTokenRef.current;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 路由参数驱动的草稿与追问上下文同步，离开页面或新查询以令牌丢弃旧状态
    setInput(buildFollowUpPrompt(stock, name));
    setActiveStockCode(stock);
    setActiveStockContext({
      stock_code: stock,
      stock_name: name,
    });
    followUpContextRef.current = {
      stock_code: stock,
      stock_name: name,
    };
    setIsFollowUpContextLoading(recordId !== undefined);
    if (recordId !== undefined) {
      void resolveChatFollowUpContext({
        stockCode: stock,
        stockName: name,
        recordId,
      }).then((context) => {
        if (!isMountedRef.current || followUpHydrationTokenRef.current !== hydrationToken) {
          return;
        }
        followUpContextRef.current = context;
      }).finally(() => {
        if (isMountedRef.current && followUpHydrationTokenRef.current === hydrationToken) {
          setIsFollowUpContextLoading(false);
        }
      });
    }
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  /**
   * 发送消息的核心处理函数。
   * 根据用户消息解析活跃股票上下文，确定要发送的技能和上下文，
   * 然后通过 startStream 发起流式请求。
   * @param overrideMessage - 覆盖输入框内容的消息文本（快捷问题场景）
   * @param overrideSkillIds - 覆盖当前选中的技能 ID 列表
   * @param overrideStockContext - 覆盖当前活跃的股票上下文
   */
  const handleSend = useCallback(
    async (
      overrideMessage?: string,
      overrideSkillIds?: string[],
      overrideStockContext?: ActiveStockContext,
      selectedAttachments: File[] = attachments,
    ) => {
      const msgText = (overrideMessage ?? input).trim();
      if (!msgText || loading || isModelSaving || isReadingAttachments || !agentAvailable || !agentStatus) return;
      if (overrideMessage !== undefined && overrideMessage !== input) {
        setInput(msgText);
      }
      const usedSkillIds = normalizeSelectedSkillIds(overrideSkillIds ?? selectedSkillIds);
      const usedSkillNames = usedSkillIds.length > 0 ? getSkillNames(usedSkillIds) : ['通用'];
      const codexStockContext = agentStatus?.backend === 'codex_app_server'
        ? overrideStockContext
        : undefined;

      let nextActiveStockContext = codexStockContext ?? activeStockContext;
      let useActiveContextForThisSend = Boolean(codexStockContext);
      const stockResolution = codexStockContext
        ? null
        : resolveActiveStockContextFromMessage(msgText, activeStockContext);
      if (stockResolution) {
        nextActiveStockContext = stockResolution.context;
        useActiveContextForThisSend = stockResolution.useForCurrentSend;
      } else if (
        agentStatus?.backend === 'codex_app_server'
        && !codexStockContext
        && (!nextActiveStockContext || SWITCH_STOCK_MESSAGE_RE.test(msgText))
      ) {
        const nameContext = resolveUniqueStockNameContext(msgText, stockIndex);
        if (nameContext) {
          nextActiveStockContext = nameContext;
          useActiveContextForThisSend = true;
        }
      }
      const contextForSend = useActiveContextForThisSend
        ? nextActiveStockContext
        : followUpContextRef.current ?? nextActiveStockContext ?? undefined;

      let message = msgText;
      if (selectedAttachments.length > 0) {
        setIsReadingAttachments(true);
        setAttachmentError(null);
        try {
          const decoder = new TextDecoder('utf-8', { fatal: true });
          const files = await Promise.all(selectedAttachments.map(async (file) => ({
            name: file.name,
            content: decoder.decode(await file.arrayBuffer()),
          })));
          if (files.some((file) => file.content.includes('\0'))) {
            throw new Error('附件必须是 UTF-8 文本文件。');
          }
          if (!isMountedRef.current || useAgentChatStore.getState().sessionId !== sessionId) return;
          message = `${msgText}\n\n[用户附件（文本）]\n${JSON.stringify(files, null, 2)}`;
        } catch (error) {
          if (isMountedRef.current) {
            setAttachmentError(error instanceof Error ? error.message : '附件读取失败，请重新选择。');
          }
          return;
        } finally {
          if (isMountedRef.current) {
            setIsReadingAttachments(false);
          }
        }
      }
      const payload = {
        message,
        session_id: sessionId,
        ...(usedSkillIds.length > 0 ? { skills: usedSkillIds } : {}),
        context: contextForSend ?? undefined,
      };
      await startStream(payload, {
        skillNames: usedSkillNames,
        skillName: usedSkillNames.join('、'),
        onAccepted: () => {
          if (!isMountedRef.current) return;
          followUpHydrationTokenRef.current += 1;
          followUpContextRef.current = null;
          setIsFollowUpContextLoading(false);
          lastSentMessageRef.current = msgText;
          if (nextActiveStockContext) {
            setActiveStockContext(nextActiveStockContext);
            setActiveStockCode(nextActiveStockContext.stock_code);
          }
          setInput('');
          setAttachments([]);
          setAttachmentError(null);
          requestScrollToBottom('smooth');
        },
      });
    },
    [activeStockContext, agentAvailable, agentStatus, attachments, getSkillNames, input, isModelSaving, isReadingAttachments, loading, normalizeSelectedSkillIds, requestScrollToBottom, selectedSkillIds, sessionId, startStream, stockIndex],
  );

  /** 快捷问题点击处理：设置对应技能并发送预设问题 */
  const handleQuickQuestion = useCallback((q: (typeof QUICK_QUESTIONS)[0]) => {
    setSelectedSkillIds([q.skill]);
    handleSend(q.label, [q.skill], q.stockContext);
  }, [handleSend]);

  /** 显示发送反馈提示（成功/失败），在指定时间后自动消失；组件已卸载时不再创建无人清理的定时器。 */
  const showSendFeedback = useCallback((nextToast: { type: 'success' | 'error'; message: string }, durationMs: number) => {
    if (!isMountedRef.current) return;
    if (sendToastTimerRef.current !== null) {
      window.clearTimeout(sendToastTimerRef.current);
    }
    setSendToast(nextToast);
    sendToastTimerRef.current = window.setTimeout(() => {
      if (isMountedRef.current) setSendToast(null);
      sendToastTimerRef.current = null;
    }, durationMs);
  }, []);

  /** 切换指定消息的思考过程展开/折叠状态；使用 Set 副本触发消息行局部更新。 */
  const toggleThinking = useCallback((msgId: string) => {
    setExpandedThinking((prev) => {
      const next = new Set(prev);
      if (next.has(msgId)) next.delete(msgId);
      else next.add(msgId);
      return next;
    });
  }, []);

  /**
   * 复制消息内容到剪贴板。
   * 复制成功后标记该消息为"已复制"状态，2 秒后自动恢复；卸载后不再更新状态或创建新定时器。
   * @param msgId - 消息 ID
   * @param content - 要复制的文本内容
   */
  const copyMessageToClipboard = useCallback(async (msgId: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      if (!isMountedRef.current) return;
      setCopiedMessages((prev) => new Set(prev).add(msgId));
      const existingTimer = copyResetTimerRef.current[msgId];
      if (existingTimer !== undefined) {
        window.clearTimeout(existingTimer);
      }
      copyResetTimerRef.current[msgId] = window.setTimeout(() => {
        if (isMountedRef.current) {
          setCopiedMessages((prev) => {
            const next = new Set(prev);
            next.delete(msgId);
            return next;
          });
        }
        delete copyResetTimerRef.current[msgId];
      }, 2000);
    } catch (err) {
      console.error('Copy failed:', err);
    }
  }, []);

  /** 将单条消息导出为 Markdown 文件并触发下载 */
  const downloadMessageAsMarkdown = useCallback((msg: Message) => {
    const skillLabel = getMessageSkillLabel(msg);
    const heading = msg.role === 'user' ? '# 用户消息' : `# AI 回复${skillLabel ? ` · ${skillLabel}` : ''}`;
    const content = [heading, '', msg.content].join('\n');
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${msg.role === 'user' ? 'user' : 'assistant'}-message-${msg.id}.md`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }, []);

  /**
   * 将会话导出内容发送到已配置的通知渠道。
   * 发送期间禁用重复点击，成功与失败反馈均带自动消失定时器；组件卸载后丢弃迟到结果。
   */
  const handleSendToNotificationChannel = useCallback(async () => {
    if (sending) return;
    setSending(true);
    setSendToast(null);
    try {
      const content = formatSessionAsMarkdown(messages);
      await agentApi.sendChat(content);
      showSendFeedback({ type: 'success', message: '已发送到通知渠道' }, 3000);
    } catch (err) {
      const parsed = getParsedApiError(err);
      showSendFeedback({
        type: 'error',
        message: parsed.message || '发送失败',
      }, 5000);
    } finally {
      if (isMountedRef.current) {
        setSending(false);
      }
    }
  }, [messages, sending, showSendFeedback]);

  /**
   * 侧边栏内容：历史对话列表。
   * 包含标题栏（带「开启新对话」按钮）和可滚动的会话列表；每条会话显示标题、消息数量与最后活跃时间。
   * 仅会话列表、加载态或当前会话变化时重建 JSX，输入草稿和流式进度更新时复用同一侧边栏。
   */
  const sidebarContent = useMemo(() => (
    <>
      <div className="flex items-center justify-between border-b border-white/5 bg-white/2 p-3.5">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.2em] text-cyan">
          <Clock3 className="size-5" aria-hidden="true" />
          历史对话
        </h2>
        <button
          type="button"
          onClick={handleStartNewChat}
          className="rounded-lg p-1.5 text-muted-text transition-all hover:bg-white/10 hover:text-foreground"
          aria-label="开启新对话"
        >
          <Plus className="size-4" aria-hidden="true" />
        </button>
      </div>
      <ScrollArea testId="chat-session-list-scroll" viewportClassName="p-3">
        {sessionsLoading ? (
          <DashboardStateBlock
            loading
            compact
            title="加载对话中..."
            className="rounded-2xl border border-dashed border-border/50 bg-surface/30"
          />
        ) : sessions.length === 0 ? (
          <DashboardStateBlock
            compact
            title="暂无历史对话"
            description="开始提问后，这里会保留会话记录。"
            className="rounded-2xl border border-dashed border-border/50 bg-surface/30"
          />
        ) : (
          <div className="space-y-2">
            {sessions.map((session) => {
              const isCurrentSession = session.session_id === sessionId;
              return (
                <div key={session.session_id} className="group/session flex w-full items-start gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSwitchSession(session.session_id)}
                    className={cn(
                      'flex flex-1 cursor-pointer items-start gap-3 overflow-hidden rounded-xl border p-2.5 text-left transition-[border-color,background-color,box-shadow,transform] duration-200 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/16',
                      isCurrentSession
                        ? 'border-primary/32 bg-primary/10 shadow-[0_0_15px_hsl(var(--primary)/0.1)]'
                        : 'border-transparent bg-foreground/2 hover:-translate-y-px hover:border-foreground/12 hover:bg-foreground/5 focus-visible:-translate-y-px focus-visible:border-foreground/12 focus-visible:bg-foreground/5',
                    )}
                    aria-label={`切换到对话 ${session.title}`}
                    aria-current={isCurrentSession ? 'page' : undefined}
                  >
                    <div
                      className={cn(
                        'h-10 w-1 shrink-0 rounded-full transition-colors',
                        isCurrentSession ? 'bg-primary' : 'bg-foreground/10',
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <span
                        className={cn(
                          'block text-sm font-semibold tracking-[-0.01em] transition-colors',
                          isCurrentSession
                            ? 'text-foreground/78 dark:text-foreground'
                            : 'text-secondary-text/72 dark:text-secondary-text dark:group-hover/session:text-foreground group-hover/session:text-foreground/80',
                        )}
                      >
                        {session.title}
                      </span>
                      <div className="mt-0.5 flex items-center gap-2 text-[0.6875rem] text-muted-text/78 dark:text-muted-text">
                        <span>{session.message_count} 条对话</span>
                        {session.last_active && (
                          <>
                            <span className="size-1 shrink-0 rounded-full bg-foreground/10" />
                            <span>
                              {new Date(session.last_active).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="flex shrink-0 rounded-[0.55rem] border border-transparent p-1.2 text-muted-text opacity-100 transition-[opacity,background-color,border-color,color] duration-200 hover:border-destructive/18 hover:bg-destructive/8 hover:text-[hsl(349_82%_56%)] focus-visible:border-destructive/18 focus-visible:bg-destructive/8 focus-visible:text-[hsl(349_82%_56%)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/16 md:opacity-0 md:group-hover/session:opacity-100 md:group-focus-within/session:opacity-100"
                    onClick={() => {
                      setDeleteConfirmId(session.session_id);
                    }}
                    aria-label={`删除对话 ${session.title}`}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </ScrollArea>
    </>
  ), [handleStartNewChat, handleSwitchSession, sessionId, sessions, sessionsLoading]);

  /** Codex 后端隐藏模型列表并展示专属占位文案，其余后端复用已记忆化的模型选项。 */
  const chatModelOptions = useMemo(
    () => (agentStatus?.backend === 'codex_app_server' ? EMPTY_MODEL_OPTIONS : modelOptions),
    [agentStatus?.backend, modelOptions],
  );
  const chatModelPlaceholder = agentStatus?.backend === 'codex_app_server'
    ? CODEX_MODEL_PLACEHOLDER
    : DEFAULT_MODEL_PLACEHOLDER;
  /** 压缩配置聚合对象按字段记忆化，避免 Chatbot 内部压缩浮层因新对象引用重复渲染。 */
  const contextCompressionConfig = useMemo(() => ({
    enabled: contextCompressionEnabled,
    isLoaded: contextCompressionLoaded && !isModelSaving,
    isSaving: contextCompressionSaving,
    error: contextCompressionError,
  }), [
    contextCompressionEnabled,
    contextCompressionError,
    contextCompressionLoaded,
    contextCompressionSaving,
    isModelSaving,
  ]);
  /** 适配 Chatbot 发送签名：只透传文本附件，股票上下文由页面在提交时自行解析。 */
  const handleChatSend = useCallback(
    (message: string, skillIds: string[], options: { attachments: File[] }) => (
      handleSend(message, skillIds, undefined, options.attachments)
    ),
    [handleSend],
  );

  return (
    // ===== 页面根容器：左侧边栏 + 右侧主聊天区域 =====
    <div
      data-testid="chat-workspace"
      className="flex h-[calc(100vh-5rem)] w-full min-w-0 gap-4 overflow-hidden sm:h-[calc(100vh-5.5rem)] lg:h-[calc(100vh-2rem)]"
    >
      {/* ===== 桌面端侧边栏：固定显示历史对话列表 ===== */}
      <div className="hidden h-full w-64 flex-shrink-0 flex-col overflow-hidden rounded-[1.25rem] border border-white/8 bg-card/82 shadow-soft-card md:flex">
        {sidebarContent}
      </div>

      {/* ===== 移动端侧边栏遮罩层：点击遮罩关闭，抽屉内为历史对话列表 ===== */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
          onClick={() => setSidebarOpen(false)}
        >
          <div className="absolute inset-0" />
          <div
            className="absolute left-0 top-0 bottom-0 w-72 flex flex-col glass-card overflow-hidden border-r border-white/10 bg-card/90 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </div>
        </div>
      )}

      {/* ===== 删除会话确认弹窗 ===== */}
      <ConfirmDialog
        isOpen={Boolean(deleteConfirmId)}
        title="删除对话"
        message="删除后，该对话将不可恢复，确认删除吗？"
        confirmText="删除"
        cancelText="取消"
        isDanger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteConfirmId(null)}
      />

      {/* ===== 主聊天区域：包含页头、消息列表、输入框 ===== */}
      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        {/* --- 页头区域：标题、后端标识、导出/发送按钮、介绍文案 --- */}
        <header className="mb-4 flex-shrink-0 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="-ml-1 rounded-lg p-1.5 text-secondary-text transition-colors hover:bg-hover hover:text-foreground md:hidden"
                aria-label="历史对话"
              >
                <Menu className="size-5" aria-hidden="true" />
              </button>
              <Zap className="size-6 text-cyan" aria-hidden="true" />
              {agentStatus ? (
                <Badge
                  variant={agentStatus.backend === 'codex_app_server' ? 'warning' : 'history'}
                  size="sm"
                >
                  {t(agentStatus.backend === 'codex_app_server' ? 'chat.codexBackendBadge' : 'chat.defaultBackendBadge')}
                </Badge>
              ) : null}
            </div>
            {messages.length > 0 && (
              <div className="flex flex-shrink-0 flex-wrap items-center justify-end gap-2">
                <Tooltip content="导出会话为 Markdown 文件">
                  <span className="inline-flex">
                    <Button
                      variant="action-primary"
                      size="sm"
                      onClick={() => downloadSession(messages)}
                      aria-label="导出会话为 Markdown 文件"
                    >
                      <Download className="size-4" aria-hidden="true" />
                      导出会话
                    </Button>
                  </span>
                </Tooltip>
                <Tooltip content="发送到已配置的通知机器人/邮箱">
                  <span className="inline-flex">
                    <Button
                      variant="action-primary"
                      size="sm"
                      disabled={sending}
                      onClick={() => void handleSendToNotificationChannel()}
                      aria-label="发送到已配置的通知机器人/邮箱"
                    >
                      {sending ? (
                        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Send className="size-4" aria-hidden="true" />
                      )}
                      发送
                    </Button>
                  </span>
                </Tooltip>
              </div>
            )}
          </div>
          <p className="text-secondary-text text-sm">
            {t(agentStatus?.backend === 'codex_app_server' ? 'chat.introCodex' : 'chat.introDefault')}
          </p>
          {agentStatus?.backend === 'codex_app_server' ? (
            <InlineAlert
              variant="warning"
              title={t('chat.codexLimitedTitle')}
              message={t('chat.codexLimitedMessage')}
              action={(
                <Button
                  variant="action-primary"
                  size="sm"
                  onClick={() => navigate('/settings?category=agent')}
                >
                  {t('chat.codexChangeBackend')}
                </Button>
              )}
              className="rounded-xl px-3 py-2 text-xs shadow-none"
            />
          ) : null}
          {sendToast ? (
            <InlineAlert
              variant={sendToast.type === 'success' ? 'success' : 'danger'}
              title={sendToast.type === 'success' ? '发送成功' : '发送失败'}
              message={sendToast.message}
              className="max-w-md rounded-xl px-3 py-2 text-xs shadow-none"
            />
          ) : null}
        </header>

        {/* --- 消息列表区域：空状态 / 消息气泡 / 加载中状态 --- */}
        <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden border border-white/6 bg-card/78 glass-card">
          {/* 一、消息区域 - Messages */}
          <ScrollArea
            className="relative z-10 flex-1"
            viewportRef={messagesViewportRef}
            onScroll={handleMessagesScroll}
            viewportClassName="space-y-6 p-4 md:p-6"
            testId="chat-message-scroll"
          >
            {messages.length === 0 && !loading ? (
              <div className="flex h-full items-center justify-center">
                <EmptyState type="card"
                  title="开始问股"
                  description={t(
                    agentStatus?.backend === 'codex_app_server'
                      ? 'chat.emptyDescriptionCodex'
                      : 'chat.emptyDescriptionDefault',
                  )}
                  className="max-w-2xl border-dashed bg-card/55"
                  icon={<Zap className="size-8" aria-hidden="true" />}
                  action={(
                    <div className="flex max-w-lg flex-wrap justify-center gap-2">
                      {quickQuestions.map((question) => (
                        <button
                          key={question.label}
                          type="button"
                          onClick={() => handleQuickQuestion(question)}
                          disabled={!agentAvailable}
                          className={QUICK_QUESTION_CLASS}
                        >
                          {question.label}
                        </button>
                      ))}
                    </div>
                  )}
                />
              </div>
            ) : (
              messages.map((msg) => (
                <ChatMessageItem
                  key={msg.id}
                  message={msg}
                  isThinkingExpanded={expandedThinking.has(msg.id)}
                  isCopied={copiedMessages.has(msg.id)}
                  onToggleThinking={toggleThinking}
                  onCopyMessage={copyMessageToClipboard}
                  onDownloadMessage={downloadMessageAsMarkdown}
                />
              ))
            )}

            {/* --- 加载中状态：显示 AI 头像和当前处理阶段（思考/工具调用/生成中） --- */}
            {loading && (
              <div className="flex gap-4">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-elevated text-xs font-bold text-foreground">
                  AI
                </div>
                <div className="min-w-[200px] max-w-[min(100%,48rem)] overflow-hidden rounded-2xl rounded-tl-sm border border-white/6 bg-card/72 px-5 py-4">
                  <div className="flex items-center gap-2.5 text-sm text-secondary-text">
                    <LoaderCircle className="size-4 shrink-0 animate-spin text-cyan" aria-hidden="true" />
                    <span className="text-secondary-text">
                      {getCurrentStage(progressSteps)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </ScrollArea>

          {/* --- "跳转到底部"浮动按钮：用户不在底部时出现，点击平滑滚动到最新消息 --- */}
          {showJumpToBottom && (
            <div className="pointer-events-none absolute bottom-[5.75rem] right-4 z-20 md:bottom-24 md:right-6">
              <button
                type="button"
                className={cn('pointer-events-auto shadow-soft-card', CHAT_ACTION_BUTTON_CLASS)}
                onClick={() => {
                  requestScrollToBottom('smooth');
                  scrollToBottom('smooth');
                }}
                aria-label="查看最新消息"
              >
                <ArrowDown className="size-3.5" aria-hidden="true" />
                有新消息
              </button>
            </div>
          )}

          {/* 二、底部操作区域：统一承载页面业务通知、自选股操作与问股输入框，控制边框、间距和层级。 */}
          <div className="relative z-20 flex flex-col gap-3 border-t border-border/50 p-4 md:p-6">
            {/* 1、业务通知区域：无通知时隐藏容器，避免在输入框上方留下空白间距。 */}
            <div className="space-y-3 empty:hidden">
              {/* 问股失败提示：展示本轮问股请求或分析过程中产生的错误信息。 */}
              {chatError ? <InlineToast content={chatError} variant="danger" /> : null}
              {/* 模型配置异常：提示默认模型读取、保存或运行时重新加载失败。 */}
              {modelError && <InlineAlert message={modelError} variant="warning" title="问股模型" />}
              {/* 分析取消：已确认本轮分析停止，提示用户可修改回填的问题后重新发送。 */}
              {terminalStatus === 'cancelled' ? (
                <div className="rounded-xl border border-slate-500/20 bg-slate-500/5 px-4 py-3 text-sm" role="status">
                  {t('chat.analysisStopped')} 本轮问题已回填到输入框，可修改后继续发送。
                </div>
              ) : null}
              {/* 分析超时：本轮分析因超时终止时，展示对应的状态提示。 */}
              {terminalStatus === 'timeout' ? (
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-sm" role="status">
                  {t('chat.analysisTimedOut')}
                </div>
              ) : null}
              {/* 停止请求失败：取消分析的请求发生错误时提醒用户，后台任务可能仍在运行。 */}
              {stopError ? (
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-sm" role="alert">
                  {t('chat.stopRequestFailed')}
                </div>
              ) : null}
              {/* Agent 已确认不可用：展示具体原因，提供设置入口与重新检查运行状态的操作。 */}
              {agentUnavailableError ? (
                <div className="space-y-2">
                  <InlineToast
                    content={agentUnavailableError}
                    variant="danger"
                    actionLabel={t('chat.openAgentSettings')}
                    onAction={() => navigate('/settings?category=agent')}
                  />
                  <Button variant="secondary" size="sm" onClick={() => void loadAgentStatus()}>
                    {t('chat.recheckAgentStatus')}
                  </Button>
                </div>
              ) : null}
              {/* Agent 状态读取失败：暂时无法确认后端是否可用，提供重新检查入口。 */}
              {agentStatusError ? (
                <InlineAlert
                  className="rounded-xl px-3 py-2 text-xs shadow-none"
                  message={t('chat.statusUnavailableMessage')}
                  variant="warning"
                  title={t('chat.statusUnavailableTitle')}
                  action={(
                    <Button variant="secondary" size="sm" onClick={() => void loadAgentStatus()}>
                      {t('chat.recheckAgentStatus')}
                    </Button>
                  )}
                />
              ) : null}
              {/* Agent 状态检查中：等待后端可用性检测完成，此期间输入区禁止发送。 */}
              {agentStatusChecking ? (
                <InlineAlert
                  className="rounded-xl px-3 py-2 text-xs shadow-none"
                  message={t('chat.statusCheckingMessage')}
                  variant="info"
                  title={t('chat.statusCheckingTitle')}
                />
              ) : null}
              {/* 历史分析上下文加载中：提示追问所需的历史分析正在读取，加载过程允许继续发送追问。 */}
              {isFollowUpContextLoading ? (
                <InlineAlert
                  className="rounded-xl px-3 py-2 text-xs shadow-none"
                  message="正在加载历史分析上下文；现在可直接发送追问。"
                  variant="info"
                  title="追问上下文加载中"
                />
              ) : null}
            </div>

            {/* 2、当前活跃股票：展示股票代码、自选股添加或移除操作及操作反馈。 */}
            {activeStockCode && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-text font-mono">{activeStockCode}</span>
                <Button
                  className="text-[11px]"
                  variant="secondary"
                  size="xsm"
                  isLoading={isWatchlistActioning}
                  onClick={() => void handleToggleWatchlist(activeStockCode)}
                >
                  {stockInWatchlist(activeStockCode) ? '从自选删除' : '加入自选'}
                </Button>
                {watchlistMessage && (
                  <span className="text-[11px] text-secondary-text animate-in fade-in">{watchlistMessage}</span>
                )}
              </div>
            )}

            {/* 3、AI 问答输入交互区域。 */}
            <Chatbot
              value={input}
              skills={skills}
              selectedSkillIds={selectedSkillIds}
              attachments={attachments}
              modelOptions={chatModelOptions}
              selectedModelId={agentStatus?.backend === 'codex_app_server' ? undefined : agentModel || INHERIT_AGENT_MODEL}
              contextCompression={contextCompressionConfig}
              modelPlaceholder={chatModelPlaceholder}
              attachmentHint="支持文本附件（TXT、MD、CSV、TSV、JSON、LOG），最多 5 个，合计 64 KB。文件内容随问题发送。模型选择更新全局问股默认模型。"
              attachmentError={attachmentError}
              isDisabled={!agentAvailable || isModelSaving || isReadingAttachments}
              isSending={loading}
              isModelDisabled={!contextCompressionLoaded || contextCompressionSaving || agentStatus?.backend !== 'litellm' || modelDeployments.length === 0}
              canStop={agentStatus?.backend === 'codex_app_server' || agentStatus?.backend === 'litellm'}
              isStopping={stopping}
              maxSelectedSkills={MAX_SELECTED_SKILLS}
              attachmentAccept={CHAT_ATTACHMENT_ACCEPT}
              onChange={setInput}
              onSkillsChange={setSelectedSkillIds}
              onAttachmentsChange={updateAttachments}
              onModelChange={updateAgentModel}
              onContextCompressionChange={updateContextCompressionEnabled}
              onSend={handleChatSend}
              onStop={stopStream}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChatPage;
