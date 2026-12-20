# -*- coding: utf-8 -*-
"""
=====================================================
HermesX（赫尔墨斯）- FOR AI交易量化 - FastAPI 后端服务入口
=====================================================

职责：
1. 提供 RESTful API 服务
2. 配置 CORS 跨域支持
3. 健康检查接口
4. 托管前端静态文件（生产模式）

启动方式：
    uvicorn server:app --reload --host 0.0.0.0 --port 8000

    或使用 main.py:
    python main.py --serve-only      # 仅启动 API 服务
    python main.py --serve           # API 服务 + 执行分析
"""

import sys
from pathlib import Path

# The analysis package lives under ``src/``; entrypoints add it before importing.
_SRC_ROOT = str(Path(__file__).resolve().parent / "src")
if _SRC_ROOT not in sys.path:
    sys.path.insert(0, _SRC_ROOT)

from analysis_service.bootstrap.environment import bootstrap_environment
from analysis_service.bootstrap.logging_setup import setup_service_logging

# 初始化环境变量与日志
bootstrap_environment()
setup_service_logging(
    "api_server",
    use_config_level=True,
    quiet_loggers=("uvicorn", "fastapi"),
)

# 从 api.app 导入应用实例
from api.app import app  # noqa: E402

# 导出 app 供 uvicorn 使用
__all__ = ['app']


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "server:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
    )
