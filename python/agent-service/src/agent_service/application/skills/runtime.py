"""Reusable skill file discovery, metadata parsing and activation state."""

import logging
import re
from pathlib import Path
from typing import Callable, Dict, Generic, List, Optional, Protocol, TypeVar, Union

logger = logging.getLogger(__name__)


class SkillDescriptor(Protocol):
    name: str
    display_name: str
    enabled: bool
    source: str
    required_tools: List[str]


SkillType = TypeVar("SkillType", bound=SkillDescriptor)


_FRONTMATTER_RE = re.compile(r"^---\s*\r?\n(.*?)\r?\n---\s*\r?\n?(.*)$", re.DOTALL)


def coerce_skill_string_list(value: object) -> List[str]:
    """将任意值安全转换为字符串列表。"""
    if value is None:
        return []
    if isinstance(value, str):
        return [item.strip() for item in value.split(",") if item.strip()]
    if isinstance(value, list):
        return [str(item).strip() for item in value if str(item).strip()]
    return [str(value).strip()] if str(value).strip() else []


def coerce_skill_bool(value: object, default: bool = False) -> bool:
    """将任意值安全转换为布尔值，失败用默认值。"""
    if value is None:
        return default
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        normalized = value.strip().lower()
        if normalized in {"1", "true", "yes", "on"}:
            return True
        if normalized in {"0", "false", "no", "off"}:
            return False
    return bool(value)


def coerce_skill_int(value: object, default: int = 100) -> int:
    """将任意值安全转换为整数，失败用默认值。"""
    if value is None:
        return default
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def parse_skill_frontmatter(raw_text: str) -> tuple[Dict[str, object], str]:
    """解析技能文件的 frontmatter 与正文。"""
    import yaml

    match = _FRONTMATTER_RE.match(raw_text)
    if not match:
        return {}, raw_text.strip()

    metadata_raw, body = match.groups()
    metadata = yaml.safe_load(metadata_raw) or {}
    if not isinstance(metadata, dict):
        raise ValueError("Skill frontmatter must be a YAML mapping")
    return metadata, body.strip()


def infer_skill_description(instructions: str) -> str:
    """从技能指令文本推断描述信息。"""
    paragraphs = [part.strip() for part in re.split(r"\n\s*\n", instructions or "") if part.strip()]
    if not paragraphs:
        return ""
    first = re.sub(r"\s+", " ", paragraphs[0]).strip()
    return first[:280]


def load_skills_from_directory(
    directory: Union[str, Path], *, yaml_loader: Callable, markdown_loader: Callable,
) -> List[SkillType]:
    """Load all skills from YAML files in a directory.

    Scans for top-level ``*.yaml`` / ``*.yml`` compatibility files and
    nested ``SKILL.md`` bundles, sorted alphabetically.
    Skips files that fail to parse (logs a warning).

    Args:
        directory: Path to the directory containing skill definitions.

    Returns:
        List of ``Skill`` instances (all disabled by default).
    """
    directory = Path(directory)
    if not directory.is_dir():
        logger.warning(f"Skill directory does not exist: {directory}")
        return []

    skills: List[SkillType] = []
    yaml_files = sorted(directory.glob("*.yaml")) + sorted(directory.glob("*.yml"))
    markdown_files = sorted(directory.rglob("SKILL.md"))

    for filepath in yaml_files:
        try:
            skill = yaml_loader(filepath)
            skills.append(skill)
            logger.debug(f"Loaded skill from YAML: {skill.name} ({filepath.name})")
        except Exception as e:
            logger.warning(f"Failed to load skill from {filepath.name}: {e}")

    for filepath in markdown_files:
        try:
            skill = markdown_loader(filepath)
            skills.append(skill)
            logger.debug(f"Loaded skill bundle: {skill.name} ({filepath})")
        except Exception as e:
            logger.warning(f"Failed to load skill bundle from {filepath}: {e}")

    return skills


class SkillManager(Generic[SkillType]):
    """Load and activate skills using the caller-provided metadata loader."""

    def __init__(self, builtin_dir: Path | None, loader: Callable[[Path], List[SkillType]]):
        """构造技能基础实例并初始化默认状态。"""
        self._skills: Dict[str, SkillType] = {}
        self._builtin_dir = builtin_dir
        self._loader = loader

    def register(self, skill: SkillType) -> None:
        """Register a skill (programmatic or YAML-loaded)."""
        self._skills[skill.name] = skill
        logger.debug(f"Registered skill: {skill.name} ({skill.display_name})")

    def load_builtin_skills(self) -> int:
        """Load all built-in skills from the configured directory.

        Returns:
            Number of skills loaded.
        """
        skills_dir = self._builtin_dir
        if skills_dir is None:
            return 0
        if not skills_dir.is_dir():
            logger.warning(f"Built-in skill directory not found: {skills_dir}")
            return 0

        skills = self._loader(skills_dir)
        for skill in skills:
            skill.source = "builtin"
            self.register(skill)

        logger.info(f"Loaded {len(skills)} built-in skills from {skills_dir}")
        return len(skills)

    def load_custom_skills(self, directory: Union[str, Path, None]) -> int:
        """Load custom skills from a user-specified directory.

        Custom skills override built-in ones if names conflict.

        Args:
            directory: Path to the custom skill directory.
                       If None or empty, does nothing.

        Returns:
            Number of skills loaded.
        """
        if not directory:
            return 0

        directory = Path(directory)
        if not directory.is_dir():
            logger.warning(f"Custom skill directory does not exist: {directory}")
            return 0

        skills = self._loader(directory)
        for skill in skills:
            if skill.name in self._skills:
                logger.info(
                    f"Custom skill '{skill.name}' overrides built-in"
                )
            self.register(skill)

        logger.info(f"Loaded {len(skills)} custom skills from {directory}")
        return len(skills)

    def get(self, name: str) -> Optional[SkillType]:
        """Get a skill by name."""
        return self._skills.get(name)

    def list_skills(self) -> List[SkillType]:
        """List all registered skills."""
        return list(self._skills.values())

    def list_active_skills(self) -> List[SkillType]:
        """List only active (enabled) skills."""
        return [s for s in self._skills.values() if s.enabled]

    def activate(self, skill_names: List[str]) -> None:
        """Activate specific skills by name. Deactivate all others.

        Args:
            skill_names: List of skill names to activate.
                         If ["all"], activate everything.
        """
        if skill_names == ["all"] or "all" in skill_names:
            for s in self._skills.values():
                s.enabled = True
            logger.info(f"Activated all {len(self._skills)} skills")
            return

        for s in self._skills.values():
            s.enabled = s.name in skill_names

        activated = [s.name for s in self._skills.values() if s.enabled]
        logger.info(f"Activated skills: {activated}")

    def get_required_tools(self) -> List[str]:
        """Get all tool names required by active skills."""
        tools: set = set()
        for s in self.list_active_skills():
            tools.update(s.required_tools)
        return list(tools)
