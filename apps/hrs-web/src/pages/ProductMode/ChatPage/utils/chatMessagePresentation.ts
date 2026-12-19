/**
 * @file chatMessagePresentation.ts
 * @description 问股消息与流式进度的纯展示转换工具：消息技能标签、进度阶段文案及视觉状态映射。
 *              集中复用，不依赖 React 状态或全局样式。
 * @author Lensgcx (GaoCangxiong)
 */
import type { Message, ProgressStep } from '../../../../stores/agentChatStore';

/** 进度步骤语义状态，作为 data 属性标识供测试与无障碍识别。 */
export type ProgressVisualState = 'muted' | 'thinking' | 'success' | 'danger';

/**
 * 从消息对象中提取技能名称列表，兼容多种字段格式。
 * @param msg - 消息对象
 * @returns 技能名称数组
 */
const getMessageSkillNames = (msg: Message): string[] => {
  if (msg.skillNames?.length) return msg.skillNames;
  if (msg.skillName) return [msg.skillName];
  if (msg.skills?.length) return msg.skills;
  if (msg.skill) return [msg.skill];
  return [];
};

/** 将消息中的技能名称列表拼接为展示用标签字符串 */
export const getMessageSkillLabel = (msg: Message): string => getMessageSkillNames(msg).join('、');

/**
 * 判断流水线阶段是否成功完成。
 * @param status - 阶段状态字符串
 * @returns 是否成功
 */
const isStageDoneSuccessful = (status?: string): boolean => {
  if (!status) return true;
  const normalized = status.trim().toLowerCase();
  return ['completed', 'success', 'succeeded', 'done'].includes(normalized);
};

/**
 * 获取阶段完成时的展示标签文本。
 * @param step - 进度步骤对象
 * @returns 展示用标签
 */
const getStageDoneLabel = (step: ProgressStep): string => {
  const stage = step.stage || 'stage';
  if (step.message) return step.message;
  if (isStageDoneSuccessful(step.status)) return `${stage} completed`;
  return `${stage} ${step.status || 'finished'}`;
};

/**
 * 获取因预算不足跳过流水线时的展示标签。
 * @param step - 进度步骤对象
 * @returns 展示用标签
 */
const getPipelineBudgetSkippedLabel = (step: ProgressStep): string => {
  if (step.message) return step.message;
  return `${step.stage || 'pipeline'} skipped: insufficient budget`;
};

/**
 * 映射进度步骤的文本和视觉状态，避免详情列表与当前阶段文案出现不一致。
 * @param step - 单条流式进度步骤
 * @returns 展示文案及对应视觉状态
 */
export const getProgressStepPresentation = (step: ProgressStep): { text: string; visual: ProgressVisualState } => {
  if (step.type === 'thinking') {
    return { text: step.message || `第 ${step.step} 步：思考`, visual: 'thinking' };
  }
  if (step.type === 'tool_start') {
    return { text: `${step.display_name || step.tool}...`, visual: 'thinking' };
  }
  if (step.type === 'tool_done') {
    return {
      text: `${step.display_name || step.tool} (${step.duration}s)`,
      visual: step.success ? 'success' : 'danger',
    };
  }
  if (step.type === 'stage_start') {
    return { text: step.message || `Starting ${step.stage || 'stage'}...`, visual: 'thinking' };
  }
  if (step.type === 'stage_done') {
    return { text: getStageDoneLabel(step), visual: isStageDoneSuccessful(step.status) ? 'success' : 'danger' };
  }
  if (step.type === 'pipeline_timeout') {
    return { text: step.message || `${step.stage || 'pipeline'} timed out`, visual: 'danger' };
  }
  if (step.type === 'pipeline_budget_skipped') {
    return { text: getPipelineBudgetSkippedLabel(step), visual: 'muted' };
  }
  if (step.type === 'generating') {
    return { text: step.message || '生成分析', visual: 'thinking' };
  }
  return { text: step.message || step.type, visual: 'muted' };
};

/** 根据进度步骤列表获取当前阶段的展示文本（如「正在思考」「工具调用完成」等）。 */
export const getCurrentStage = (steps: ProgressStep[]): string => {
  if (steps.length === 0) return '正在连接...';
  const last = steps[steps.length - 1];
  if (last.type === 'thinking') return last.message || 'AI 正在思考...';
  if (last.type === 'tool_start') return `${last.display_name || last.tool}...`;
  if (last.type === 'tool_done') return `${last.display_name || last.tool} 完成`;
  if (last.type === 'stage_start') return last.message || `Starting ${last.stage || 'stage'}...`;
  if (last.type === 'stage_done') return getStageDoneLabel(last);
  if (last.type === 'pipeline_timeout') return last.message || `${last.stage || 'pipeline'} timed out`;
  if (last.type === 'pipeline_budget_skipped') return getPipelineBudgetSkippedLabel(last);
  if (last.type === 'generating') return last.message || '正在生成最终分析...';
  return '处理中...';
};
