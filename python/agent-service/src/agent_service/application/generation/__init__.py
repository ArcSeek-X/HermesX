# -*- coding: utf-8 -*-
"""生成用例契约层。

分层约定：

- 本包放置运行时端口与 backend 路由策略，公开 DTO 位于 ``agent_service.contracts``。
- 具体后端实现在 ``agent_service.infrastructure.generation``。
- 本包 ``__init__`` **不做 eager 聚合**，避免 ``config -> application`` 循环导入
  （见 ``documents/framework/refactoring/ARCHITECTURE_MIGRATION_PROGRESS.md`` 历史坑 #3）。
"""
