"""仓库内各类绝对路径的单一解析入口。

同一份后端代码会以三种形态运行，进程的当前工作目录（``cwd``）在每种形态下都不可靠：

- 源码检出：分析服务位于 ``python/analysis-service/``（兼容旧布局 ``python/``），
  ``cwd`` 通常是仓库根，但也可能被调用方切到别处。
- 容器镜像：分析服务源码被复制到 ``/app``，不再有源码检出的目录层级。
- 桌面端（PyInstaller 冻结）：``sys.frozen`` 为真，资源与可写数据跟着安装目录/``cwd`` 走。

因此本模块只做一件事：把 ``__file__``、环境变量和 ``cwd`` 折算成稳定的绝对路径，
供配置读取（``.env``）、数据库/日志等运行数据、前端静态产物三类调用方复用。
所有函数均为纯路径计算，不创建目录、不校验可写性、不读文件内容。
"""

import os
import sys
from pathlib import Path

# 工程根用于定位随分析服务分发的模板与策略资源。
PYTHON_ROOT = Path(__file__).resolve().parents[3]


def resolve_repository_root(python_root: Path) -> Path:
    """识别两种源码布局，容器与冻结资源仍以工程根为准。"""
    if python_root.name == "analysis-service" and python_root.parent.name == "python":
        candidate = python_root.parent.parent
    elif python_root.name == "python":
        candidate = python_root.parent
    else:
        return python_root
    return candidate if (candidate / "apps").is_dir() else python_root


REPOSITORY_ROOT = resolve_repository_root(PYTHON_ROOT)


def runtime_path(value: str | Path) -> Path:
    """把配置中的路径值折算成可用的绝对路径。

    相对路径以运行根（见下）为基准解析，避免依赖进程 ``cwd`` 碰巧正确；
    ``~`` 会被展开为当前用户家目录；绝对路径原样返回（``Path`` 拼接时绝对路径
    会丢弃前缀，因此无需分支判断）。

    运行根的选择：
        - 冻结态（``sys.frozen`` 为真）：``cwd``，即安装/启动目录，可写数据应落在启动者期望的位置。
        - 其他情况：``REPOSITORY_ROOT``，即仓库根（镜像中为 ``/app``）。

    Args:
        value: 配置里读取到的路径，通常是 ``DATABASE_PATH``、``LOG_DIR``
            、``REPORT_TEMPLATES_DIR`` 这类字符串，也允许直接传 ``Path``。

    Returns:
        Path: 绝对路径；不做 ``resolve()``，因此不会因为目标不存在而报错，
        也不会解开符号链接。
    """
    path = Path(value).expanduser()
    root = Path.cwd() if getattr(sys, "frozen", False) else REPOSITORY_ROOT
    return root / path


def env_file_path() -> Path:
    """返回运行时配置文件的路径。

    优先使用 ``ENV_FILE`` 环境变量指定的文件（Docker 部署常指向
    ``/app/data/runtime.env`` 这类可写数据卷，用于让 Web 设置页的保存持久化）；
    未设置或为空字符串时回退到运行根下的 ``.env``。

    Returns:
        Path: 未经存在性校验的配置文件路径；文件不存在由调用方决定如何处理。
    """
    return runtime_path(os.getenv("ENV_FILE") or ".env")


def static_assets_path() -> Path:
    """返回 Web 前端构建产物的目录。

    桌面端由 Electron 注入 ``HRS_STATIC_DIR`` 指向安装包内的 ``frontend``；
    网页/Docker 部署不注入时回退到仓库根下的 ``dist-web``。
    调用方（``api/app.py`` 的 ``create_app``）会在目录不存在时降级为 API-only 模式，
    因此本函数只负责给出候选路径，不保证目录存在。

    Returns:
        Path: 前端静态资源目录的绝对路径。
    """
    override = os.getenv("HRS_STATIC_DIR")
    return runtime_path(override) if override else REPOSITORY_ROOT / "dist-web"
