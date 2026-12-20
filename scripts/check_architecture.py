#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Dependency-direction guard for the HermesX backend.

This script is the executable form of the layering rules described in
``ARCHITECTURE_TARGET.md``. It scans the current worktree with ``ast`` and
compares the result against a checked-in baseline so that existing debt does
not block development while every *new* cross-layer dependency does. Two kinds
of dependency are detected:

1. import statements (``import`` / ``from ... import``, including nested ones
   inside function bodies);
2. private member access (``obj._member``) inside layers that must only talk to
   the public surface of other layers. ``self._x`` / ``cls._x`` are always fine.

Usage::

    python scripts/check_architecture.py --check
    python scripts/check_architecture.py --report
    python scripts/check_architecture.py --write-baseline

Baseline entries are aggregated as ``(path, module) -> count`` so that line
shifts never invalidate the baseline. A new violation is any key whose current
count is higher than the baseline count (or that is missing from the baseline
entirely). Private member accesses use the ``private:<name>`` key namespace so
they never collide with import keys.

Known limitation: computed dynamic imports require a separate registry audit.
Literal importlib/__import__ calls are checked for provider layering and the
analysis service's AI dependency boundary.

HermesX 后端的依赖方向守护脚本（ARCHITECTURE_TARGET.md 分层规则的可执行形式）。
用 ast 扫描工作区，与已签入的基线对比，使既有技术债不阻塞开发、但任何新增的跨层依赖都会被发现。
检测两类依赖：① import 语句（含函数体内的嵌套 import）；② 必须只访问公开面的层中对其他对象私有成员的访问（self._x/cls._x 除外）。
基线以 (path, module) -> count 聚合（行号漂移不影响），新增违规即当前计数高于基线或基线未记录；私有成员访问用 private:<name> 命名空间避免与 import 键冲突。
"""

from __future__ import annotations

import argparse
import ast
import json
import sys
from collections import Counter
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from typing import Iterable, Sequence

REPO_ROOT = Path(__file__).resolve().parent.parent
PYTHON_ROOT = REPO_ROOT / "python"
DEFAULT_BASELINE = Path(__file__).resolve().parent / "architecture_baseline.json"
BASELINE_VERSION = 1

AGENT_SOURCE_ROOT = "agent-service/src"
ANALYSIS_SOURCE_ROOT = "src"
ANALYSIS_PACKAGE = "analysis_service"
SCAN_ROOTS: tuple[str, ...] = (
    "api", "bot", "src/analysis_service", "data_provider", "main.py", "server.py",
    AGENT_SOURCE_ROOT + "/agent_service", "agent-service/api", "agent-service/server.py",
)
SKIP_DIR_NAMES = frozenset({
    "__pycache__",
    ".git",
    ".venv",
    "venv",
    "node_modules",
    "build",
    "dist",
})

# Baseline key namespace for private member accesses (imports use dotted module
# paths, so ``private:...`` can never collide with them).
PRIVATE_MEMBER_PREFIX = "private:"


@dataclass(frozen=True)
class Rule:
    """A single source-layer / forbidden-dependency pair."""

    source_prefix: str
    forbidden: tuple[str, ...]
    note: str
    forbid_private_members: bool = False


# Keep this table in sync with ARCHITECTURE_TARGET.md section 2.
RULES: tuple[Rule, ...] = (
    Rule("main.py", (), "Analysis CLI uses the public AI API"),
    Rule("server.py", (), "Analysis HTTP entrypoint uses the public AI API"),
    Rule(
        "data_provider/",
        ("api", "bot", "analysis_service.bootstrap", "analysis_service.application"),
        "Providers use domain/config and registered application ports, never drivers or concrete use cases",
    ),
    Rule(
        "api/",
        ("analysis_service.storage", "analysis_service.repositories", "analysis_service.infrastructure", "data_provider"),
        "HTTP drivers call application use cases, not persistence or providers",
    ),
    Rule(
        "bot/",
        ("analysis_service.storage", "analysis_service.repositories", "analysis_service.infrastructure", "data_provider"),
        "Bot drivers call application use cases, not persistence or providers",
    ),
    Rule(
        "src/analysis_service/services/",
        ("fastapi", "sqlalchemy", "api.", "bot."),
        "Application services must stay transport- and ORM-agnostic",
    ),
    Rule(
        "src/analysis_service/core/",
        ("fastapi", "sqlalchemy", "api.", "bot."),
        "Core orchestration must not depend on drivers",
    ),
    Rule(
        "src/analysis_service/domain/",
        (
            "fastapi",
            "sqlalchemy",
            "data_provider",
            "analysis_service.services",
            "analysis_service.core",
            "analysis_service.storage",
            "analysis_service.config",
            "analysis_service.repositories",
            "analysis_service.infrastructure",
            "analysis_service.application",
            "api.",
            "bot.",
        ),
        "Domain holds business rules only; no IO, ORM, framework or outer layers "
        "(W4.1: ``src.application`` added so pure rules sunk into the domain cannot "
        "be re-coupled to the use-case layer)",
    ),
    Rule(
        "src/analysis_service/application/",
        (
            "fastapi",
            "sqlalchemy",
            "data_provider",
            "analysis_service.repositories",
            "analysis_service.infrastructure",
            "analysis_service.storage",
            "api.",
            "bot.",
        ),
        "Application depends on domain and ports, not concrete adapters or drivers "
        "(W4.2: ``src.storage`` added once the last direct import was moved behind "
        "``AnalysisPipelinePersistencePort``)",
        # The application layer reuses read models from ``src.services`` during the
        # migration; that reuse must go through the public surface, otherwise the
        # outer layer silently owns implementation details of the inner one.
        forbid_private_members=True,
    ),
    Rule(
        "src/analysis_service/infrastructure/",
        ("api.", "bot."),
        "Infrastructure adapters must not depend on entry drivers",
    ),
    Rule(
        "src/analysis_service/bootstrap/",
        ("api.", "bot."),
        "Bootstrap wires adapters and lifecycle; drivers inject themselves",
    ),
    Rule(
        "src/analysis_service/config/",
        (
            "fastapi",
            "sqlalchemy",
            "data_provider",
            "analysis_service.services",
            "analysis_service.core",
            "analysis_service.repositories",
            "analysis_service.infrastructure",
            "analysis_service.storage",
            "analysis_service.application",
            "api.",
            "bot.",
        ),
        "Configuration depends on the domain only (ARCHITECTURE_TARGET §2); vendor "
        "parameter rules stay behind application ports. W4.5 removed the last three "
        "``src.infrastructure`` delegates by sinking alias→wire-model resolution into "
        "``src.domain.generation.wire_models`` and routing thinking/fallback helpers "
        "through ``GenerationRuntimePort`` (``src.utils`` remains allowed as a legacy "
        "shared helper)",
    ),
    Rule(
        AGENT_SOURCE_ROOT + "/agent_service/contracts/",
        ("src", "data_provider", "api", "bot", "fastapi", "sqlalchemy",
         "agent_service.infrastructure", "agent_service.application", "agent_service.bootstrap", "agent_service.config"),
        "Public AI contracts must remain independent of host and runtime implementations",
    ),
    Rule(
        AGENT_SOURCE_ROOT + "/agent_service/domain/",
        ("src", "data_provider", "api", "bot", "fastapi", "sqlalchemy",
         "agent_service.infrastructure", "agent_service.application", "agent_service.bootstrap", "agent_service.config"),
        "AI domain rules have no dependency on runtime or host implementations",
    ),
    Rule(
        AGENT_SOURCE_ROOT + "/agent_service/application/",
        ("src", "data_provider", "api", "bot", "fastapi", "sqlalchemy",
         "agent_service.infrastructure", "agent_service.bootstrap"),
        "AI application depends on its own ports and domain",
        forbid_private_members=True,
    ),
    Rule(
        AGENT_SOURCE_ROOT + "/agent_service/config/",
        ("src", "data_provider", "api", "bot", "fastapi", "sqlalchemy",
         "agent_service.infrastructure", "agent_service.application", "agent_service.bootstrap"),
        "AI configuration is independent of host and runtime implementations",
    ),
    Rule(
        AGENT_SOURCE_ROOT + "/agent_service/",
        (ANALYSIS_PACKAGE, "data_provider", "api", "bot"),
        "The reusable AI package must not depend on the analysis service",
    ),
    Rule(
        "agent-service/",
        (ANALYSIS_PACKAGE, "data_provider", "bot"),
        "Standalone AI HTTP entrypoints must not depend on stock analysis modules",
    ),
    # Fallback for every ``src/`` subtree without a more specific rule above
    # (``src/agent``, ``src/schemas``, ``src/utils``, root modules
    # such as ``src/notification.py``, ...). Specific rules win because
    # ``_rule_for`` returns the first match.
    Rule(
        "src/analysis_service/",
        ("api.", "bot."),
        "Backend layers must not depend on entry drivers",
    ),
)

# Explicit port contracts only; importing a sibling implementation stays forbidden.
PROVIDER_APPLICATION_PORTS = ("analysis_service.application.runtime.provider_diagnostic_ports",)


def _provider_port_import(node: ast.AST, targets: list[str]) -> bool:
    if isinstance(node, ast.ImportFrom) and all(a.name != "*" for a in node.names):
        leaves = [target for target in targets if not any(other.startswith(target + ".") for other in targets)]
    else:
        leaves = targets
    return bool(leaves) and all(
        any(_matches(target, port) for port in PROVIDER_APPLICATION_PORTS) for target in leaves
    )


def _literal_dynamic_targets(tree: ast.AST) -> dict[int, list[str]]:
    """Resolve literal dynamic imports, including aliases; computed registries remain an audit concern."""
    from importlib.util import resolve_name

    functions = {"__import__"}
    modules = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            modules.update(a.asname or a.name for a in node.names if a.name == "importlib")
        elif isinstance(node, ast.ImportFrom) and node.module == "importlib":
            functions.update(a.asname or a.name for a in node.names if a.name == "import_module")
    result = {}
    for node in ast.walk(tree):
        if not isinstance(node, ast.Call) or not node.args:
            continue
        fn = node.func
        known = isinstance(fn, ast.Name) and fn.id in functions
        known = known or (
            isinstance(fn, ast.Attribute) and fn.attr == "import_module"
            and isinstance(fn.value, ast.Name) and fn.value.id in modules
        )
        arg = node.args[0]
        if not known or not isinstance(arg, ast.Constant) or not isinstance(arg.value, str):
            continue
        target = arg.value
        if target.startswith("."):
            package = node.args[1] if len(node.args) > 1 else next(
                (kw.value for kw in node.keywords if kw.arg == "package"), None
            )
            if not isinstance(package, ast.Constant) or not isinstance(package.value, str):
                continue
            target = resolve_name(target, package.value)
        result[id(node)] = [target]
    return result


def _matches(module: str, forbidden: str) -> bool:
    """判断 module 是否命中 forbidden 规则：forbidden 以 '.' 结尾按前缀匹配，否则精确匹配或「forbidden.」前缀匹配。"""
    if forbidden.endswith("."):
        return module.startswith(forbidden)
    return module == forbidden or module.startswith(forbidden + ".")


def _package_parts(relative_path: Path) -> list[str]:
    """Return the package parts a relative import is resolved against."""
    if relative_path.is_relative_to(AGENT_SOURCE_ROOT):
        relative_path = relative_path.relative_to(AGENT_SOURCE_ROOT)
    elif relative_path.is_relative_to("agent-service"):
        relative_path = relative_path.relative_to("agent-service")
    elif relative_path.is_relative_to(ANALYSIS_SOURCE_ROOT):
        # ``src`` only holds the package directory; it is not part of the module path.
        relative_path = relative_path.relative_to(ANALYSIS_SOURCE_ROOT)
    parts = list(relative_path.with_suffix("").parts)
    if parts and parts[-1] == "__init__":
        parts.pop()
    else:
        parts.pop()  # drop the module name, keep the package
    return parts


def _resolve_relative(relative_path: Path, level: int, module: str | None) -> str:
    """解析相对导入的完整模块名：level==1 指当前包、level==2 指父包，依 level 从包路径截取并拼接 module 段。"""
    package = _package_parts(relative_path)
    # level == 1 refers to the current package, level == 2 to its parent, ...
    keep = len(package) - (level - 1)
    base = package[:keep] if keep > 0 else []
    if module:
        base.extend(module.split("."))
    return ".".join(part for part in base if part)


def _statement_targets(node: ast.AST, relative_path: Path) -> list[str]:
    """Return import targets for a single import statement, shortest first."""
    if isinstance(node, ast.Import):
        return [alias.name for alias in node.names]

    if not isinstance(node, ast.ImportFrom):
        return []

    if node.level:
        base = _resolve_relative(relative_path, node.level, node.module)
    else:
        base = node.module or ""

    targets: list[str] = []
    if base:
        targets.append(base)
    for alias in node.names:
        if alias.name == "*":
            continue
        targets.append(f"{base}.{alias.name}" if base else alias.name)
    # ``from src import storage`` names the package directory, not a module path;
    # normalise it to the real package so rules match the rewritten layout.
    targets = [
        ANALYSIS_PACKAGE + target[len(ANALYSIS_SOURCE_ROOT):]
        if target == ANALYSIS_SOURCE_ROOT or target.startswith(ANALYSIS_SOURCE_ROOT + ".")
        else target
        for target in targets
    ]
    # Shortest first: ``from data_provider.base import X`` should be recorded as
    # ``data_provider.base`` rather than ``data_provider.base.X``.
    return sorted(dict.fromkeys(targets), key=lambda item: (item.count("."), len(item)))


# Imports through these package attributes still reach implementation modules,
# even when written as ``from agent_service import infrastructure``.
AI_PUBLIC_MODULES = {"agent_service", "agent_service.contracts"}
AI_INTERNAL_PACKAGES = {
    "agent_service": {"application", "bootstrap", "config", "domain", "infrastructure"},
    "agent_service.contracts": {"agent", "completion", "events", "generation", "text", "tool_callback", "vision"},
}


def _analysis_private_ai_target(node: ast.AST, targets: list[str]) -> str | None:
    """Only permit the two public AI import entrypoints in analysis source."""
    if isinstance(node, ast.ImportFrom) and targets[0] in AI_PUBLIC_MODULES:
        base = targets[0]
        for alias in node.names:
            if alias.name.startswith("_") or alias.name in AI_INTERNAL_PACKAGES[base]:
                return f"{base}.{alias.name}"
        return None
    return next(
        (target for target in targets if target.startswith("agent_service.") and target not in AI_PUBLIC_MODULES),
        None,
    )


def _private_member_target(node: ast.AST) -> str | None:
    """Return the baseline key when ``node`` reads another object's private member.

    Only a bare ``self`` / ``cls`` receiver counts as "the layer's own member";
    anything else (``history._x``, ``Other._x``, ``type(self)._x``) is treated as
    reaching into another object's implementation details.
    """
    if not isinstance(node, ast.Attribute):
        return None
    name = node.attr
    if not name.startswith("_") or name.startswith("__"):
        return None
    receiver = node.value
    if isinstance(receiver, ast.Name) and receiver.id in ("self", "cls"):
        return None
    return f"{PRIVATE_MEMBER_PREFIX}{name}"


def _rule_for(relative_path: str) -> Rule | None:
    """按相对路径前缀匹配返回适用的分层规则（首个匹配）；无匹配返回 None（更具体的规则优先）。"""
    for rule in RULES:
        if relative_path.startswith(rule.source_prefix):
            return rule
    return None


def _iter_python_files(root: Path) -> Iterable[tuple[Path, Path]]:
    """遍历所有扫描根（api/bot/src）下的 .py 文件，跳过 SKIP_DIR_NAMES 中的目录，逐个产出 (绝对路径, 相对路径) 对（按路径排序）。"""
    for scan_root in SCAN_ROOTS:
        project_root = root
        if not scan_root.startswith("agent-service/") and (root / "analysis-service").is_dir():
            project_root = root / "analysis-service"
        base = project_root / scan_root
        paths = [base] if base.is_file() else sorted(base.rglob("*.py"))
        for path in paths:
            relative_path = path.relative_to(project_root)
            if any(part in SKIP_DIR_NAMES for part in relative_path.parts):
                continue
            yield path, relative_path


def scan(root: Path) -> tuple[Counter[tuple[str, str]], list[str]]:
    """Scan ``root`` and return ``(violations, parse_errors)``."""
    violations: Counter[tuple[str, str]] = Counter()
    parse_errors: list[str] = []

    for path, relative_path in _iter_python_files(root):
        relative = relative_path.as_posix()
        rule = _rule_for(relative)
        if rule is None:
            continue
        try:
            tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
        except (OSError, SyntaxError) as exc:
            parse_errors.append(f"{relative}: {exc}")
            continue

        is_analysis = not relative.startswith("agent-service/")
        is_provider = relative.startswith("data_provider/")
        dynamic = _literal_dynamic_targets(tree) if is_analysis else {}
        for node in ast.walk(tree):
            if rule.forbid_private_members:
                private_target = _private_member_target(node)
                if private_target:
                    violations[(relative, private_target)] += 1
            statement_targets = _statement_targets(node, relative_path)
            targets = statement_targets or dynamic.get(id(node), [])
            if not targets:
                continue
            if is_provider and _provider_port_import(node, targets):
                continue
            # Existing layer rules only resolve dynamic imports in data_provider.
            # The analysis-wide AI rules also cover literal dynamic imports.
            forbidden_modules = rule.forbidden if statement_targets or is_provider else ()
            if is_analysis:
                forbidden_modules += ("litellm", "openai", "tiktoken")
                private_ai_target = _analysis_private_ai_target(node, targets)
                if private_ai_target:
                    violations[(relative, private_ai_target)] += 1
                    continue
            for target in targets:
                if any(_matches(target, forbidden) for forbidden in forbidden_modules):
                    violations[(relative, target)] += 1
                    break

    return violations, parse_errors


def load_baseline(path: Path) -> dict[tuple[str, str], int]:
    """加载基线 JSON 文件：解析 entries 为 {(path, module): count} 字典；文件不存在时返回空字典。"""
    if not path.is_file():
        return {}
    payload = json.loads(path.read_text(encoding="utf-8"))
    entries = payload.get("entries", [])
    baseline: dict[tuple[str, str], int] = {}
    for entry in entries:
        key = (str(entry["path"]), str(entry["module"]))
        baseline[key] = int(entry.get("count", 1))
    return baseline


def write_baseline(path: Path, violations: Counter[tuple[str, str]]) -> None:
    """将当前违规 Counter 写入基线 JSON（含 version/generated_at/entries），按 key 排序后写盘。"""
    entries = [
        {"path": path_key, "module": module, "count": count}
        for (path_key, module), count in sorted(violations.items())
    ]
    payload = {
        "version": BASELINE_VERSION,
        "generated_at": date.today().isoformat(),
        "entries": entries,
    }
    path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def find_new_violations(
    current: Counter[tuple[str, str]],
    baseline: dict[tuple[str, str], int],
) -> dict[tuple[str, str], tuple[int, int]]:
    """Return ``{key: (current_count, baseline_count)}`` for new violations."""
    return {
        key: (count, baseline.get(key, 0))
        for key, count in current.items()
        if count > baseline.get(key, 0)
    }


def find_resolved_violations(
    current: Counter[tuple[str, str]],
    baseline: dict[tuple[str, str], int],
) -> dict[tuple[str, str], int]:
    """Return baseline entries whose violation count decreased or vanished."""
    return {
        key: base_count - current.get(key, 0)
        for key, base_count in baseline.items()
        if current.get(key, 0) < base_count
    }


def _print_report(violations: Counter[tuple[str, str]]) -> None:
    """打印当前违规报告：无违规时提示，否则按规则分组输出每个 (path -> module) 及其计数。"""
    if not violations:
        print("No architecture violations found.")
        return
    grouped: dict[str, list[tuple[str, str, int]]] = {}
    for (path, module), count in sorted(violations.items()):
        rule = _rule_for(path)
        label = f"{rule.source_prefix} (baseline rules)" if rule else "unmatched"
        grouped.setdefault(label, []).append((path, module, count))
    total = sum(violations.values())
    print(f"Current architecture violations: {total} cross-layer reference(s)")
    for label in sorted(grouped):
        print(f"\n{label}")
        for path, module, count in grouped[label]:
            suffix = f" x{count}" if count > 1 else ""
            print(f"  {path} -> {module}{suffix}")


def _default_baseline_path(root: Path) -> Path:
    """默认 Python 工程使用仓库级基线，自定义根可另行指定基线。"""
    if root.resolve() == PYTHON_ROOT:
        return DEFAULT_BASELINE
    return root / "scripts" / "architecture_baseline.json"


def main(argv: Sequence[str] | None = None) -> int:
    """CLI 入口：解析 --check/--report/--write-baseline/--root/--baseline 参数，扫描并对比基线，新增违规时返回 1、通过返回 0、参数缺失返回 2。"""
    parser = argparse.ArgumentParser(
        description="Check cross-layer imports against the architecture baseline.",
    )
    parser.add_argument("--check", action="store_true", help="fail on new violations")
    parser.add_argument("--report", action="store_true", help="print current violations")
    parser.add_argument("--write-baseline", action="store_true", help="rewrite the baseline file")
    parser.add_argument("--root", type=Path, default=PYTHON_ROOT, help="Python project root to scan")
    parser.add_argument("--baseline", type=Path, default=None, help="baseline JSON path")
    args = parser.parse_args(argv)

    if not (args.check or args.report or args.write_baseline):
        parser.print_help()
        return 2

    root: Path = args.root
    baseline_path: Path = args.baseline or _default_baseline_path(root)

    if (args.check or args.write_baseline) and not any(_iter_python_files(root)):
        print(f"No Python source files found under {root}", file=sys.stderr)
        return 1

    violations, parse_errors = scan(root)

    if parse_errors:
        print("Failed to parse the following files:", file=sys.stderr)
        for error in parse_errors:
            print(f"  {error}", file=sys.stderr)
        if args.check:
            return 1

    if args.report or args.check:
        _print_report(violations)

    if args.write_baseline:
        write_baseline(baseline_path, violations)
        print(f"\nBaseline written to {baseline_path} ({len(violations)} entries).")

    if args.check:
        baseline = load_baseline(baseline_path)
        new_violations = find_new_violations(violations, baseline)
        resolved = find_resolved_violations(violations, baseline)

        if new_violations:
            print("\nNew architecture violations detected:", file=sys.stderr)
            for (path, module), (current_count, baseline_count) in sorted(
                new_violations.items()
            ):
                print(
                    f"  {path} -> {module}: {current_count} (baseline {baseline_count})",
                    file=sys.stderr,
                )
            print(
                "\nMove the dependency behind an application port (or use the public "
                "member instead of a private one), or update the baseline with "
                "`--write-baseline` only when the change is intentional.",
                file=sys.stderr,
            )
            return 1

        if resolved:
            total = sum(resolved.values())
            print(
                f"\nBaseline has {total} no-longer-reproduced violation(s). "
                "Run `--write-baseline` to shrink it.",
            )

        print("\nArchitecture guard passed.")
        return 0

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
