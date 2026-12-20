"""Explicit roots for Python tests and repository-level tooling."""

import os
from pathlib import Path


def get_python_root() -> Path:
    """Return the directory containing the Python entrypoints and test config."""
    return Path(__file__).resolve().parents[2]


def get_source_root() -> Path:
    """Return the directory that holds the ``analysis_service`` package."""
    return get_python_root() / "src"


def subprocess_env(**overrides: str) -> dict[str, str]:
    """Return an environment whose ``PYTHONPATH`` can import ``analysis_service``.

    Fresh interpreter tests run outside pytest's ``pythonpath`` injection, so the
    source root has to be exported explicitly for them.
    """
    env = dict(os.environ)
    entries = [str(get_source_root()), str(get_python_root())]
    existing = env.get("PYTHONPATH")
    if existing:
        entries.append(existing)
    env["PYTHONPATH"] = os.pathsep.join(entries)
    env.update(overrides)
    return env


def get_repo_root() -> Path:
    """Return the checkout containing apps, workflows and scripts."""
    python_root = get_python_root()
    if python_root.name == "analysis-service" and python_root.parent.name == "python":
        return python_root.parent.parent
    return python_root.parent
