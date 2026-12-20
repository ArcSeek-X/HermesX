# -*- coding: utf-8 -*-
"""
SkillAgent — runtime specialist adapter for a selected skill.

This is an optional multi-agent execution layer. The primary skill abstraction
in this repository is the instruction bundle loaded by :mod:`analysis_service.application.agent.skills.base`;
this adapter only exists for the orchestrator's specialist mode.

SkillAgent —— 选中技能的运行期专家适配器。这是一个可选的多智能体执行层；
本仓库主要的技能抽象是 analysis_service.application.agent.skills.base 加载的指令包，
此适配器仅用于编排器的专家模式。
"""

from __future__ import annotations

import json
import logging
import math
from typing import Optional

from analysis_service.application.agent.agents.base_agent import BaseAgent
from analysis_service.application.agent.protocols import AgentContext, AgentOpinion
from analysis_service.application.agent.runner import try_parse_json
from analysis_service.application.agent.skills.defaults import build_skill_agent_name

logger = logging.getLogger(__name__)


class SkillAgent(BaseAgent):
    """Agent that evaluates a single trading skill for a stock."""

    max_steps = 4

    def __init__(self, skill_id: Optional[str] = None, strategy_id: Optional[str] = None, **kwargs):
        """构造技能评估 Agent：解析 skill_id/strategy_id，加载技能定义并据其 required_tools 设置工具集。"""
        super().__init__(**kwargs)
        resolved_skill_id = skill_id or strategy_id
        if not resolved_skill_id:
            raise ValueError("skill_id is required")
        self.skill_id = resolved_skill_id
        self.agent_name = build_skill_agent_name(resolved_skill_id)
        self._skill = self._load_skill(resolved_skill_id)

        if self._skill:
            tool_names = self._skill.required_tools
            if tool_names:
                self.tool_names = list(tool_names)

    @staticmethod
    def _load_skill(skill_id: str):
        """Load the Skill definition for a skill id."""
        try:
            from analysis_service.application.agent.factory import get_skill_manager

            sm = get_skill_manager()
            return sm.get(skill_id)
        except Exception as exc:
            logger.warning("[SkillAgent] failed to load skill '%s': %s", skill_id, exc)
        return None

    def system_prompt(self, ctx: AgentContext) -> str:
        """构造系统提示：以技能名称与指令构建「技能评估 Agent」角色与 JSON 输出格式。"""
        if self._skill:
            instructions = self._skill.instructions or self._skill.description
            display = self._skill.display_name
        else:
            instructions = f"Evaluate the '{self.skill_id}' skill."
            display = self.skill_id

        return f"""\
You are a **Skill Evaluation Agent** applying the **{display}** skill.

## Skill Instructions
{instructions}

## Task
Evaluate whether the current stock conditions satisfy this skill's entry
criteria. Use tools if needed to verify data points.

## Output Format
Return **only** a JSON object:
{{
  "skill_id": "{self.skill_id}",
  "signal": "strong_buy|buy|hold|sell|strong_sell",
  "confidence": 0.0-1.0,
  "conditions_met": ["list of satisfied conditions"],
  "conditions_missed": ["list of unsatisfied conditions"],
  "score_adjustment": -20 to +20,
  "reasoning": "2-3 sentence skill evaluation"
}}
"""

    def build_user_message(self, ctx: AgentContext) -> str:
        """构造用户消息：说明待评估技能与股票，并附上已有的技术面意见摘要作为上下文。"""
        parts = [
            f"Evaluate **{self.skill_id}** skill for stock "
            f"**{ctx.stock_code}** ({ctx.stock_name or 'unknown'}).",
        ]
        if ctx.opinions:
            for op in ctx.opinions:
                if op.agent_name == "technical":
                    parts.append(f"\nTechnical summary: {op.reasoning}")
                    if op.key_levels:
                        parts.append(f"Key levels: {json.dumps(op.key_levels)}")
                    if op.raw_data:
                        parts.append(
                            f"Technical data: {json.dumps(op.raw_data, ensure_ascii=False, default=str)[:2000]}"
                        )
        return "\n".join(parts)

    def post_process(self, ctx: AgentContext, raw_text: str) -> Optional[AgentOpinion]:
        """解析 LLM 返回的 JSON 意见：校验置信度为 0–1 的有限浮点数，合法则产出 AgentOpinion，非法返回 None。"""
        parsed = try_parse_json(raw_text)
        if parsed is None:
            logger.warning("[SkillAgent:%s] failed to parse opinion JSON", self.skill_id)
            return None

        confidence = parsed.get("confidence")
        if isinstance(confidence, bool) or not isinstance(confidence, (int, float)):
            logger.warning("[SkillAgent:%s] rejected invalid confidence", self.skill_id)
            return None
        try:
            confidence_value = float(confidence)
        except (OverflowError, TypeError, ValueError):
            logger.warning("[SkillAgent:%s] rejected invalid confidence", self.skill_id)
            return None
        if not math.isfinite(confidence_value) or not 0.0 <= confidence_value <= 1.0:
            logger.warning("[SkillAgent:%s] rejected invalid confidence", self.skill_id)
            return None

        return AgentOpinion(
            agent_name=self.agent_name,
            signal=parsed.get("signal"),  # None if missing — no silent default
            confidence=confidence_value,
            reasoning=parsed.get("reasoning", ""),
            raw_data=parsed,
        )


StrategyAgent = SkillAgent
