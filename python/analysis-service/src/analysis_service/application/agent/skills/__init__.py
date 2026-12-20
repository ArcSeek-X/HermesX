# -*- coding: utf-8 -*-
"""
Agent skills package.

Provides pluggable trading skills for the agent.
Skills are defined in natural language (YAML files) — no Python code needed.

Agent 技能包。技能以自然语言（YAML/Markdown）定义，按需懒加载，无需写 Python 代码。
"""

from analysis_service.application.agent.skills.base import (
    Skill,
    SkillManager,
    load_skill_from_markdown,
    load_skill_from_yaml,
    load_skills_from_directory,
)
from analysis_service.application.agent.skills.defaults import (
    DEFAULT_ACTIVE_SKILL_IDS,
    DEFAULT_ROUTER_SKILL_IDS,
    PRIMARY_DEFAULT_SKILL_ID,
    CORE_TRADING_SKILL_POLICY_ZH,
    TECHNICAL_SKILL_RULES_EN,
    get_default_active_skill_ids,
    get_default_router_skill_ids,
    get_primary_default_skill_id,
    get_regime_skill_ids,
)

__all__ = [
    "Skill",
    "SkillManager",
    "SkillAgent",
    "SkillRouter",
    "SkillAggregator",
    "DeliberationMediator",
    "LLMDeliberationMediator",
    "StrategySelfReviewMediator",
    "MultiRoundDeliberationMediator",
    "DEFAULT_ACTIVE_SKILL_IDS",
    "DEFAULT_ROUTER_SKILL_IDS",
    "PRIMARY_DEFAULT_SKILL_ID",
    "CORE_TRADING_SKILL_POLICY_ZH",
    "TECHNICAL_SKILL_RULES_EN",
    "get_default_active_skill_ids",
    "get_default_router_skill_ids",
    "get_primary_default_skill_id",
    "get_regime_skill_ids",
    "load_skill_from_markdown",
    "load_skill_from_yaml",
    "load_skills_from_directory",
]


def __getattr__(name):
    """延迟导入兼容别名（SkillAgent / SkillRouter / 各 DeliberationMediator 等），避免顶层循环依赖。"""
    if name == "SkillAgent":
        from analysis_service.application.agent.skills.skill_agent import SkillAgent

        return SkillAgent
    if name == "SkillRouter":
        from analysis_service.application.agent.skills.router import SkillRouter

        return SkillRouter
    if name == "SkillAggregator":
        from analysis_service.application.agent.skills.aggregator import SkillAggregator

        return SkillAggregator
    if name == "DeliberationMediator":
        from analysis_service.application.agent.skills.deliberation import DeliberationMediator

        return DeliberationMediator
    if name == "LLMDeliberationMediator":
        from analysis_service.application.agent.skills.deliberation import LLMDeliberationMediator

        return LLMDeliberationMediator
    if name == "StrategySelfReviewMediator":
        from analysis_service.application.agent.skills.deliberation import StrategySelfReviewMediator

        return StrategySelfReviewMediator
    if name == "MultiRoundDeliberationMediator":
        from analysis_service.application.agent.skills.deliberation import MultiRoundDeliberationMediator

        return MultiRoundDeliberationMediator
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
