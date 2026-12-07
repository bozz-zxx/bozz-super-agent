# Agent Router 架构

本文记录已经确定的系统边界。Phase 1 只实现启动、安全 IPC 和本地数据库。路由、CLI Adapter、Session 队列和摘要生成仍按开发计划在后续阶段实现，不在这里提前写成可调用代码。

## 目标与边界

用户只面对一个输入框。Router 决定使用哪个 Agent，以及复用哪个 Session 或新建 Session。用户不需要理解 Claude Code、Codex CLI、OpenCode 各自的会话机制。

MVP 是单层 Router + Worker：

- Router 只做判断，不执行任务，不拆分任务。
- Session Manager 负责创建、恢复、排队和生命周期。
- Agent Adapter 封装某一个 CLI，不能把一种 CLI 的参数当成通用实现。
- 完整对话历史仍由各个 CLI 自己保存。本系统只保存本轮输入、必要回答、轮次摘要、Session 摘要和路由决定。

明确不做的能力见 `docs/development-plan.md`。新增 CLI 时只增加 Adapter，不修改 Router 和 Session Manager 的核心接口。

## 进程模型

```
Renderer (Next.js 静态页面)
    |  contextBridge 白名单
    v
Preload
    |  ipcRenderer.invoke
    v
Electron Main
    |-- Router
    |-- Session Manager
    |-- Agent Manager / Adapters
    |-- Process Manager
    |-- Summary Service
    |-- LLM Provider
    |-- Database
```

Renderer 不能访问 Node.js，也不能执行 Shell。窗口配置固定为：

- `contextIsolation: true`
- `nodeIntegration: false`
- `sandbox: true`
- 禁止新窗口，拦截非本应用来源的导航

Preload 被打包成单个 CommonJS 文件，只允许 `require("electron")`。参数在 Preload 和 Main 各校验一次。Main 还会核对发送方来源，只接受 `app://local` 或开发服务器源。

开发时 Renderer 来自 `next dev`（`http://127.0.0.1:3210`）。打包和验收时使用 Next.js 静态导出，由 Main 通过特权协议 `app://local` 提供 `src/renderer/out`。页面内部用客户端状态切换「新任务 / Session / Agent / 设置」，避免在 `file://` 上依赖 Next 服务端路由。

## 模块职责

| 模块 | 职责 | 当前状态 |
| --- | --- | --- |
| Router | 任务分类、候选 Session 检索、结构化路由决定 | 尚未实现 |
| Session Manager | 创建、恢复、状态、同一 Session 串行队列、不同 Session 并行 | 尚未实现 |
| Agent Manager | Agent 配置与 CLI 检测 | 尚未实现 |
| Adapter | 各 CLI 的检测、会话、执行、流式输出、终止 | 尚未实现 |
| Process Manager | 跟踪并终止子进程，应用退出时清理 | 已实现基础能力 |
| Summary Service | 轮次摘要和 Session 摘要 | 尚未实现 |
| LLM Provider | OpenAI-compatible Chat 与 Embedding | 尚未实现 |
| Database | Schema、迁移、设置、全文索引、向量序列化 | 已实现 |

Router 不持有 CLI 进程。Session Manager 不依赖某一个 CLI 的参数格式。Adapter 如果缺少某种能力，必须返回不支持，不能用摘要拼接假装恢复了原始会话。

## 数据流

目标数据流：

1. 用户在统一输入框提交任务。
2. Router 读取启用的 Agent、默认 Agent 和任务文本。
3. Session Retriever 用 FTS5 和向量余弦相似度找出少量可复用候选。正在运行的 Session 可以出现在候选中，但不能并发进入同一个 Session。
4. Router LLM 输出严格 JSON：`agent_id`、`action`（`reuse` 或 `create`）、`session_id`、`task_type`、`reason`。
5. 校验失败时有限次重试；仍失败则保守新建 Session。
6. Session Manager 调用对应 Adapter 创建或恢复外部会话，并把任务放入该 Session 的串行队列。
7. 执行事件流：`execution_started`、`stdout`、`stderr`、`tool_activity`、`execution_completed` 或 `execution_failed`。
8. 从输出中区分最终回答、工具事件、CLI 日志和错误。摘要服务只使用用户输入和最终回答。
9. 写入轮次摘要、更新 Session 摘要与向量，并把结果送回界面。

Phase 1 已接通的数据流：

1. Renderer 调用 `window.agentRouter`。
2. Main 校验参数和来源。
3. 公开配置写入 `settings`。API Key 只经系统安全存储加密后写入。
4. 健康检查读回迁移版本和业务表。

## 数据模型

SQLite 文件位于 `app.getPath('userData')/data/agent-router.sqlite`。开发模式使用独立目录 `agent-router-dev`，避免和正式数据混在一起。

表：

- `agents`：`claude_code`、`codex`、`opencode`。`capabilities` 是 JSON 文本。
- `agent_sessions`：内部 `id` 与 CLI 的 `external_session_id` 分开。一个 Agent 对应多个 Session。
- `conversation_summaries`：一轮一条，`(session_id, turn_number)` 唯一。
- `conversations`：统一入口收到的用户请求和路由结果。
- `settings`：非秘密配置，以及已经加密的密钥密文。
- `session_search`、`summary_search`：FTS5 外部内容表，由触发器与原表同步。

Session 状态：`idle`、`running`、`waiting`、`error`、`archived`。应用启动时，上次残留的 `running` 改为 `error`，`waiting` 改回 `idle`。内存队列不会跨进程保留，不能把崩溃前的运行状态永远留在数据库里。

向量以 JSON 数字数组保存在 `embedding` 列。`serializeEmbedding` / `deserializeEmbedding` 是唯一入口。相似度使用应用层余弦公式，不引入独立向量库。FTS5 使用 `unicode61`。写入索引前用 `cjk_fold` 把连续汉字拆成单字，查询侧用 `toFtsQuery` 把「缓存」变成短语 `"缓 存"`。这样双字中文能命中更长的标题，而不依赖至少三个字符的 `trigram`。原文仍留在业务表里。不要对这两张外部内容表执行 FTS `rebuild`，否则索引会按未拆字的原文重建。

删除本地 Session 元数据时，轮次摘要级联删除。这不会删除 CLI 自己的历史。删除 Agent 时如果仍有 Session，数据库拒绝删除。

迁移写在 `src/main/database/migrations/`，启动时执行一次并记入 `schema_migrations`。Drizzle schema 负责类型化查询。FTS 虚拟表和触发器由 SQL 维护，不用 drizzle-kit 生成它们。

## 数据库驱动

使用 Node 自带的 `node:sqlite`。Drizzle 查询走 `sqlite-proxy`，回调里同步执行 SQL。这样不会加载 `better-sqlite3`，也就不必为 Electron 和系统 Node 分别编译原生模块。Electron 45 携带 Node 24，开发测试使用系统 Node 22，二者都编译进了 FTS5。

适配层负责：

- 把布尔值转成 `0` / `1`，把 `undefined` 转成 `null`。
- 按 Drizzle proxy 的约定返回列值数组。
- 打开连接时启用外键、WAL 和 busy timeout。
- 迁移和启动恢复直接使用同步连接，不经过代理。

## 密钥

公开配置（Base URL、模型名、默认 Agent、并发数、主题）可以按白名单明文保存。

`llm.apiKey` 和 `llm.embeddingApiKey` 不走公开配置接口。Main 使用 Electron `safeStorage` 加密，只把 Base64 密文写入 `settings`。Renderer 只能看到「是否已配置」，不能读回原文。安全存储不可用时拒绝写入，不降级成明文。日志会遮盖 `apiKey`、`authorization`、`password`、`secret`、`token` 字段，以及 `sk-`、`Bearer` 文本。

## Session 并发

设计约束，Phase 4 实现：

- 每个 Session 一个串行队列。
- 不同 Session 可以同时执行。
- 一个 Session 失败不阻塞其他 Session。
- 子进程必须能按执行 ID 终止。
- 退出应用时由 Process Manager 结束进程组。POSIX 使用 `detached` 进程组和 `SIGTERM`，Windows 使用 `taskkill /t /f`。
- 不使用 `shell: true`。命令和参数分开传递。

CLI 子进程继承用户环境，以便找到自身配置和登录状态。本应用保存的 API Key 不会写入子进程环境变量。

## 路由规则

设计约束，Phase 5 实现：

- 只有上下文确实相关时才复用 Session。
- 不能因为 Agent 相同或关键词相同就复用。
- 不同项目、不同业务目标默认新建。
- 用户明确要求继续某个任务时优先复用。
- 判断不可靠时新建。
- 不允许把一个 Agent 的 Session 交给另一个 Agent。
- 模型输出必须通过 JSON Schema。无效则有限次重试，然后保守新建。
- 没有启用的 Agent 时，界面要求先完成初始化。

检索只把必要的标题、摘要、状态和时间发给路由模型，不上传用户项目源码。

## 构建

- Main / Preload：esbuild 打包为 CommonJS。
- Renderer：Next.js `output: 'export'`。
- 安装包配置在 `electron-builder.yml`，覆盖 Windows、macOS、Linux。Phase 1 不生成安装包。
- 单元测试由 esbuild 打包后用 Node 测试运行器执行。IPC 验收会启动 Electron，加载静态页面，并在临时用户目录读写数据库。
