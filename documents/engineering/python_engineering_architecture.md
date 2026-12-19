# <a id="python-engineering-architecture"></a>HermesX Python 工程架构

> 📝 **方案简述**：定义 HermesX Python 工程按「`agent-service`（AI 能力） + `analysis-service`（股票业务）」拆分的目录结构、运行模式、双向契约、五层职责、文件命名与数据规则、迁移验证边界，以及过渡兼容的后期收敛工作。
>
> 👤 **方案作者**：Lensgcx (GaoCangxiong) - ArcSeek-X
>
> 🕒 **更新时间**：2026-12-20

## 目录

- [一、当前结构与目标](#sec-1)
- [二、工程目录示例](#sec-2)
- [三、AI 能力边界与双向契约](#sec-ai)
- [四、分层职责与依赖](#sec-3)
- [五、文件放置与命名](#sec-4)
- [六、数据源、存储与 Java 接入](#sec-5)
- [七、迁移与验证](#sec-6)
- [八、过渡兼容与后期收敛](#sec-compat)
- [九、实施前置准备清单（阶段 0）](#sec-prep)

<a id="sec-1"></a>

## 一、当前结构与目标

Python 工程位于 `python/`，按职责拆成两个并列的服务工程根：

- **`python/agent-service/`**：AI 能力服务，承载 LLM 请求/响应、渠道连接与网关路由、思考/推理、工具调用、技能运行时、MCP、Agent 编排骨架、流式与用量遥测等通用 AI 基础能力。它既可独立部署为 HTTP/SSE 服务，也可作为可嵌入的 Python 库被 `analysis-service` 在单机模式下调用。
- **`python/analysis-service/`**：股票业务服务，承接现有分析主流程、报告与 Prompt、市场/决策/持仓/预警/情报/通知/调度、业务 Agent 角色与业务工具、行情数据源与持久化。它通过公开契约调用 AI 能力，并向 `agent-service` 提供业务工具与数据。

两个服务各自独立拥有 `pyproject.toml` / `requirements.txt`、入口脚本、配置、测试、依赖与版本；不再保留笼统的“AI 代码放在 `python/` 某处”的混合结构。下文的示例路径除非注明，均相对仓库根目录。

**两种运行模式**（仅描述两个服务如何调用，不代表模型运行在本地或公网）：

| 模式 | 部署形态 | 调用方式 | 典型使用 |
| --- | --- | --- | --- |
| 本地模式 | 只启动 `analysis-service` 进程，`agent_service` 以 Python 库安装并嵌入同一进程 | 直接调用 `agent_service` 公开 Python API | 单机、桌面端默认、离线开发与测试 |
| 远程模式 | `agent-service` 独立进程/容器，`analysis-service` 独立进程 | 通过 HTTP/SSE 调用公开契约 | 服务化部署、多消费方复用 |

两种模式共用同一套公开契约，业务代码不感知差异，仅由 `analysis-service` 的 bootstrap 选择本地/远程适配器。

**名称对照**：

| 工程名（仓库目录） | 工程根 | Python 导入包名 | 默认入口 |
| --- | --- | --- | --- |
| `agent-service` | `python/agent-service/` | `agent_service` | `server.py` |
| `analysis-service` | `python/analysis-service/` | `src` | `main.py`、`server.py` |

本方案采用双服务拆分：先抽 AI 通用能力与契约，再做服务化，过程中不保留平行实现。本方案接续原 ADR-001，并以现有代码、[五层实施基准](../framework/refactoring/ARCHITECTURE_TARGET.md#2-依赖规则)和[已决迁移例外](../framework/architecture_migration_adr.md)为依据。原四层视图、早期端点和文件清单见 Git 历史中的 ADR-001（提交 `c711b4bb`）。

<a id="sec-2"></a>

## 二、工程目录示例

```text
python/                                # Python 工程根（仅放两个服务工程）
├── agent-service/                     # AI 能力服务（独立进程 / 可嵌入库）
│   ├── .python-version
│   ├── pyproject.toml / requirements.txt
│   ├── server.py                      # FastAPI 入口（/api/v1/agent、/api/v1/generation 等）
│   ├── api/
│   │   ├── app.py / deps.py
│   │   ├── middlewares/
│   │   └── v1/
│   │       ├── router.py
│   │       ├── endpoints/
│   │       │   ├── generation.py      # 文本/视觉生成、模型与渠道探测
│   │       │   ├── agent.py           # 对话、流式、深度研究、取消、技能/工具发现
│   │       │   ├── config.py          # LLM 渠道/模型/后端配置与状态（管理面）
│   │       │   └── usage.py           # LLM 用量查询
│   │       └── schemas/
│   └── src/agent_service/
│       ├── __init__.py                # 公开 API 出口（生成、Agent 会话、契约类型）
│       ├── contracts/                 # 跨服务公开契约唯一真源：Protocol、DTO、流式事件、错误码、契约版本
│       ├── domain/
│       │   ├── generation/            # 渠道协议、路由规则、wire 模型、思考参数、诊断（纯规则）
│       │   ├── agent/                 # Agent 交互协议、通用意见/结果值对象
│       │   ├── tools/                 # 工具描述符与执行策略规则
│       │   └── skills/                # 技能元数据与选择规则
│       ├── application/
│       │   ├── generation/            # GenerationBackend 等内部端口、网关用例、模型目录
│       │   ├── agent/                 # 编排、执行循环、上下文、记忆、流式事件、trace 端口
│       │   ├── tools/                 # 工具注册表、执行策略、MCP 桥接端口
│       │   └── skills/                # 技能加载、调度、审议、专用 Agent 适配
│       ├── infrastructure/
│       │   ├── generation/            # litellm/本地 CLI/vision 后端、连接凭证、参数、provider cache、用量归一
│       │   ├── agent_runtime/         # 工具调用适配、Codex 传输、工具面
│       │   ├── mcp/                   # MCP 客户端与 stdio/http 传输（stdio 默认关闭）
│       │   └── telemetry/             # 用量、费用、trace 归一
│       ├── bootstrap/                 # 端口装配、库入口与 HTTP 生命周期
│       └── config/                    # LLM 渠道、模型路由、Agent 运行、MCP 配置
│   └── tests/                         # domain/application/infrastructure/api/contract/integration
│
└── analysis-service/                  # 股票业务服务（保留现有 src 导入包名）
    ├── .python-version
    ├── pyproject.toml / requirements.txt
    ├── main.py                        # CLI、分析、定时运行与服务模式
    ├── server.py                      # FastAPI 入口
    ├── webui.py                       # 现有兼容入口
    ├── api/
    │   ├── app.py / deps.py
    │   ├── middlewares/
    │   └── v1/
    │       ├── router.py
    │       ├── endpoints/             # kline、analysis、decision_signals 等业务端点；
    │       │                          # agent.py、system_config.py(LLM 部分)、usage.py(LLM 部分) 为兼容代理
    │       └── schemas/
    ├── bot/
    │   ├── commands/                  # analyze、ask、chat、research、market 等
    │   └── platforms/
    ├── src/                           # 保留现有 src 导入包名（from src.application…）
    │   ├── domain/                    # analysis、market、decision、portfolio、alert、backtest、search、shared
    │   ├── application/
    │   │   ├── analysis/ reporting/ market/ decision/ portfolio/ alert/
    │   │   ├── backtest/ intelligence/ quote/ watchlist/ history/ system/
    │   │   ├── runtime/ usage/ notification/
    │   │   ├── agent/                 # 业务 Agent 角色、业务工具、交易技能默认值与策略
    │   │   └── …
    │   ├── infrastructure/
    │   │   ├── persistence/           # base/session/schema_compat、models/、repositories/
    │   │   ├── providers/             # 行情/分析/报告等用例端口实现
    │   │   ├── notification/ reporting/ search/ observability/ indexing/
    │   │   └── agent_client/          # 本地库 / 远程 HTTP 两种 AI 契约适配
    │   ├── bootstrap/                 # quote.py、analysis.py、api_lifecycle.py、AI 客户端与业务工具装配等
    │   ├── config/                    # 业务配置 + agent-service 接入配置
    │   ├── data/                      # 股票索引、映射和加载器
    │   ├── brokers/ / patches/ / services/ / utils/
    │   └── storage.py / auth.py / webui_frontend.py
    ├── data_provider/                 # 行情与数据源接入边界（仅业务服务持有）
    ├── strategies/                    # 交易技能 YAML 内容
    ├── templates/                     # 报告模板
    └── tests/                         # API、应用、领域、适配器、契约、集成和工具检查
```

【强制】目录名 `agent-service` / `analysis-service` 仅作为工程根，Python 导入包名不得包含连字符：

- `agent-service` 统一使用顶层包名 `agent_service`（源码根 `agent-service/src`，如 `from agent_service.application.generation import …`），公开 API 只从 `agent_service` 与 `agent_service.contracts` 导出。
- `analysis-service` 保留现有 `src` 导入包名（如 `from src.application.quote import …`），避免对全量调用方和测试做无收益改名；其工程根为 `analysis-service/`。
- 两个服务在远程模式下不共享虚拟环境；本地嵌入模式下仅允许 `analysis-service` 安装并导入 `agent_service` 的公开契约与公开 API，禁止导入其内部模块。

<a id="sec-ai"></a>

## 三、AI 能力边界与双向契约

AI 能力与股票业务是两条不完全单向的依赖，必须用两份显式契约收口，不能靠目录移动解决。

| 归属 | 内容 |
| --- | --- |
| `agent-service` | LLM 请求/响应/错误归一；渠道连接、凭证、代理；网关路由、回退、模型目录、provider prompt-cache 能力；思考/推理参数与推理内容抽取；工具调用循环与通用工具协议；技能运行时机制；MCP 客户端与桥接；Agent 编排骨架、上下文/记忆端口、流式事件、provider trace；用量与计费归一；LLM 渠道配置/探测/用量管理能力。 |
| `analysis-service` | 业务用例与流水线（分析、报告、市场、决策、持仓、预警、情报、通知、调度）；业务 Prompt 与结果 schema；报告模板；业务 Agent 角色与业务工具实现；交易技能 YAML 与默认技能集；行情/数据源、ORM、业务持久化；业务配置管理。 |

**契约定义原则**

- 服务内部继续沿用现有端口名（`GenerationBackend`、`GenerationBackendFactoryPort`、`GenerationRuntimePort`、`AgentLLMPort` 等），不制造平行命名。
- 跨服务公开契约的唯一真源是 `agent_service.contracts`，包含：生成请求/结果 DTO、流式事件、工具调用与结果、usage/费用摘要、结构化错误码、`contract_version`，以及能力声明（`GenerationCapabilities` / `AgentCapabilities`：stream、tools、vision、thinking 等）。
- `analysis-service` 的 application 直接依赖公开契约中的 `Protocol` 与 DTO，不重新定义同名端口；`analysis-service/src/infrastructure/agent_client/` 只负责把公开契约映射为本地调用或 HTTP/SSE 调用。若某用例确实只需要更窄接口，允许在 `analysis-service` 自己包内定义窄端口，但适配器必须落到公开契约上，不得自造第二套协议。
- 本地/远程共用同一套 DTO 与流式事件 schema。启动时通过公开元信息/握手校验 `contract_version` 与能力声明；本地模式视为全能力，远程模式按能力声明降级，不允许字段在远程实现里静默缺失。

**契约一：AI 调用契约（`analysis-service → agent-service`）**

- 公开面包含生成（文本/视觉、后端能力、错误码）、Agent 会话（对话、深度研究、流式、取消）以及管理面（模型目录、渠道/后端状态与探测、LLM 用量查询）。
- `analysis-service` 只在 `src/infrastructure/agent_client/` 实现两种适配：本地模式直接委托嵌入的 `agent_service` 公开 API；远程模式通过 HTTP/SSE 调用 `agent-service`，并负责服务间鉴权、超时、重试与错误码原样穿透。
- 现有分析入口（`application/analysis/analyzer.py`、`market_analyzer.py`、`market_review.py`、`image_stock_extractor.py`）必须经该契约，不得直接 import `litellm`、具体供应商 SDK 或 `agent_service` 私有模块。
- 鉴权、重试与降级约定：
  - 远程模式使用服务间共享 token（环境变量配置，如 `AGENT_SERVICE_TOKEN`），由 `analysis-service` 请求携带；内部工具回调端点使用同一套服务 token 校验，不依赖用户登录 Cookie。
  - 传输层只对网络瞬断/超时类错误做有限重试；生成请求必须由调用方提供 `request_id` 作为幂等键，**不自动重试非幂等生成**（避免重复思考与重复计费）；流式请求支持透传取消。
  - 远程模式下 `agent-service` 不可用时明确失败并返回结构化错误，**不静默回退本地**（远程部署环境可能未安装本地库）；是否允许显式配置降级另立项决策。

**契约二：业务能力契约（`agent-service → analysis-service`）**

- 业务工具与数据访问由 `analysis-service` 实现，工具元信息（名称、描述、参数 JSON Schema、超时、是否只读）作为注册数据交给 `agent-service` 的工具注册表：
  - 本地模式：`analysis-service` 的 bootstrap 启动时一次性注入工具实现与数据端口，并在每次构造 Agent 运行时传入；库内部不依赖模块级全局单例，确保多会话并发互不干扰。
  - 远程模式：`agent-service` 按工具执行回调协议调用 `analysis-service` 暴露的内部工具端点（如 `POST /internal/agent/tools/{name}/execute`），携带服务 token；幂等键为 `request_id + tool_call_id`，超时按工具声明，返回结构化错误码；单步工具失败只影响该步，不吞成空成功。
- `agent-service` 内不得出现股票业务提示词、交易领域常量、`src.*`、`data_provider`、ORM、`templates`、`strategies` 依赖；其运行所需的股票范围、行情、持仓、搜索与历史数据均经宿主端口获得。
- MCP 首期只做客户端（连接外部 MCP 工具），不做 MCP 服务端：
  - MCP server 配置由宿主以配置形式提供；凭据只存 `agent-service` 配置，不传回业务服务。
  - 本地 stdio 启动外部进程默认关闭，需显式配置开启；HTTP/SSE 类型 server 可直接配置。
  - 工具名统一前缀 `mcp.<server>.<tool>` 防冲突；声明超时与结果大小上限，失败返回结构化错误。
  - 现有 Codex 后端继续维持禁用外部 MCP 的原有行为，与新增 MCP 客户端策略相互独立。

**契约三：Web/API 归属与兼容策略**

- 迁移期前端（`apps/hrs-web`/桌面端）与 Java 等外部调用方的接口地址不变，继续对接 `analysis-service`：`/api/v1/agent/*`（含 SSE 流与 `POST /chat/stream/{request_id}/cancel`）、`/api/v1/system_config/*` 中 LLM 相关部分、`/api/v1/usage/*` 中 LLM 用量部分。
- `analysis-service` 保留上述原 URL 做**兼容代理**：本地模式委托嵌入库，远程模式转发到 `agent-service`，代理层只做透传、不含 AI 逻辑。`system_config.py` 中业务配置项仍由 `analysis-service` 自己处理；业务用量不在此列。
- LLM 渠道/模型/后端配置、渠道探测、模型与后端状态、LLM 用量查询的实现与 API 归 `agent-service`；`analysis-service` 的对应端点仅做兼容代理。
- 是否让网关或前端直连 `agent-service` 属于后续事项，须先补齐前端登录态到服务 token 的转换、网关路由与鉴权方案后再评估，不在当前迁移中实施。

**共享与数据边界**

| 数据 | 归属方 | 本地模式存储 | 远程模式存储 | 关联方式 |
| --- | --- | --- | --- | --- |
| 会话消息/会话摘要、provider 轨迹、LLM 用量原始记录 | `agent-service` 语义 | `analysis-service` 通过端口注入既有 SQLite 仓储与现有表 | `agent-service` 独立存储配置 | 生成请求携带 `trace_id` / `task_id` / `business_ref`，响应返回 usage/费用摘要；`analysis-service` 只保存摘要与 `trace_id` 引用 |
| 分析历史、报告、决策信号、持仓、业务记录 | `analysis-service` | `analysis-service` SQLite | `analysis-service` SQLite | 记录 `trace_id` 与本次模型/用量摘要，用于报告展示与业务用量页 |

- 两服务只共享契约与纯 DTO（端口 `Protocol`、错误码、wire 模型），不共享 ORM 模型、业务实体、配置文件或数据库迁移链；**不做跨库 JOIN**，不假设跨库事务。
- `analysis-service` 不重复保存原始 LLM 用量；历史数据迁移/归档策略在阶段 3 确定（见第七、八节）。
- 会话列表与消息接口语义归 `agent-service`，对外经 `analysis-service` 的兼容代理提供。
- 配置各自独立：
  - `agent-service`：LLM 渠道/协议/模型路由、`AGENT_BACKEND`、思考/推理参数、超时重试、provider cache、用量保留策略、MCP 配置。
  - `analysis-service`：业务配置（通知、数据源、调度、业务模型等）以及 `AGENT_SERVICE_MODE`（local/remote）、`AGENT_SERVICE_URL`、`AGENT_SERVICE_TOKEN`、接入超时等。
  - 迁移期双方配置加载器可继续读取旧 `.env` 中的对应键名，但每个键只由归属方写入、不双写；兼容读取的收尾见第八节。
- 密钥与可观测边界：LLM API key、渠道凭据只存在 `agent-service`，日志与 DTO 不出现明文；跨服务请求统一携带 `request_id` 并透传业务 `task_id`；`agent-service` 负责模型侧日志脱敏、审计 HMAC、provider trace 写入；`analysis-service` 只记录业务 ID 与摘要。

<a id="sec-3"></a>

## 四、分层职责与依赖

调用方向（箭头 = 谁发起请求）：

```text
AI 调用    analysis-service ──▶ agent-service
           远程：HTTP/SSE 调公开契约；本地：同进程调用 agent_service 公开 API
工具执行    agent-service ──▶ analysis-service（业务工具）
           远程：工具回调端点；本地：analysis 启动时注入工具函数
```

两个服务内部各自沿用五层结构：

```text
HTTP / CLI / Bot → Application → Domain
                       │
                       └─ 声明用例端口 ← Infrastructure 实现
                                               └─ 行情适配调用 data_provider（仅 analysis-service）
Bootstrap 装配用例与适配器；Config 提供运行配置。
```

`agent-service` 的 `contracts/` 是跨服务公开边界（纯 `Protocol`/DTO/错误码/版本声明，零 IO），不属于五层内部实现；内部端口可以引用或组合它，但公开契约不得反向依赖内部适配器。

| 位置 | 职责与边界 |
| --- | --- |
| `api/`、`bot/`、入口脚本 | 接收输入、处理传输协议、调用用例、映射结果。`agent-service` 暴露 AI 协议与管理面端点；`analysis-service` 保留业务端点、Bot 与 CLI，通过 `agent_client` 调用 AI 契约，并保留 `agent`、LLM 相关 `system_config`/`usage` 的兼容代理。业务端点和 Bot 命令不直接查库、取行情、调用供应商 SDK。 |
| `src/domain/` | 纯规则与值对象。`agent-service` 放渠道协议、路由规则、wire 模型、思考参数、通用工具/技能规则；`analysis-service` 放股票业务概念、指标与纯计算。两服务均禁止依赖 FastAPI、ORM、配置、应用层或外部 I/O。 |
| `src/application/` | 用例、编排、任务和持久化意图。`agent-service` 覆盖生成网关、Agent 编排、工具、技能、MCP 用例与内部端口；`analysis-service` 覆盖业务用例与 AI 契约消费。不得直接导入具体适配器、`data_provider`、ORM 或 HTTP 驱动。 |
| `src/infrastructure/` | 实现端口：`agent-service` 放 litellm/本地 CLI/vision 后端、连接与凭证、provider cache、用量归一、Codex 传输、MCP 传输；`analysis-service` 放业务仓储、行情适配、通知、报告渲染、搜索、外部 SDK，以及 `agent_client` 的本地/远程适配。均不依赖 API 或 Bot 驱动。 |
| `src/bootstrap/` | 各自组装端口、服务及生命周期；共用显式的 `build_*()`、`configure_*()` 入口，不在导入时启动任务、连接外部服务或初始化数据库。本地嵌入模式由 `analysis-service` 的 bootstrap 注入配置、仓储、业务工具与技能目录。 |
| `src/config/` | 各自配置定义、加载和校验；配置层只向本服务 domain 依赖其他业务层，现有共享工具例外按架构基线保留。两服务配置互不 import。 |
| `data_provider/` | 仅存在于 `analysis-service`，行情与数据源接入边界。`agent-service` 不直接引入，所需行情/历史数据经工具数据端口由宿主提供。 |

【强制】沿用 [架构检查脚本](../../scripts/check_architecture.py)及现有基线并扩展到两个工程根；存量例外不可作为新增反向依赖的先例。新增跨服务反向依赖规则：`agent_service` 禁止 import `analysis-service` 的 `src.*`、`data_provider`；`analysis-service` 禁止 import `litellm`/供应商 SDK 与 `agent_service` 内部模块（仅公开契约与公开 API 入口例外）。端口就近放在用例所属业务包，不设集中 `application/ports/`，也不为每个函数增加一层转发。

国家字典用例通过应用层的仓储契约和取数函数接收依赖，由 `src/bootstrap/system_dict.py` 注入现有 SQLite 仓储和国家数据源。端点通过 FastAPI 依赖注入使用该用例。

<a id="sec-4"></a>

## 五、文件放置与命名

下表「文件位置」相对对应服务工程根（`python/agent-service/` 或 `python/analysis-service/`），「示例」相对仓库根目录。

| 文件位置 | 示例 | 文件应包含 |
| --- | --- | --- |
| `api/v1/endpoints/<能力>.py`、`api/v1/schemas/<能力>.py` | `agent-service/api/v1/endpoints/generation.py`、`analysis-service/api/v1/endpoints/kline.py` | 端点注册、输入与结果映射；schema 定义 HTTP 载荷，与 ORM 模型分离。公开路由在各自 `api/v1/router.py` 注册。 |
| `src/agent_service/contracts/`（相对 `agent-service/`） | `agent-service/src/agent_service/contracts/generation.py`、`agent-service/src/agent_service/contracts/agent.py` | 跨服务公开契约唯一真源：`Protocol`、请求/响应 DTO、流式事件、错误码、`contract_version`、能力声明。纯类型定义，无 IO。 |
| `src/domain/<业务域>/` | `agent-service/src/agent_service/domain/generation/`、`analysis-service/src/domain/market/stock_codes.py` | 领域模型、值对象和纯规则。优先用业务概念命名，可按需用 `*_rules.py`。 |
| `src/application/<业务域>/` | `agent-service/src/agent_service/application/generation/ports.py`、`analysis-service/src/application/analysis/pipeline.py` | 用例、编排和用例需要的内部 `Protocol`。已有 `service.py` 可沿用；领域内有多项独立职责时使用 `<能力>_service.py` 或语义更具体的文件名。 |
| `src/infrastructure/generation/`、`src/infrastructure/agent_runtime/`、`src/infrastructure/mcp/` | `agent-service/src/agent_service/infrastructure/generation/litellm_backend.py` | AI 适配器：模型后端、连接与凭证、参数、缓存、工具调用适配、Codex 传输、MCP 传输与用量归一；实现 application 端口，不反向依赖业务。 |
| `src/infrastructure/persistence/` | `analysis-service/src/infrastructure/persistence/models/market_data.py`、`analysis-service/src/infrastructure/persistence/repositories/market_data_repo.py` | 仅 `analysis-service` 持有 ORM 与仓储；仍在 `models/`、`repositories/` 下，沿用邻近 `*_repo.py` 或 `*_repository.py`。会话及兼容升级集中在 `session.py`、`schema_compat.py`。 |
| `src/infrastructure/providers/`、`data_provider/<能力>/` | `analysis-service/src/infrastructure/providers/kline_provider.py`、`analysis-service/data_provider/kline/base.py` | 前者将应用端口适配到数据源能力；后者存能力契约、选源及具体实现。供应商传输或 SDK 包装放 `data_provider/clients/<供应商>/`；归一化或转换用具名文件，如 `transform.py`。 |
| `src/infrastructure/agent_client/` | `analysis-service/src/infrastructure/agent_client/local_adapter.py`、`analysis-service/src/infrastructure/agent_client/http_adapter.py` | `analysis-service` 实现 AI 公开契约的本地库/远程 HTTP 适配；不复制 AI 逻辑。 |
| `src/bootstrap/<能力>.py` | `agent-service/src/agent_service/bootstrap/runtime.py`、`analysis-service/src/bootstrap/quote.py` | 集中组装该能力的服务、端口实现和生命周期。本地嵌入模式下的业务工具与数据端口在 `analysis-service` 侧注入。 |
| `tests/<层或驱动>/` | `agent-service/tests/api/agent/`、`analysis-service/tests/application/quote/` | 各服务独立维护。`test_<能力或行为>.py`；跨真实组件边界的检查放 `integration/` 或相应契约目录；共享样本放 `fixtures/`，可复用辅助放 `support/`；契约测试放 `tests/contract/`。 |

- 【强制】模块和函数用 `snake_case`，类用大驼峰，模块级常量用大写下划线。文件名表达业务用途，避免把新职责放进泛化的 `utils.py`、`common.py`。保留已有命名，不为统一后缀批量改名。
- 【强制】公共复用通过明确的公开接口；跨层不访问以下划线开头的内部成员。跨服务只通过 `agent_service.contracts` 与公开 API。HTTP schema、应用入参和 ORM 模型仅在各自边界使用，不直接把数据库对象暴露为响应。
- 【推荐】按实际职责建文件和目录；优先复用邻近模块，不预建空壳。注释说明业务意图、边界和异常条件，参照[项目代码注释规范](../../.conventions/common/CODE_ANNOTATION.md)。

<a id="sec-5"></a>

## 六、数据源、存储与 Java 接入

- 【强制】K 线、基础信息、代码搜索按能力收口，复用配置驱动的选源、标准化和回退；向调用方提供稳定契约。源支持的市场、周期和字段按能力声明，可回退性按现有规则判定，不把各源差异藏成空成功。其他数据能力按自己的来源和现有策略接入。
- 【强制】StockDB 通过数据源适配器接入，由其进程管理自身数据库。第三方原始响应不因接入就新增落表；沿用已有 TTL、限速和健康冷却。项目明确持久化的日线、分析历史、投组及其他业务记录继续由 `analysis-service` 仓储负责。沿用现有 schema 兼容链，不另建并行迁移机制。
- 【强制】`agent-service` 不直接访问数据库与数据源；会话、provider 轨迹、LLM 用量与业务工具的存储/数据访问通过端口由宿主注入（本地模式复用现有 SQLite 仓储）或独立配置（远程模式），不共享 ORM metadata 与迁移脚本，不做跨库 JOIN。
- 【强制】Java 通过经服务认证的内部 HTTP 接口提交分析和查询结果，不访问 Python 数据表。Java 管登录、数据范围和任务归属，Python 管分析执行、状态和报告。迁移期间保留现有 Python API、CLI 与 Bot 行为；旧的用户业务写入路径须在对应 Java 功能接管且调用方迁离后按项退役。外部调用方默认只对接 `analysis-service`，是否直连 `agent-service` 由后续服务网关决定。
- 【推荐】首期复用现有 Python 任务队列。它在进程内跟踪执行中任务和进度订阅；只有需要跨重启恢复或多实例共同处理时，再持久化任务状态并评估独立 Worker。
- 【推荐】行情链路按 `api/v1/endpoints/kline.py → src/application/quote/service.py → QuoteProviderPort → src/infrastructure/providers/kline_provider.py → data_provider/kline/` 理解，端口实例由 bootstrap 装配。不要将数据源切换规则重复写到端点或 Java 客户端。
- 【推荐】AI 调用链路按 `analysis 业务用例 → agent_service 公开契约 → src/infrastructure/agent_client/ →（本地）agent_service 公开 API 或（远程）agent-service HTTP/SSE → providers/路由` 理解；业务工具回调走反向工具契约，不在业务用例或端点里内联模型调用。

<a id="sec-6"></a>

## 七、迁移与验证

迁移分阶段推进，每阶段保持行为等价，不保留平行实现。阶段内为减少调用方切换阻力允许使用临时重导出 shim（只重导出、不含逻辑），但必须在**该阶段结束前删除**；最终不保留旧源码路径转发入口。过渡兼容做法与后期收尾统一见第八节。

0. **前置交付**：输出字段级配置归属清单（现有 `.env` 各项归属 `agent-service` 或 `analysis-service`）、跨服务公开契约定义草稿、模块级拆分清单（见下方说明）。

   模块级拆分清单：
   - 进 `agent-service`（通用）：`application/agent/skills/{base,scheduler,skill_agent,deliberation}.py`（`deliberation` 意见对象泛化后）、`application/agent/tools/{registry,execution}.py`、`application/agent/{protocols,orchestrator,runner,executor,chat_executor,chat_context,conversation,memory,provider_trace,stream_events,litellm_route_resolution,agent_backend}.py`、`domain/generation/`、`application/generation/`、`infrastructure/generation/`、`infrastructure/agent_runtime/`。
   - 泛化后再进：`AgentOpinion` 改为通用字段（立场、置信度、证据、`metadata`），交易方向映射、狙击点等解释留在 `analysis-service` 适配层。
   - 首期留在 `analysis-service`：`application/agent/agents/{technical,intel,decision,risk,portfolio}_agent.py`、全部业务工具 `application/agent/tools/{analysis,backtest,data,market,search}_tools.py`、`application/agent/skills/{defaults,router,engine,synthesis,aggregator}.py`、`application/agent/strategies/`、`stock_scope.py`、`risk_override.py`、`disagreement.py`、`final_explanation.py`、`runtime_facts.py`、`research.py`、`dashboard_finalizer.py`、`dashboard_payload.py`。其中 `engine/synthesis/aggregator/router/defaults` 待确认可通用化后再二次上移，首期不强行搬。
1. **契约与 AI 库先行**：在 `python/agent-service/` 建立五层骨架、`contracts/` 公开契约与公开 API 出口，把通用 AI 代码迁入；先解决 `llm_adapter.py` 等对 `src.config` 的直接依赖（改为注入配置对象），并把对业务工具、交易技能的 import 剥离为注册/端口注入；完成 `AgentOpinion` 泛化。阶段内旧路径用临时 shim 承接。
2. **业务服务落地**：将现有剩余代码迁入 `python/analysis-service/`（保留 `src` 导入名），新增 `src/infrastructure/agent_client/` 本地适配；业务工具、交易技能 YAML、业务 Prompt 留在业务侧并通过契约注入（本地模式启动时注入并随运行时构造传入，不依赖全局单例）。此阶段仍为单进程，跑通全部离线测试证明与迁移前等价，删除本阶段 shim。
3. **服务化切换**：在 `agent-service` 增加 FastAPI/SSE 外壳、管理面端点（`config.py`、`usage.py`）与 `agent_client` 远程实现；补服务间 token 鉴权、传输层有限重试、`request_id` 幂等、取消透传、结构化错误码穿透与显式失败降级策略；拆分 LLM 配置与 Agent 接入配置；将 `analysis-service` 的 `/api/v1/agent/*`、LLM 相关 `system_config`/`usage` 端点改为兼容代理；契约测试同时覆盖本地与远程实现。
4. **兼容收尾与流水线同步**：删除临时 shim 与旧 `.env` 兼容读取（按第八节清单逐项完成）；桌面端默认以“内嵌 `agent_service` 库 + `analysis-service` 主进程”保持单进程 PyInstaller 产物（两包名不冲突）；远程服务模式按需增加 Docker 双镜像/双进程编排与健康检查。同批更新本地启动、测试配置、架构扫描根目录与基线（`scripts/check_architecture.py` 扫描根覆盖两个工程根并加跨服务规则）、`scripts/ci_gate.sh` 的语法/架构/flake8/pytest 范围、GitHub Actions 的路径过滤与依赖安装、股票索引、PyInstaller 入口及模板与静态资源解析。

测试归属与验证：

- AI 相关测试随代码迁到 `agent-service/tests/`（含 `support/stubs/litellm_stub.py` 等 AI 测试桩）；业务测试留在 `analysis-service/tests/`；`tests/tooling` 的文档与工作流校验测试按目标路径调整；共享辅助不跨服务共用文件，各自保留最小副本。
- 契约测试：对 `agent_client` 的本地实现与远程实现跑同一组用例（远程使用进程内 ASGI 客户端，不依赖真实网络，可进离线 CI）；`agent-service` 侧对 HTTP schema 与流式事件做 schema 校验；契约测试为 CI 必跑项。
- 代码、测试和工具须区分 Git 仓库根、各服务工程根与运行数据位置：仓库工具从 Git 根定位，Python 包及其资源从对应工程根定位，配置和数据从启动环境定位。运行数据目录从部署配置解析，既有数据库、报告和密钥不随源码移动。迁移后验证旧数据库可读、设置保存和重启均使用预期配置文件。具体步骤见 [工程架构实施计划的 P1](engineering_architecture_plan.md#sec-3)。
- 从仓库根目录运行 `python scripts/check_architecture.py --check` 和 `./scripts/ci_gate.sh`，并分别执行两个服务工程根下的 `python -m pytest -m "not network"`；验收还覆盖 CLI、FastAPI、定时分析、Bot、Docker 和 Electron 安装包，以及本地嵌入与远程调用两种 AI 契约实现的等价性（含流式、取消、超时、工具回调与错误码）；涉及数据源时先覆盖超时、回退与字段契约，联网 smoke 与离线验收分别记录。

<a id="sec-compat"></a>

## 八、过渡兼容与后期收敛

以下过渡做法只用于降低迁移期切换成本，均需明确归属方和删除/收尾条件；不得长期保留两套真源。

| 过渡做法 | 目的 | 使用时段 | 后期必须完成的工作 |
| --- | --- | --- | --- |
| 旧源码路径临时重导出 shim | 避免阶段内同时改全部调用方 | 阶段 1～2 | 每阶段结束前删除对应 shim；全量检查旧导入路径清零；`check_architecture.py` 禁止新增 shim 依赖；删除前跑该阶段离线测试与契约测试。 |
| `analysis-service` 保留 `/api/v1/agent/*`、LLM 相关 `system_config`/`usage` 的兼容代理 | 前端、桌面端、Java 零改动，沿用登录态 | 阶段 2～4，可能长期保留 | 明确代理层只做透传、不含 AI 逻辑；若后续改为网关/前端直连 `agent-service`，需先完成登录态到服务 token 的转换、网关路由与鉴权、前端 API 地址切换、旧代理下线并登记废弃，下线前用日志/埋点确认无调用。 |
| 迁移期兼容读取旧 `.env` 键 | 减少一次性配置迁移成本 | 阶段 1～3 | 阶段 4 前按字段归属清单拆分配置（`agent-service` 持 LLM/Agent/MCP 配置，`analysis-service` 持业务配置与接入配置）；补充配置迁移指引/脚本；删除兼容读取代码与相关测试，确保每个键只有归属方写入。 |
| 本地嵌入默认、远程可切换 | 保持桌面端单进程体验，同时支持服务化 | 长期保留（两种模式均为正式形态） | 两种模式都必须跑同一套契约测试；补充远程模式部署文档、健康检查、服务 token 轮换与统一可观测；确认无“仅本地/仅远程”的隐式业务分支。 |
| `engine/synthesis/aggregator/router/defaults`、交易策略首期留 `analysis-service` | 避免把交易业务语义塞进 AI 服务 | 阶段 1～2 | 后续逐项评估：先把 `AgentOpinion` 与交易方向/狙击点等语义拆开，抽象通用策略聚合/路由接口并补契约测试，再决定是否迁入 `agent-service`；未确认前保持原位，避免平行实现。 |
| 交易 Agent 与 `AgentOpinion` 解耦 | 让编排协议不含股票词汇 | 阶段 1 提出，阶段 2 前完成 | 交易字段映射与解释迁回 `analysis-service` 适配层；确认策略与业务测试通过后，删除对旧交易字段的直接依赖及兼容分支。 |
| MCP 客户端 stdio 默认关闭 | 桌面端安全边界 | 持续 | 如需开放本地 stdio，须提供显式配置开关、命令白名单与安全评估；MCP 服务端、远程 OAuth 等能力另行立项；Codex 后端禁用外部 MCP 的策略若调整需同步文档与测试。 |
| `analysis-service` 停止保存原始 LLM 用量 | 避免双份用量真源 | 阶段 3 完成 | 确认报告与用量页面改读摘要、`trace_id`；制定历史用量数据迁移或归档方案（旧表只读/迁入 `agent-service` 独立库）；删除 `analysis-service` 侧重复写入与旧查询逻辑，补数据一致性测试。 |
| 远程不可用时不自动回退本地 | 避免隐性行为和双份计费 | 阶段 3 起 | 若未来需要“远程失败降级本地”，单独立项：明确开关、审计日志、模型/配置一致性校验与降级范围，不在过渡期隐式实现。 |

收敛验收口径：旧 shim 与兼容读取代码删除后全量测试与契约测试通过；代理层无业务/AI 逻辑；配置无重复写入；架构检查器覆盖两个工程根且无新增跨服务反向依赖；文档与 `CHANGELOG` 同步更新。

<a id="sec-prep"></a>

## 九、实施前置准备清单（阶段 0）

本节是进入第七节阶段 1 之前的硬前置：下列交付物产出并确认前不动业务代码。标注「现状」的条目不替代实施时的复核，产出物统一落库到 `documents/engineering/` 或对应契约/门禁文件。

### 9.1 设计前置物

1. **API 与页面接口归属矩阵**（【强制】）
   - 盘点 `python/api/v1/router.py` 当前挂载的全部端点（现状 23 组路由）与前端调用点（`apps/hrs-web/src/api/` 含 `agent/agent.ts`、`user/usage.ts` 及 system_config 调用），逐项标注：归属服务（`agent-service` / `analysis-service` / 兼容代理）、现有调用方、是否 SSE/流式/取消、鉴权要求。
   - 重点盘点 `python/api/v1/endpoints/system_config.py`（现状 17 个路由，混合 LLM 渠道配置与业务配置，含 schema、保存、导入导出、校验、探测、版本冲突）：产出字段级归属表、schema 响应策略、保存/导入导出的失败处理方式。
   - 重点盘点 `python/api/v1/endpoints/agent.py` 中与业务交易内容相关的端点（如 `/strategies`）：明确留 `analysis-service` 自有还是走代理。
   - 输出：API 归属矩阵（新建 `documents/engineering/ai_service_api_ownership.md` 或本文件附录）。

2. **跨服务公开契约字段级定义**（【强制】）
   - 产出 `agent_service.contracts` 的字段级定义：生成请求/结果、流式事件、Agent 会话请求与事件、工具调用与结果、usage/费用摘要、错误码枚举、`contract_version`、能力声明。
   - 补齐具体协议：视觉生成的图片传输格式、单张/总量大小上限与超时；工具回调 `POST /internal/agent/tools/{name}/execute` 请求/响应结构；`ToolProvider` Python 接口与本地注入入口签名；流式事件类型、顺序、心跳与终止语义。
   - 输出：契约文档 + 最小 Protocol/DTO 草案。

3. **配置字段级归属清单与 `.env` 布局**（【强制】）
   - 按现状 `python/src/config/settings.py`（3265 行）、`config/registry.py`、`config/field_definitions.py`、`.env.example` 逐项标注归属（`agent-service` / `analysis-service` / 接入配置）。
   - 列出 `llm_channels` 的业务侧消费者（现状至少含 `bot/commands/status.py`、`application/runtime/agent_model.py`、`application/runtime/generation_backend_status.py`、`infrastructure/providers/hrs_alphasift_bridge.py` 及对应测试）及改造方式：改走管理面 API 或响应 DTO，不得继续读 LLM 配置文件。
   - 明确 `.env` 物理布局（见 9.6 第 4 条）、配置与运行数据的路径解析（各服务工程根/启动环境）、旧键兼容读取的期限与删除条件。

4. **模块级拆分清单与泛化设计**（【强制】）
   - 把第七节三档清单落到具体文件/函数/测试；明确 `engine/synthesis/aggregator/router/defaults` 首期留 `analysis-service`。
   - 设计 `AgentOpinion` 泛化字段（立场、置信度、证据、`metadata`）及交易方向、狙击点等字段在 `analysis-service` 适配层的映射与测试对照。
   - 技能目录注入：现状 `application/agent/skills/base.py` 以 `Path(__file__).resolve().parents[5] / "strategies"` 硬编码内置技能目录，迁移会失效；需改为宿主通过配置注入内置/自定义技能目录及加载优先级。

5. **数据表与关联字段方案**（【强制】）
   - 盘点现状 `python/src/infrastructure/persistence/models/agent.py`（`conversation_messages`、`conversation_summaries`、`agent_provider_turns`、`llm_usage`）、`llm_usage_repo.py`、`conversation_repo.py` 的字段。
   - 定义 `trace_id`、`task_id`、`business_ref` 的落库位置（新增列或关联表）与 schema 兼容升级方式（沿用既有 `schema_compat.py` 链）。
   - 明确本地/远程模式切换后历史会话与用量的可见性及迁移/归档策略（见 9.6 第 3 条）。

### 9.2 安全与运行基础设施

6. **服务间认证**：现状 `python/src/auth.py` 仅管理员密码 + HMAC Cookie 会话，没有内部服务认证。需确定并实现内部服务 token：配置名（如 `AGENT_SERVICE_TOKEN`）、请求头格式、生成与轮换、中间件对 `/internal/*` 的校验/放行规则、本地模式是否强制校验、测试覆盖。
7. **可观测与请求关联**：确定 `request_id` 生成与透传头、日志关联字段与脱敏边界、provider trace 与业务日志关联方式、健康检查/就绪探针端点。
8. **运行参数默认值**：确定连接/生成/流式空闲/工具超时、重试次数与退避、请求体与图片大小上限、取消传播协议、统一结构化错误响应格式。

### 9.3 构建、依赖、门禁与打包

9. **工程元数据与依赖拆分**：现状 `python/pyproject.toml` 仅有 black/isort/bandit 配置（无构建元数据），`python/setup.cfg` 的 pytest 使用 `pythonpath = . ..`。需为两个服务建独立 `pyproject.toml`（构建元数据、依赖、入口脚本）、拆分 `requirements`（`litellm`/供应商 SDK 仅进 `agent-service`）、公共依赖版本单一来源、本地嵌入模式下 `agent_service` 的安装/版本方式（editable 或 wheel/路径依赖）。
10. **门禁与流水线先行改造**：现状 `scripts/check_architecture.py` 只支持 `--root python` 且扫描根固定 `api/bot/src/data_provider`；`scripts/ci_gate.sh` 的 `syntax_check` 写死文件、flake8 与 pytest 固定 `python`；`.github/workflows/ci.yml` 的 paths-filter 仅 `python/**`；`docker/Dockerfile` 为逐目录白名单 COPY；PyInstaller 脚本按 `python/` 收集。阶段 0 先让门禁/脚本/工作流支持双工程根或给出可回退的过渡规则；确定 Docker 与桌面打包对 `agent_service` 的收集方式（非 editable 安装或显式 `--paths`）。
11. **测试拆分与契约测试基线**：现状 430 个测试文件、AI 相关约 129 个；盘点 `tests/support/`（`paths.py`、`stubs/litellm_stub.py`）与 `tests/tooling/` 的归属；记录迁移前离线用例基线数量；搭建进程内 ASGI 契约测试 harness（本地/远程适配器跑同一套用例）；确定两个服务的 CI 测试命令与耗时预算。

### 9.4 文档与治理同步

12. 实施时同步更新：`documents/engineering/engineering_architecture.md` 索引说明、`engineering_architecture_plan.md`（补双服务拆分阶段、验收与回滚）、`documents/framework/` 相关引用、`docs/settings-help.md` 等配置字段说明；目录落地后更新 `AGENTS.md` 目录边界；用户可见变化补 `documents/CHANGELOG.md`。

### 9.5 阶段 0 出口标准

- 9.1 的五份清单/设计经过确认并落库；
- 9.2～9.4 的工具、脚本、门禁改造可独立验收，不依赖业务代码迁移；
- 离线测试基线数量已记录，契约测试 harness 能在双服务空骨架上跑通；
- 9.6 待拍板事项全部给出结论。

### 9.6 待拍板事项（含建议默认）

| 序号 | 事项 | 建议默认 | 备选 |
| --- | --- | --- | --- |
| 1 | `system_config` 合并 schema 与跨服务部分保存失败处理 | schema 由 `analysis-service` 合并返回（标注字段归属服务）；保存按服务拆分提交，失败返回归属方错误明细、不回滚对方已成功部分，前端按字段归属明示 | 改前端拆分两个配置区域与接口（需前端改动，阶段 3 不做） |
| 2 | 视觉生成图片跨服务传输格式与上限 | 采用 base64 JSON 或 multipart，设单张与总量上限及独立超时，图像不落盘持久化 | 文件上传 + 临时对象存储（仅远程模式，复杂度更高） |
| 3 | 远程模式历史会话/用量数据迁移 | 提供一次性迁移脚本把旧会话、摘要、轨迹、用量迁入 `agent-service` 独立库，`analysis-service` 旧表转只读，不长期双写 | 旧数据留在 `analysis-service`，远程模式不提供历史会话（需产品确认） |
| 4 | `.env` 物理布局 | 迁移期继续一份共享 `.env`，按字段归属清单分读写；阶段 4 再评估是否拆成各服务独立 `.env` | 阶段 1 即拆分 `.env.agent` / `.env.analysis`（配置迁移成本更高） |
