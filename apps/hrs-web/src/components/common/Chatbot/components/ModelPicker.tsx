/**
 * @file ModelPicker.tsx
 * @description 问股输入区的模型选择器：展示厂商分组、主备标识和推理档位，并隔离模型选择器的高频重渲染。
 * @author Lensgcx (GaoCangxiong)
 */
import { memo, useCallback, useMemo } from 'react';
import { ModelSelector, type ModelSelectorEffortLevel, type ModelSelectorModel } from '@heroui-pro/react/model-selector';
import { cn } from '@utils/cn';
import styles from '../Chatbot.module.scss';
import { ModelProviderIcon } from './ModelProviderIcon';

const DISABLED_EFFORT_VALUE = 'unsupported-high';

/** 模型未声明推理档位时，用于展示禁用态的占位档位。 */
const DISABLED_EFFORT_LEVELS: ModelSelectorEffortLevel[] = [
  { id: 'unsupported-low', label: '不支持', description: '当前模型未声明可用的推理档位。' },
  { id: DISABLED_EFFORT_VALUE, label: '不支持', description: '当前模型未声明可用的推理档位。', tone: 'max' },
];

interface ModelPickerProps {
  /** 可切换的模型列表；为空或省略时隐藏模型选择器。 */
  models?: ModelSelectorModel[];
  /** 当前选中的模型 ID，需与 models 中某项的 id 对应。 */
  selectedModelId?: string;
  /** 当前推理档位 ID；由调用方按模型能力传入，未支持时显示禁用态滑块。 */
  effort?: string;
  /** 模型选择器触发器及无障碍标签使用的标题文案。 */
  placeholder: string;
  /** 是否禁用模型选择器，例如输入区锁定、配置保存中或后端不支持切换模型。 */
  isDisabled?: boolean;
  /** 模型切换回调，接收新模型 ID；省略时模型选择器保持禁用。 */
  onChange?: (modelId: string) => void | Promise<void>;
  /** 推理档位切换回调，接收新档位 ID；省略或模型未声明档位时滑块保持禁用。 */
  onEffortChange?: (effort: string) => void;
}

/**
 * 模型选择器子组件。
 * 对模型能力集合、占位档位和厂商分组做记忆化，输入文本或流式进度变化时避免重建 HeroUI 模型弹层。
 */
export const ModelPicker = memo(function ModelPicker({
  models,
  selectedModelId,
  effort,
  placeholder,
  isDisabled = false,
  onChange,
  onEffortChange,
}: ModelPickerProps) {
  /** 支持至少两档推理能力的模型 ID，用于决定是否启用档位滑块。 */
  const effortSupportedModelIds = useMemo(
    () => new Set(
      (models ?? [])
        .filter((model) => (model.efforts?.length ?? 0) >= 2)
        .map((model) => model.id),
    ),
    [models],
  );

  /** 补齐缺失图标的模型，且不支持多档推理的模型使用禁用的占位档位。 */
  const pickerModels = useMemo(() => models?.map((model) => {
    const withEfforts = (model.efforts?.length ?? 0) >= 2
      ? model
      : { ...model, efforts: DISABLED_EFFORT_LEVELS };
    return withEfforts.icon
      ? withEfforts
      : { ...withEfforts, icon: <ModelProviderIcon provider={withEfforts.provider} /> };
  }), [models]);

  /** 按厂商分组后的模型列表，供应商缺失时使用空标题作为未分组模型。 */
  const groupedModels = useMemo(() => {
    const groups = new Map<string, ModelSelectorModel[]>();
    for (const model of pickerModels ?? []) {
      const title = model.provider ?? '';
      const existing = groups.get(title);
      if (existing) existing.push(model);
      else groups.set(title, [model]);
    }
    return [...groups].map(([title, groupModels]) => ({ title, models: groupModels }));
  }, [pickerModels]);

  /** 本地化的模型选择器文案；仅在触发器占位文案变化时更新。 */
  const labels = useMemo(() => ({
    title: '模型',
    trigger: placeholder,
    effort: '推理档位',
    faster: '更快',
    smarter: '更强',
    searchPlaceholder: '搜索模型',
    emptyTitle: (query: string) => `没有匹配 “${query}” 的模型`,
    emptyHint: '尝试输入其他模型或厂商名称。',
  }), [placeholder]);

  /** 推理档位不可用或正在保存时禁用滑块，仍保留模型列表的选择能力。 */
  const isEffortDisabledState = isDisabled
    || !selectedModelId
    || !effortSupportedModelIds.has(selectedModelId)
    || !onEffortChange;

  /** 当前模型不支持推理档位时，用占位档位保持滑块处于禁用态。 */
  const pickerEffort = effort
    ?? (selectedModelId && !effortSupportedModelIds.has(selectedModelId) ? DISABLED_EFFORT_VALUE : undefined);

  /** 将异步模型保存错误交由调用方处理，避免在触发器中遗留未处理的 Promise。 */
  const handleModelChangeFn = useCallback((modelId: string) => {
    void onChange?.(modelId);
  }, [onChange]);

  if (!models || models.length === 0) return null;

  return (
    <ModelSelector
      className={cn('hrs-chatbot-modelPicker min-w-0', styles.modelPicker)}
      value={selectedModelId ?? ''}
      effort={pickerEffort}
      models={pickerModels ?? []}
      labels={labels}
      isDisabled={isDisabled || !onChange}
      aria-label="问股模型"
      onChange={handleModelChangeFn}
      onEffortChange={onEffortChange}
    >
      <ModelSelector.Trigger
        className="h-8 max-w-56 shrink-0 gap-1.5 rounded-md px-2 !text-xs !font-medium"
        size="sm"
        variant="ghost"
      />
      <ModelSelector.Popover
        className={cn('border border-border bg-popover p-1 text-foregroun-dim shadow-lg', styles.modelPopover)}
        placement="top end"
      >
        <ModelSelector.List>
          {groupedModels.map((group) => (
            <ModelSelector.Group key={group.title || '__ungrouped'} title={group.title || undefined}>
              {group.models.map((model) => (
                <ModelSelector.Item
                  key={model.id}
                  className={styles.modelItem}
                  model={model}
                />
              ))}
            </ModelSelector.Group>
          ))}
        </ModelSelector.List>
        <ModelSelector.Effort isDisabled={isEffortDisabledState} />
      </ModelSelector.Popover>
    </ModelSelector>
  );
});
