# -*- coding: utf-8 -*-
"""应用层：按业务能力组织用例。

用例负责一次业务操作的流程、校验与协作，依赖 :mod:`analysis_service.domain` 与面向用例定义的
最小端口（``Protocol``），不直接依赖 ORM、FastAPI、具体数据源或驱动层。具体实现由
:mod:`analysis_service.bootstrap` 在进程启动或请求装配时注入。

当前已落地的业务域：

- ``watchlist``：自选股分类与条目的增删改查、移动归类。
- ``usage``：LLM token 用量看板的时间窗与读模型组装（只读）。
- ``history``：分析历史的列表/详情/诊断/运行流/新闻/Markdown 读取与按代码删除。
- ``agent``：Agent 对话会话的列表、单会话消息与按会话删除。
"""
