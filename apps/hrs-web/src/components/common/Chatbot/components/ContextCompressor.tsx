/**
 * @file ContextCompressor.tsx
 * @description 问股输入工具栏中的上下文压缩设置按钮及浮层，展示受控配置、保存状态与失败提示。
 *              开关变更由 Chatbot 的调用方持久化并在失败时回滚。
 * @author Lensgcx (GaoCangxiong)
 */
import { memo } from 'react';
import { Popover } from '@heroui/react';
import { FoldVertical } from 'lucide-react';
import { HrsButton } from '../../../basic/HrsButton';
import { HrsSwitch } from '../../../basic/HrsSwitch';
import { InlineAlert } from '../../InlineAlert';
import { cn } from '@utils/cn';

/** 上下文压缩开关配置及其异步保存状态，由 Chatbot 的调用方维护。 */
export interface ContextCompressionConfig {
  /** 当前是否启用上下文压缩，决定开关选中状态及工具栏按钮高亮状态。 */
  enabled: boolean;
  /** 配置是否加载完成，未完成时禁用开关。 */
  isLoaded: boolean;
  /** 是否正在保存配置，保存期间显示保存状态并禁止重复修改。 */
  isSaving: boolean;
  /** 最近一次保存失败的提示文案；为 null 或 undefined 时隐藏错误提示。 */
  error?: string | null;
}

interface ContextCompressorProps {
  /** 当前压缩配置及保存状态，用于展示开关、状态文案和错误提示。 */
  config: ContextCompressionConfig;
  /** 浮层是否打开，由 Chatbot 控制，以便发送消息时统一关闭。 */
  isOpen: boolean;
  /** 浮层显隐变化回调，接收 HeroUI Popover 请求更新的打开状态。 */
  onOpenChange: (isOpen: boolean) => void;
  /** 开关变更回调，接收新的启用状态；配置保存及失败回滚由调用方处理，省略时禁用开关。 */
  onChange?: (enabled: boolean) => void | Promise<void>;
}

/** 压缩设置浮层；配置和回调未变化时跳过高频的父级输入重渲染。 */
export const ContextCompressor = memo(function ContextCompressor({
  config,
  isOpen,
  onOpenChange,
  onChange,
}: ContextCompressorProps) {
  // 配置未就绪、保存进行中或无法提交变更时，禁止操作开关。
  const compressionDisabled = !config.isLoaded || config.isSaving || !onChange;

  return (
    <Popover isOpen={isOpen} onOpenChange={onOpenChange}>
      <HrsButton
        className={cn(
          'h-8 shrink-0 gap-1.5 rounded-md px-2 text-xs',
          config.enabled ? 'text-primary hover:text-primary' : 'text-foreground-soft hover:text-primary',
        )}
        variant="ghost"
        aria-label="上下文压缩设置"
      >
        <FoldVertical className="size-4 shrink-0" aria-hidden="true" />
        <span className="font-medium">压缩</span>
      </HrsButton>
      <Popover.Content
        className="z-[130] w-[280px] max-w-[calc(100vw-24px)] border-0 bg-transparent p-0 shadow-none"
        placement="top start"
        offset={8}
      >
        <Popover.Dialog className="rounded-md border border-border bg-popover p-3 text-foreground shadow-lg">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-foreground-dim">上下文压缩</span>
            <span className={cn('text-xs', !config.isSaving && config.enabled ? 'text-primary font-medium' : 'text-foreground-soft')}>
              {config.isSaving ? '保存中...' : config.enabled ? '已启用' : '未启用'}
            </span>
          </div>
          <HrsSwitch
            value={config.enabled}
            size="sm"
            label="启用上下文压缩"
            description="节省长会话 token"
            isDisabled={compressionDisabled}
            onChange={(enabled) => void onChange?.(enabled)}
          />
          {config.error && (
            <InlineAlert
              className="mt-2 rounded-md px-3 py-2 text-xs shadow-none"
              message={config.error}
              variant="danger"
              title="上下文压缩设置未保存"
            />
          )}
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
});
