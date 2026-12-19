/**
 * @file Chatbot.tsx
 * @description AI 对话输入区，基于 HeroUI Pro PromptInput 组合文本、附件和工具栏。
 *              草稿、模型、策略及配置由调用方控制，发送时统一输出本轮输入；仅负责输入区自身的交互与布局。
 * @author Lensgcx (GaoCangxiong)
 */
import { useCallback, useState } from 'react';
import { PromptInput } from '@heroui-pro/react/prompt-input';
import { ChatAttachment, ChatAttachmentInput } from '@heroui-pro/react/chat-attachment';
import { ArrowUp, Paperclip, X } from 'lucide-react';
import type { SkillInfo } from '@/api/agent/agent';
import type { ModelSelectorModel } from '@heroui-pro/react/model-selector';
import '@heroui-pro/react/css/components/model-selector.css';
import { HrsButton } from '../../basic/HrsButton';
import { useUiLanguage } from '../../../contexts/UiLanguageContext';
import { cn } from '@utils/cn';
import { ContextCompressor, type ContextCompressionConfig } from './components/ContextCompressor';
import { ModelPicker } from './components/ModelPicker';
import { SkillPicker } from './components/SkillPicker';

export interface ChatbotProps {
  /** 追加到组件根节点的额外类名，用于外部布局或间距调整，默认不附加。 */
  className?: string;
  /** 当前输入草稿（受控值），由调用方保存并随 onChange 更新，必填。 */
  value: string;
  /** 后端返回的可用策略技能列表，用于策略浮层中的多选项渲染，必填。 */
  skills: SkillInfo[];
  /** 当前已选中的策略技能 ID 列表；空数组表示「通用分析」，发送时不会携带 skills，必填。 */
  selectedSkillIds: string[];
  /** 当前附件草稿列表；配合 onAttachmentsChange 构成受控文件列表。 */
  attachments?: File[];
  /** 可切换的模型列表；为空或省略时隐藏右侧模型选择器。 */
  modelOptions?: ModelSelectorModel[];
  /** 当前选中的模型 ID，需与 modelOptions 中某项的 id 对应。 */
  selectedModelId?: string;
  /** 当前推理档位 ID；由调用方按模型能力传入，未支持时前端显示禁用态滑块。 */
  modelEffort?: string;
  /** 上下文压缩配置与保存状态；省略时隐藏工具栏中的上下文压缩设置按钮。 */
  contextCompression?: ContextCompressionConfig;
  /** 输入框占位提示文案，默认给出示例问题与发送/换行快捷键说明。 */
  placeholder?: string;
  /** 模型选择器触发器及无障碍标签使用的标题文案，默认「选择模型」。 */
  modelPlaceholder?: string;
  /** 输入框下方的附件说明文案（格式、数量、大小限制等）。 */
  attachmentHint?: string;
  /** 输入框下方的附件错误提示；有值时以警示样式展示。 */
  attachmentError?: string | null;
  /** 是否整体禁用输入区（如 Agent 不可用或模型保存中）；禁用时隐藏发送/暂停交互并阻止附件操作。 */
  isDisabled?: boolean;
  /** 是否正在发送/流式分析中；发送按钮切换为暂停按钮，输入框锁定。 */
  isSending?: boolean;
  /** 是否禁用模型选择器（如配置未加载、保存中或后端不支持切换模型）。 */
  isModelDisabled?: boolean;
  /** 是否允许在发送中执行暂停；与 isSending、onStop 同时满足时显示暂停按钮。 */
  canStop?: boolean;
  /** 是否正在处理暂停请求；暂停按钮显示禁用/加载态，避免重复点击。 */
  isStopping?: boolean;
  /** 策略浮层中最多可同时选择的具体策略数量，默认 3；达到上限后其余选项禁用。 */
  maxSelectedSkills?: number;
  /** 附件选择器接受的 MIME/扩展名过滤（如 `.txt,.md`），透传给文件输入框。 */
  attachmentAccept?: string;
  /** 输入草稿变化回调，参数为新输入值，必填。 */
  onChange: (value: string) => void;
  /** 策略选择变化回调，传入按选择顺序排列的技能 ID 列表；清空时为空数组，必填。 */
  onSkillsChange: (skillIds: string[]) => void;
  /** 附件列表变化回调（添加或移除后回调完整列表）；省略时不显示附件按钮且禁用拖放区。 */
  onAttachmentsChange?: (files: File[]) => void;
  /** 模型切换回调，接收新模型 ID；省略时模型选择器保持禁用。 */
  onModelChange?: (modelId: string) => void | Promise<void>;
  /** 推理档位切换回调，接收新档位 ID；省略或模型未声明档位时滑块保持禁用。 */
  onModelEffortChange?: (effort: string) => void;
  /** 上下文压缩开关变更回调；省略时浮层内开关禁用。 */
  onContextCompressionChange?: (enabled: boolean) => void | Promise<void>;
  /** 发送回调：传入原始输入文本、已选策略 ID 列表及附件/模型/推理档位选项；草稿与附件由调用方在服务端接收后清空，必填。 */
  onSend: (message: string, skillIds: string[], options: { attachments: File[]; modelId?: string; effort?: string }) => void | Promise<void>;
  /** 暂停/停止回调；发送中点击暂停按钮时触发，省略时不显示暂停按钮。 */
  onStop?: () => void | Promise<void>;
}

/**
 * AI 输入组件。
 * 统一管理文本草稿展示、附件导入/移除、工具栏策略和压缩浮层、模型选择与发送/暂停按钮。
 */
export const Chatbot = ({
  className,
  value,
  skills,
  selectedSkillIds,
  attachments = [],
  modelOptions,
  selectedModelId,
  modelEffort,
  contextCompression,
  placeholder = '例如：分析 600519 / 茅台现在适合买入吗？ (Enter 发送, Shift+Enter 换行)',
  modelPlaceholder = '选择模型',
  attachmentHint,
  attachmentError,
  isDisabled = false,
  isSending = false,
  isModelDisabled = false,
  canStop = false,
  isStopping = false,
  maxSelectedSkills = 3,
  attachmentAccept,
  onChange,
  onSkillsChange,
  onAttachmentsChange,
  onModelChange,
  onModelEffortChange,
  onContextCompressionChange,
  onSend,
  onStop,
}: ChatbotProps) => {
  const { t } = useUiLanguage();
  // 工具栏浮层由输入区统一控制，发送消息时可以同时关闭策略和压缩设置。
  const [isSkillPickerOpen, setIsSkillPickerOpen] = useState(false);
  const [isCompressionPopoverOpen, setIsCompressionPopoverOpen] = useState(false);
  const inputLocked = isSending || isDisabled;
  const sendDisabled = !value.trim() || inputLocked;
  const modelDisabled = inputLocked || isModelDisabled || !onModelChange;

  /** 追加新选择的附件并去重，输入区锁定时不修改调用方状态。 */
  const addAttachments = useCallback((files: File[]) => {
    if (inputLocked || !onAttachmentsChange) return;
    const nextFiles = [...attachments];
    for (const file of files) {
      const isDuplicate = nextFiles.some(
        (existing) => existing.name === file.name && existing.size === file.size && existing.lastModified === file.lastModified,
      );
      if (!isDuplicate) nextFiles.push(file);
    }
    onAttachmentsChange(nextFiles);
  }, [attachments, inputLocked, onAttachmentsChange]);

  /** 移除指定位置的附件，通过完整列表回传调用方以保持受控更新。 */
  const removeAttachment = useCallback((index: number) => {
    if (inputLocked) return;
    onAttachmentsChange?.(attachments.filter((_, fileIndex) => fileIndex !== index));
  }, [attachments, inputLocked, onAttachmentsChange]);

  /** 发送本轮输入：先关闭工具栏浮层，再把完整选项交给调用方提交。 */
  const sendMessage = useCallback(() => {
    if (sendDisabled) return;
    setIsSkillPickerOpen(false);
    setIsCompressionPopoverOpen(false);
    void onSend(value, selectedSkillIds, { attachments, modelId: selectedModelId, effort: modelEffort });
  }, [attachments, modelEffort, onSend, selectedModelId, selectedSkillIds, sendDisabled, value]);

  return (
    // 隐藏文件选择器原生控件，避免占据布局空间；外部布局样式由调用方通过 className 注入。
    <div className={cn('hrs-chatbot [&>input[type=file]]:hidden', className)}>
      <ChatAttachmentInput
        disabled={inputLocked || !onAttachmentsChange}
        multiple
        accept={attachmentAccept}
        onFilesSelected={addAttachments}
      >
        <ChatAttachmentInput.Dropzone className="rounded-md data-[dragging=true]:ring-2 data-[dragging=true]:ring-primary/50">
          <PromptInput
            className="relative w-full"
            value={value}
            layout="stacked"
            status={isSending ? 'streaming' : 'ready'}
            isDisabled={isDisabled}
            maxHeight={200}
            onValueChange={onChange}
            onSubmit={sendMessage}
          >
            <PromptInput.Shell
              className="form-field-surface flex w-full flex-col overflow-hidden rounded-md border-border transition-[border-color,background-color,box-shadow]"
              data-disabled={inputLocked || undefined}
            >
              <PromptInput.Content className="min-w-0 px-3 pt-3">
                {attachments.length > 0 && (
                  <PromptInput.Attachments className="mb-2 flex flex-wrap gap-2">
                    {attachments.map((file, index) => (
                      <ChatAttachment
                        key={`${file.name}-${file.size}-${file.lastModified}`}
                        className="flex max-w-full items-center gap-2 rounded-md border border-border/70 bg-surface/50 px-2 py-2"
                        name={file.name}
                        mimeType={file.type}
                        size={file.size}
                      >
                        <ChatAttachment.Icon className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary [&>svg]:size-4" />
                        <ChatAttachment.Info className="flex min-w-0 max-w-48 flex-col">
                          <ChatAttachment.Name className="truncate text-xs font-medium text-foreground" />
                          <ChatAttachment.Size className="text-xs text-muted-text" />
                        </ChatAttachment.Info>
                        <HrsButton
                          className="size-6 shrink-0 p-0"
                          variant="ghost"
                          isDisabled={inputLocked}
                          aria-label={`移除附件 ${file.name}`}
                          onClick={() => removeAttachment(index)}
                        >
                          <X className="size-3.5" aria-hidden="true" />
                        </HrsButton>
                      </ChatAttachment>
                    ))}
                  </PromptInput.Attachments>
                )}
                <PromptInput.TextArea
                  className="min-h-16 w-full resize-none rounded-none border-0 bg-transparent p-0 !text-sm text-foreground-dim shadow-none outline-none placeholder:text-foreground-soft focus:bg-transparent focus:shadow-none focus:ring-0 disabled:opacity-60"
                  placeholder={placeholder}
                  aria-label="问股输入"
                  onKeyDownCapture={(event) => {
                    // 中文输入法选词阶段的回车属于组合输入，不能提前触发发送。
                    if (event.key === 'Enter' && event.nativeEvent.isComposing) event.stopPropagation();
                  }}
                />
              </PromptInput.Content>
              <PromptInput.Toolbar className="flex flex-wrap items-center justify-between gap-2 px-3 pb-3 pt-2">
                <PromptInput.ToolbarStart className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                  {/* 添加附件：支持附件变更时显示按钮，复用附件选择器的触发事件及禁用状态。 */}
                  {onAttachmentsChange && (
                    <ChatAttachmentInput.Trigger
                      aria-label="添加附件"
                      render={({ onPress, isDisabled: attachmentDisabled }) => (
                        <HrsButton
                          className="size-8 shrink-0 p-0 text-muted-text hover:text-primary"
                          variant="ghost"
                          isDisabled={attachmentDisabled}
                          aria-label="添加附件"
                          onClick={onPress}
                        >
                          <Paperclip className="size-4" aria-hidden="true" />
                        </HrsButton>
                      )}
                    />
                  )}
                  {/* 策略SKILL多选：展示可用技能及已选数量，限制同时选择的策略数量 */}
                  <SkillPicker
                    skills={skills}
                    selectedSkillIds={selectedSkillIds}
                    isOpen={isSkillPickerOpen}
                    maxSelectedSkills={maxSelectedSkills}
                    onOpenChange={setIsSkillPickerOpen}
                    onSkillsChange={onSkillsChange}
                  />
                  {/* 上下文压缩设置：提供配置时显示按钮，开关变更及异步保存由调用方处理。 */}
                  {contextCompression && (
                    <ContextCompressor
                      config={contextCompression}
                      isOpen={isCompressionPopoverOpen}
                      onOpenChange={setIsCompressionPopoverOpen}
                      onChange={onContextCompressionChange}
                    />
                  )}
                </PromptInput.ToolbarStart>
                <PromptInput.ToolbarEnd className="flex min-w-0 shrink items-center justify-end gap-2">
                  {/* 模型选择器独立记忆化，输入草稿更新时不会反复构造 HeroUI 模型列表与弹层。 */}
                  <ModelPicker
                    models={modelOptions}
                    selectedModelId={selectedModelId}
                    effort={modelEffort}
                    placeholder={modelPlaceholder}
                    isDisabled={modelDisabled}
                    onChange={onModelChange}
                    onEffortChange={onModelEffortChange}
                  />
                  {isSending && canStop && onStop ? (
                    <HrsButton
                      className="size-8 shrink-0 rounded-full p-0"
                      variant="primary"
                      size="md"
                      isDisabled={isStopping}
                      isLoading={isStopping}
                      loadingText=""
                      aria-label={isStopping ? t('chat.stoppingAnalysis') : t('chat.stopAnalysis')}
                      title={isStopping ? t('chat.stoppingAnalysis') : t('chat.stopAnalysis')}
                      onClick={() => void onStop()}
                    >
                      <span className="size-2.5 rounded-[2px] bg-primary-foreground" aria-hidden="true" />
                    </HrsButton>
                  ) : (
                    <HrsButton
                      className="size-8 shrink-0 rounded-full p-0"
                      variant="primary"
                      size="md"
                      isDisabled={sendDisabled}
                      isLoading={isSending}
                      loadingText=""
                      aria-label={isSending ? t('common.processing') : '发送'}
                      title={isSending ? t('common.processing') : '发送'}
                      onClick={sendMessage}
                    >
                      <ArrowUp className="size-4" aria-hidden="true" />
                    </HrsButton>
                  )}
                </PromptInput.ToolbarEnd>
              </PromptInput.Toolbar>
            </PromptInput.Shell>
          </PromptInput>
        </ChatAttachmentInput.Dropzone>
      </ChatAttachmentInput>
      {attachmentHint && <p className="mt-1.5 text-xs text-muted-text">{attachmentHint}</p>}
      {attachmentError && <p className="mt-1.5 text-xs text-danger" role="alert">{attachmentError}</p>}
    </div>
  );
};
