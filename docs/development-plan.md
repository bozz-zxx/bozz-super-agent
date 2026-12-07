# 开发计划

按阶段交付可运行的版本。前一阶段的验收通过后，才进入下一阶段。

## Phase 1：项目基础设施

状态：已完成。2026-12-07 通过 `npm test` 和 `npm run test:ipc`。本机没有可用的系统密钥环时，API Key 会拒绝写入而不是改成明文。

范围：

- Electron + Next.js 静态导出 + React + TypeScript。
- Preload 白名单 IPC，Main 进程校验参数和来源。
- SQLite、Drizzle schema、启动迁移、FTS5 索引、向量序列化。
- 设置读写，以及 API Key 的系统安全存储。
- 基础工作台：侧栏、统一输入框、Session / Agent 空状态、设置页。
- electron-builder 基础配置。

验收：

- 应用能在本地启动。
- 页面通过 IPC 调用 Main。
- 页面能读写 SQLite，密钥不以明文落盘。
- 渲染进程不能使用 Node.js。

验证命令：

```bash
npm test
npm run test:ipc
```

## Phase 2：Agent 管理

状态：未开始。

范围：Agent 数据、CLI 路径、安装与版本检测、启用状态、管理页面。

验收：本机安装了 Claude Code、Codex 或 OpenCode 时，界面能显示检测结果；未安装时显示缺失，而不是假装可用。

## Phase 3：Adapter 接入

状态：未开始。

范围：统一 Adapter 接口，先完整接入一个最容易验证的 CLI。包含创建会话、恢复会话、执行、流式输出、最终回答、错误和终止。

验收：从桌面应用向本地 CLI 发送任务，界面能看到实时输出和最终回答。不支持的能力必须明示。

## Phase 4：Session 管理

状态：未开始。

范围：Session 生命周期、串行队列、多 Session 并行、列表页面。

验收：

- 同一 Session 连续任务能保留 CLI 上下文，且不会并发写同一个会话。
- 两个 Session 可以同时执行，上下文互不影响。

## Phase 5：Router

状态：未开始。

范围：任务分类、FTS5 与向量检索、LLM 路由、复用或新建、路由记录。

验收：

- 新任务会选择 Agent 并创建 Session。
- 明显相关的后续任务复用原来的 Session。
- 业务目标不同的新任务即使技术关键词相同，也创建新 Session。

## Phase 6：Summary Service

状态：未开始。

范围：轮次摘要、Session 摘要、向量更新、失败任务摘要。

验收：多轮执行后数据库保留每轮摘要，并更新 Session 总摘要。下一轮路由能靠这些摘要检索。

## Phase 7：完整 UI 与打包

状态：未开始。

范围：实时执行状态、路由原因、Session 操作、Agent 操作、API 连通性测试、错误提示、Windows 安装包。

验收：从安装、配置 API、检测 CLI、提交任务、自动路由、执行、更新摘要的整条路径可以跑通。

## 不在 MVP 内

- Planner 和多 Agent 协作。
- Agent 互调、Worker 嵌套。
- 长期记忆 RAG、自定义工作流、定时任务。
- 云端调度、多用户、团队协作、Agent 市场。
- 可视化工作流编辑器。
- 接管 CLI 的原始对话历史。

## 场景验收

这些场景在 Phase 5 至 Phase 7 才全部闭合。实现时按这个标准检查，不提前用假数据代替。

- 场景 A：研究 Next.js 缓存机制。新建 Session，实时输出，保存摘要。
- 场景 B：继续刚才的缓存研究。复用原 Session 和原 CLI 会话。
- 场景 C：设计一个不同业务目标的 Spring Boot 模块。不能只因技术关键词相同就复用。
- 场景 D：两个不同任务并行，上下文不串。
- 场景 E：同一任务连续提交。第二个任务排队，并使用完整 CLI 历史。
