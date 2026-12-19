/**
 * @file ChatMessageItem.tsx
 * @description 问股消息列表中的单条消息展示组件，负责用户/AI 消息、技能标识、思考过程和 Markdown 回答的渲染；
 *              同时集中提供阶段进度与消息技能标签的纯展示转换函数，供 ChatPage 复用。
 *              消息行独立记忆化，避免输入草稿或流式进度更新时重新解析历史回答。
 * @author Lensgcx (GaoCangxiong)
 */
import { memo, useMemo } from 'react';
import { ChevronRight, Zap } from 'lucide-react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Badge } from '@components';
import { getReportText } from '@utils/reportLanguage';
import { cn } from '@utils/cn';
import { useUiLanguage } from '../../../../contexts/UiLanguageContext';
import type { Message, ProgressStep } from '../../../../stores/agentChatStore';
import {
  getMessageSkillLabel,
  getProgressStepPresentation,
  type ProgressVisualState,
} from '../utils/chatMessagePresentation';

/** Markdown 渲染插件数组提升为模块常量，避免每次渲染创建新引用导致解析器重算。 */
const REMARK_PLUGINS = [remarkGfm];
/** 单条消息操作文案，固定为中文，避免每次渲染重复获取。 */
const REPORT_TEXT_ZH = getReportText('zh');

/** 单条消息基础操作按钮样式，对应原全局 .chat-copy-btn，统一使用 Tailwind。 */
const CHAT_ACTION_BUTTON_CLASS = 'inline-flex h-[1.625rem] cursor-pointer items-center gap-1 rounded-md border border-primary/20 bg-primary/10 px-[0.6rem] py-[0.6rem] text-[0.8rem] text-primary transition-[transform,background-color] duration-150 hover:bg-primary/18 active:translate-y-0 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/16';
/** 桌面端悬停或聚焦消息时才显示操作按钮，触屏设备默认保持可见。 */
const CHAT_MESSAGE_ACTIONS_CLASS = 'absolute top-0 right-0 z-10 flex gap-2 transition-[opacity] duration-150 [@media(hover:hover)_and_(pointer:fine)]:[pointer-events:none] [@media(hover:hover)_and_(pointer:fine)]:[opacity:0] [@media(hover:hover)_and_(pointer:fine)]:group-hover/message:[pointer-events:auto] [@media(hover:hover)_and_(pointer:fine)]:group-hover/message:[opacity:1] [@media(hover:hover)_and_(pointer:fine)]:group-focus-within/message:[pointer-events:auto] [@media(hover:hover)_and_(pointer:fine)]:group-focus-within/message:[opacity:1]';

/** 各进度状态对应的 Tailwind 配色，替代 global.scss 中 .chat-progress-item-* 与 .chat-progress-dot-*。 */
const PROGRESS_VISUAL_STYLES: Record<ProgressVisualState, { item: string; dot: string }> = {
  muted: {
    item: 'text-muted-text',
    dot: 'bg-muted-text/55 shadow-[0_0_0_3px_hsl(var(--muted-text)/0.08)]',
  },
  thinking: {
    item: 'border-primary/12 bg-primary/5 text-secondary-text',
    dot: 'bg-primary/86 shadow-[0_0_0_3px_hsl(var(--primary)/0.12)]',
  },
  success: {
    item: 'border-success/18 bg-success/8 text-success',
    dot: 'bg-success shadow-[0_0_0_3px_hsl(var(--success)/0.12)]',
  },
  danger: {
    item: 'border-destructive/18 bg-destructive/8 text-destructive',
    dot: 'bg-destructive shadow-[0_0_0_3px_hsl(var(--destructive)/0.12)]',
  },
};
/** 进度条目基础布局与圆点基础样式，确保状态切换仅替换颜色类，不依赖全局类名。 */
const PROGRESS_ITEM_BASE_CLASS = 'flex items-center gap-[0.55rem] rounded-xl border border-transparent px-[0.6rem] py-[0.42rem] text-xs leading-[1.45] transition-[border-color,background-color,color]';
const PROGRESS_DOT_BASE_CLASS = 'size-2 shrink-0 rounded-full';

/**
 * 渲染思考过程详情列表。
 * @param steps - 进度步骤数组
 * @returns 带状态色点和阶段文本的垂直步骤列表
 */
const renderThinkingDetails = (steps: ProgressStep[]) => (
  <div className="mb-3 space-y-1.5 border-l border-border/40 pl-5 animate-fade-in">
    {steps.map((step, index) => {
      const { text, visual } = getProgressStepPresentation(step);
      const visualStyles = PROGRESS_VISUAL_STYLES[visual];
      return (
        <div
          key={index}
          className={cn(PROGRESS_ITEM_BASE_CLASS, visualStyles.item)}
          data-chat-progress-item
          data-progress-state={visual}
        >
          <span className={cn(PROGRESS_DOT_BASE_CLASS, visualStyles.dot)} />
          <span className="leading-relaxed">{text}</span>
        </div>
      );
    })}
  </div>
);

/** 单条问股消息属性，所有展示状态与回调均由 ChatPage 受控传入。 */
interface ChatMessageItemProps {
  /** 要渲染的用户或 AI 消息，同一消息对象未变化时跳过 Markdown 重新解析。 */
  message: Message;
  /** 当前消息的思考过程是否展开。 */
  isThinkingExpanded: boolean;
  /** 当前消息内容是否刚被复制，用于切换复制按钮文案。 */
  isCopied: boolean;
  /** 切换指定消息思考过程展开状态。 */
  onToggleThinking: (messageId: string) => void;
  /** 复制指定消息正文到剪贴板。 */
  onCopyMessage: (messageId: string, content: string) => void | Promise<void>;
  /** 将指定消息导出为 Markdown 文件。 */
  onDownloadMessage: (message: Message) => void;
}

/**
 * 单条问股消息行。
 * 使用 React.memo 隔离输入草稿和流式进度引起的父级重渲染，AI 回答仅在自身消息、展开或复制状态变化时重新解析。
 */
export const ChatMessageItem = memo(function ChatMessageItem({
  message,
  isThinkingExpanded,
  isCopied,
  onToggleThinking,
  onCopyMessage,
  onDownloadMessage,
}: ChatMessageItemProps) {
  const { t } = useUiLanguage();
  const isUserMessage = message.role === 'user';
  const skillLabel = getMessageSkillLabel(message);
  /** 思考步骤头部展示的工具调用次数与总耗时；无步骤时返回空字符串。 */
  const thinkingSummary = useMemo(() => {
    if (!message.thinkingSteps?.length) return '';
    const toolSteps = message.thinkingSteps.filter((step) => step.type === 'tool_done');
    const totalDuration = toolSteps.reduce((sum, step) => sum + (step.duration || 0), 0);
    return `${toolSteps.length} 个工具调用 · ${totalDuration.toFixed(1)}s`;
  }, [message.thinkingSteps]);

  return (
    <div className={cn('flex gap-4', isUserMessage && 'flex-row-reverse')}>
      {/*
        * 用户头像使用主题色半透明底与深色字，AI 头像使用主色浅底；两套明暗样式均由 Tailwind 管理，
        * 不再依赖 global.scss 中的 .chat-avatar-* 类。
        */}
      <div
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold shadow-sm transition-all',
          isUserMessage
            ? 'border-primary/30 bg-primary/50 text-[#041118] dark:border-primary/15 dark:bg-primary/80 dark:text-foreground/90'
            : 'border-primary/20 bg-primary/10 text-foreground/80 dark:border-white/10 dark:bg-primary/80 dark:text-foreground/90',
        )}
      >
        {isUserMessage ? 'U' : 'AI'}
      </div>
      {/*
        * 消息气泡由 Tailwind 复刻明暗主题配色与单侧小圆角；.chat-prose 仅保留给第三方 Markdown
        * 生成的多级排版语义，这类深层元素样式无法在 JSX 上逐一用工具类覆盖。
        */}
      <div
        className={cn(
          'group/message min-w-0 w-fit max-w-[min(100%,48rem)] overflow-hidden border px-5 py-3.5 transition-colors',
          isUserMessage
            ? 'rounded-2xl rounded-tr-[0.125rem] border-primary/20 bg-primary/10 text-foreground/88 dark:text-foreground'
            : 'rounded-2xl rounded-tl-[0.125rem] border-foreground/20 bg-card/85 text-secondary-text/94 dark:border-white/12 dark:bg-card/72 dark:text-secondary-text',
        )}
      >
        {!isUserMessage && (skillLabel || message.backend) && (
          <div className="mb-2 flex flex-wrap gap-2">
            {skillLabel ? (
              <Badge variant="info" className="text-[11px] leading-none shadow-none" aria-label={`技能 ${skillLabel}`}>
                <Zap className="size-3" aria-hidden="true" />
                {skillLabel}
              </Badge>
            ) : null}
            {message.backend ? (
              <Badge variant={message.backend === 'codex_app_server' ? 'warning' : 'history'} size="sm">
                {t(message.backend === 'codex_app_server' ? 'chat.codexBackendBadge' : 'chat.defaultBackendBadge')}
              </Badge>
            ) : null}
          </div>
        )}
        {!isUserMessage && thinkingSummary ? (
          <button
            type="button"
            onClick={() => onToggleThinking(message.id)}
            className="mb-2 flex w-full items-center gap-2 text-left text-xs text-muted-text transition-colors hover:text-secondary-text"
          >
            <ChevronRight
              className={cn('size-3 shrink-0 transition-transform', isThinkingExpanded && 'rotate-90')}
              aria-hidden="true"
            />
            <span className="flex items-center gap-1.5">
              <span className="opacity-60">思考过程</span>
              <span className="text-muted-text/50">·</span>
              <span className="opacity-50">{thinkingSummary}</span>
            </span>
          </button>
        ) : null}
        {!isUserMessage && isThinkingExpanded && message.thinkingSteps
          ? renderThinkingDetails(message.thinkingSteps)
          : null}
        {!isUserMessage ? (
          <div className="relative">
            <div className={CHAT_MESSAGE_ACTIONS_CLASS} data-chat-message-actions>
              <button
                type="button"
                onClick={() => void onCopyMessage(message.id, message.content)}
                className={CHAT_ACTION_BUTTON_CLASS}
                aria-label={isCopied ? REPORT_TEXT_ZH.copied : REPORT_TEXT_ZH.copy}
              >
                {isCopied ? REPORT_TEXT_ZH.copied : REPORT_TEXT_ZH.copy}
              </button>
              <button
                type="button"
                onClick={() => onDownloadMessage(message)}
                className={CHAT_ACTION_BUTTON_CLASS}
                aria-label="导出此条消息为 Markdown"
              >
                导出
              </button>
            </div>
            <div className="chat-prose pr-20 sm:pr-24">
              <Markdown remarkPlugins={REMARK_PLUGINS}>
                {message.content}
              </Markdown>
            </div>
          </div>
        ) : (
          message.content
            .split('\n')
            .map((line, index) => (
              <p key={index} className="mb-1 leading-relaxed last:mb-0">
                {line || '\u00A0'}
              </p>
            ))
        )}
      </div>
    </div>
  );
});
