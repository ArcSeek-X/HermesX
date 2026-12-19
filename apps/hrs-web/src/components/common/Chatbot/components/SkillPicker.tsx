/**
 * @file SkillPicker.tsx
 * @description 问股输入工具栏中的策略多选按钮及浮层，支持通用分析、数量限制和悬停说明。
 *              选择结果由 Chatbot 的调用方受控保存，组件仅负责展示与生成新的选择列表。
 * @author Lensgcx (GaoCangxiong)
 */
import { memo, useCallback, useMemo, useState } from 'react';
import { Popover } from '@heroui/react';
import { SlidersHorizontal } from 'lucide-react';
import type { SkillInfo } from '@/api/agent/agent';
import { HrsButton } from '../../../basic/HrsButton';
import { cn } from '@utils/cn';

interface SkillPickerProps {
  /** 后端返回的可用策略技能列表，按原有顺序展示所有选项。 */
  skills: SkillInfo[];
  /** 按选择顺序排列的已选技能 ID；空数组表示使用通用分析。 */
  selectedSkillIds: string[];
  /** 浮层是否打开，由 Chatbot 控制，以便发送消息时统一关闭。 */
  isOpen: boolean;
  /** 最多可同时选择的具体策略数量；达到上限时仅允许取消已选策略或切换为通用分析。 */
  maxSelectedSkills: number;
  /** 浮层显隐变化回调，接收 HeroUI Popover 请求更新的打开状态。 */
  onOpenChange: (isOpen: boolean) => void;
  /** 策略变化回调，接收完整的新技能 ID 列表，选择通用分析时传入空数组。 */
  onSkillsChange: (skillIds: string[]) => void;
}

const checkboxClass = 'size-3.5 shrink-0 cursor-pointer accent-primary focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-50';

/** 悬浮或聚焦策略时展示说明，为输入区高频渲染时跳过无关的策略浮层更新。 */
export const SkillPicker = memo(function SkillPicker({
  skills,
  selectedSkillIds,
  isOpen,
  maxSelectedSkills,
  onOpenChange,
  onSkillsChange,
}: SkillPickerProps) {
  /** 鼠标悬停或键盘聚焦的技能 ID，用于展示对应策略说明。 */
  const [hoveredSkillId, setHoveredSkillId] = useState<string | null>(null);
  /** 已选技能 ID 查询集合，避免渲染每个策略选项时重复线性查找。 */
  const selectedSkillIdSet = useMemo(() => new Set(selectedSkillIds), [selectedSkillIds]);
  const skillLimitReached = selectedSkillIds.length >= maxSelectedSkills;
  const hoveredSkill = skills.find((skill) => skill.id === hoveredSkillId);

  /** 更新当前展示说明的策略，鼠标离开或失焦时传入 null 恢复默认文案。 */
  const handleHoveredSkillIdChange = useCallback((skillId: string | null) => {
    setHoveredSkillId(skillId);
  }, []);

  /** 切换单项技能，取消时保留其他策略的顺序，新增时追加到末尾并遵守数量上限。 */
  const toggleSkillSelection = useCallback((skillId: string) => {
    if (selectedSkillIdSet.has(skillId)) {
      onSkillsChange(selectedSkillIds.filter((id) => id !== skillId));
    } else if (!skillLimitReached) {
      onSkillsChange([...selectedSkillIds, skillId]);
    }
  }, [onSkillsChange, selectedSkillIdSet, selectedSkillIds, skillLimitReached]);

  return (
    <Popover isOpen={isOpen} onOpenChange={onOpenChange}>
      <HrsButton
        className={cn(
          'h-8 shrink-0 gap-1.5 rounded-md px-2 text-xs',
          selectedSkillIds.length > 0 ? 'text-primary hover:text-primary' : 'text-foreground-soft hover:text-primary',
        )}
        variant="ghost"
        aria-label="选择策略"
      >
        <SlidersHorizontal className="size-4 shrink-0" aria-hidden="true" />
        <span className="font-medium">策略</span>
        {selectedSkillIds.length > 0 && (
          <span className="rounded-full bg-primary/15 px-1.5 text-[10px] font-semibold leading-4 text-primary">
            {selectedSkillIds.length}
          </span>
        )}
      </HrsButton>
      <Popover.Content
        className="z-[130] w-[420px] max-w-[calc(100vw-24px)] border-0 bg-transparent p-0 shadow-none"
        placement="top start"
        offset={8}
      >
        <Popover.Dialog className="rounded-md border border-border bg-popover p-3 text-foreground shadow-lg">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-text">策略</span>
            <span className="text-[11px] text-muted-text">最多选择 {maxSelectedSkills} 项</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className={cn('flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors', selectedSkillIds.length === 0 ? 'border-primary/40 bg-primary/10 text-primary' : 'border-border/60 text-secondary-text hover:bg-hover')}>
              <input
                className={checkboxClass}
                type="checkbox"
                name="general-analysis"
                value=""
                checked={selectedSkillIds.length === 0}
                onChange={() => onSkillsChange([])}
              />
              通用分析
            </label>
            {skills.map((skill) => {
              const checked = selectedSkillIdSet.has(skill.id);
              // 达到上限后禁用未选策略，已选策略仍可取消勾选以释放名额。
              const disabled = !checked && skillLimitReached;
              return (
                <label
                  key={skill.id}
                  className={cn('flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors', checked ? 'border-primary/40 bg-primary/10 text-primary' : 'border-border/60 text-secondary-text hover:bg-hover', disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer')}
                  onMouseEnter={() => handleHoveredSkillIdChange(skill.id)}
                  onMouseLeave={() => handleHoveredSkillIdChange(null)}
                >
                  <input
                    className={checkboxClass}
                    type="checkbox"
                    name="skills"
                    value={skill.id}
                    checked={checked}
                    disabled={disabled}
                      onFocus={() => handleHoveredSkillIdChange(skill.id)}
                      onChange={() => toggleSkillSelection(skill.id)}
                      onBlur={() => handleHoveredSkillIdChange(null)}
                  />
                  {skill.name}
                </label>
              );
            })}
          </div>
          {/* 固定两行说明区高度，避免切换不同长度的策略说明时浮层重新定位导致闪烁。 */}
          <p className="mt-2 line-clamp-2 h-8 text-xs leading-4 text-muted-text">
            {hoveredSkill?.description || `可多选，最多选择 ${maxSelectedSkills} 项策略；不选时为通用分析。`}
          </p>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
});
