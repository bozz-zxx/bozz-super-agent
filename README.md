# Agent Router

跨平台桌面应用。用户在一个输入框里描述任务，后续由 Router 选择本地 Agent，并决定复用已有 Session 还是新建 Session。

当前完成的是 Phase 1：应用壳、安全 IPC、SQLite。还不能检测 CLI，也不能执行任务。

## 运行

要求 Node.js 22.13 或更高版本。

```bash
npm install
npm run dev
```

开发服务器固定使用 `http://127.0.0.1:3210`。修改 Main 或 Preload 后需要重新启动 Electron；Renderer 会热更新。

构建并打开静态页面：

```bash
npm start
```

数据文件：

- 开发：系统应用数据目录下的 `agent-router-dev/data/agent-router.sqlite`
- 正式：`agent-router/data/agent-router.sqlite`

## 验证

```bash
npm test
npm run test:ipc
```

`npm test` 覆盖数据库、全文索引、设置、密钥拒绝明文、进程终止和路径校验。`npm run test:ipc` 会构建页面并启动 Electron，在临时目录里通过真实页面调用 IPC。

## 密钥

LLM API Key 使用 Electron `safeStorage` 加密后保存。系统密钥环不可用时，应用拒绝写入，不会改成明文。界面只显示是否已配置。

## 已知限制

- Claude Code、Codex、OpenCode 都还没有接入。
- 输入框还不能发送任务。
- 路由、Session 队列和摘要服务尚未实现。
- FTS5 使用 `unicode61`。汉字在索引前拆成单字，查询要走 `toFtsQuery`。
- `electron-builder.yml` 已包含 Windows、macOS、Linux 目标，本阶段不生成安装包。
- 主进程改动不会自动重载。

架构和阶段说明见 `docs/architecture.md`、`docs/development-plan.md`。
