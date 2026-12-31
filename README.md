# Dify workflow studio for DeepSeek Harness

纯 dsh 自主生成的仿 Dify 工作流插件。

A Dify-inspired workflow plugin for DeepSeek Harness (DSH). It adds a visual workflow studio in the Web GUI, an agent tool (`dify_workflow`), and a `/dify` session command for building and running DAG workflows.

## Version

Current release: **v1.0.0** (2026-12-31). `package.json` is the source of truth; the host returns the version in the `list` and `catalog` RPC responses, and the studio title bar displays it (for example `Dify 工作流 v1.0.0`).

## Installation

The package is published on npm as [`dsh-dify-workflow`](https://www.npmjs.com/package/dsh-dify-workflow). Install it through the DSH plugin manager, or clone this repository and install the local package directory.

## Features

- **Visual studio** — open it from the **Workflows / 工作流** button in a session header. The studio shows a canvas (center), a node palette and workflow list (left), and a node inspector (right). The window is non-modal, draggable and rendered above every DSH web layer (it portals to `document.body` with a z-index higher than the DSH title/menu bar). Its title bar has a **Fullscreen / 全屏** button: in fullscreen the studio covers the whole window and the OS-drawn caption buttons (minimize/maximize/close) disappear, because those native buttons are always above web content. Esc no longer closes the studio while fullscreen; it exits fullscreen first.
- **Dify-inspired nodes** — `start`, `llm`, `code`, `http-request`, `if-else` and `end`. Start declares typed inputs; If/else branches through named case handles plus `else`; End collects outputs.
- **Run from the studio** — fill JSON inputs, press **Run**, and inspect status, outputs, and the per-node trace. Running needs an active session.
- **Agent access** — the `dify_workflow` tool (`list`, `get`, `validate`, `run`) and the `/dify` command (`list`, `show`, `validate`, `run`) use the same stored workflows.
- **Templates** — `{{inputName}}` / `{{nodeId.field}}` / `{{#nodeId.field#}}` interpolation in prompts, URLs, headers, params, bodies and End outputs.
- **API key repository** — open **API keys** from the studio toolbar to store named API keys (OpenAI-compatible or Anthropic protocol, base URL, key, enabled models). LLM node model choices are populated from the repository key you select; the last entry in the model dropdown, **+ Add model via API**, asks the provider's `/models` endpoint for the new model id and appends it to that key. Keys are masked in the UI and never returned by RPC.
- **Workspace code import** — in a Code node's inspector, click **Import from workspace**, or click **Import code file** in the toolbar to create a new Code node from a file. The picker browses text/code files inside the current session's allowed workspace only; `.git` and `node_modules` are hidden, and files over 512 KB or binary files are rejected.

## Quick start

1. In a session, click **Workflows / 工作流** in the session header.
2. Pick a sample workflow, or press **New**, then add nodes from the palette. Drag a node to move it; click a node to edit it on the right. Drag from an output port to an input port to connect nodes; click an edge to delete it. To reuse a local code file, select a Code node and click **Import from workspace**, or click **Import code file** in the toolbar; choose a file inside the session's allowed workspace.
3. Press **Save**, then open **Run**, enter JSON inputs, and press **Run**. The result and trace appear below.
4. To let the agent use it, ask: “用 dify_workflow 运行工作流 <id>，输入 …”. Or type `/dify run <id> {"name":"DSH"}` in the composer.

## Node reference

| Node | `data` shape | Notes |
| --- | --- | --- |
| `start` | `{variables:[{name,type?,required?,default?,options?}]}` (`type`: `text`, `paragraph`, `number`, `select`, `boolean`) | Entry node; provides inputs. |
| `llm` | `{keyId?,provider?,model?,systemPrompt?,prompt,outputVar?}` | With `keyId`, calls that repository entry's API directly using its saved key (OpenAI-compatible `/chat/completions` or Anthropic `/messages`). Without `keyId`, starts a DSH subagent through `workflowEngine` using the session's provider/model unless overridden. The reply is exposed as `{text}`. |
| `code` | `{code,outputs?,sourceFile?}` | Synchronous JS function body receiving `inputs` and `nodes`; must return an object. Runs in a Node `vm` context with a 5 s sync timeout (an async result is awaited up to 15 s). `sourceFile` records the workspace path after an import. |
| `http-request` | `{method?,url,headers?,params?,body?,timeoutMs?}` | Sent from the DSH host process with `fetch`; 30 s default timeout (clamped to 1 s–300 s). |
| `if-else` | `{cases:[{id,logicalOperator?,conditions:[{variable,operator,value?}]}]}` | Outgoing edges with `sourceHandle` = case id take that branch; `else` is the fallback. |
| `end` | `{outputs:[{name,value}]}` | Collects final outputs. |

Condition operators: `is`, `is_not`, `contains`, `not_contains`, `start_with`, `end_with`, `is_empty`, `is_not_empty`, `gt`, `lt`, `gte`, `lte`, `exists`, `not_exists`.

## Storage and security

- Workflows are stored as JSON at `<DSH profile>/dify-workflows/workflows.json` (created automatically).
- API keys are stored in `<DSH profile>/dify-workflows/repository.json` as plain text — protect the profile directory. RPC responses only expose a mask; a key is sent only to the `baseUrl` configured for that entry.
- LLM nodes with a repository `keyId` call that provider directly from the DSH host; otherwise they use the current session's model provider. HTTP nodes can reach any URL the DSH host can reach; Code nodes run JavaScript with host-process privileges inside a Node `vm` context. **A `vm` context is not a security boundary** — only run workflows you trust.
- Workspace code import reads only files inside the current session's allowed workspace (the session cwd); path traversal, symlink escapes, binary data and files over 512 KB are rejected, and `.git` / `node_modules` are hidden from the picker.
- The studio talks to the host over DSH's authenticated `/api` connection channel (routes under `/api/dify-workflow/...`); no extra network listener is opened.
- No workflow data is sent anywhere unless you configure an LLM or HTTP node that does so.

## Limitations

- DAG only (no cycles); iteration/loop nodes, variables pooling and Dify import/export are not included in this version.
- LLM nodes require a live agent session; the studio and tool cannot run them without one.
- Repository-backed LLM nodes make single-shot chat calls (no streaming, tool calling or reasoning controls).
- Existing workflow ids are preserved; copying is done by saving under a new id.

## Development

- Files: `index.js` (host: tool, `/dify`, RPC), `client.js` (Web GUI studio), `engine.js` (DAG validation/templates/execution), `repository.js` (API key repository and provider chat calls), `workspace.js` (allowed-workspace file listing/reading), `store.js` (profile JSON store).
- The studio uses plain React `createElement` (no build step), and falls back to neutral colors when DSH theme variables are absent.
- Host tests: `node test/engine.test.mjs`, `node test/repository.test.mjs`, `node test/rpc.test.mjs` and `node test/workspace.test.mjs` (Node 22+, ESM).

---

# 中文说明

这是一个参考 Dify 的 DeepSeek Harness 工作流插件，提供可视化工作流工作室、智能体工具 `dify_workflow` 和会话命令 `/dify`。

## 版本

当前版本：**v1.0.0**（2026-12-31）。版本号以 `package.json` 为准，宿主在 `list`、`catalog` RPC 响应中返回，工作室标题栏会显示（例如 `Dify 工作流 v1.0.0`）。

## 安装

本插件已发布到 npm：[`dsh-dify-workflow`](https://www.npmjs.com/package/dsh-dify-workflow)。可通过 DSH 插件管理器安装，或克隆本仓库后直接安装本地包目录。

## 快速上手

1. 在会话顶部点击 **工作流** 打开工作室。工作室是一个非模态的浮动窗口，不会遮挡或锁住主界面：拖动顶部标题栏可移动位置，双击标题栏可还原居中，点击右上角“关闭”（或按 Esc）关闭。窗口图层位于 DSH 界面之上（包括顶部菜单栏），不会被 DSH 的界面层遮挡。标题栏的 **全屏** 按钮会让工作室铺满整窗：Windows 原生的最小化/最大化/关闭按钮由系统绘制，永远在网页内容之上，只有进入全屏隐藏它们才能实现“工作流在它们上面”；全屏时按 Esc 先退出全屏，再按 Esc 才关闭工作室。
2. 点击顶部的 **API 密钥** 打开仓库页：新建或编辑 API Key（名称、协议 OpenAI 兼容/Anthropic、Base URL、密钥，可选填模型并点击“保存并获取模型”）。LLM 节点在“模型提供方”下拉框中选择“API 仓库: <key 名称>”后，模型下拉框会列出该 Key 的模型；最后一项“＋ 通过 API 添加新模型”可输入新模型 ID，通过该 Key 的 API 校验后加入仓库。密钥在界面中只显示掩码。
3. 如需复用本地代码文件：选中代码节点后在右侧点击 **从工作区导入**，或在工具栏点击 **导入代码文件** 新建代码节点，然后在弹出的文件选择器中选择当前会话允许工作区内的文本代码文件即可。
4. 选择示例工作流，或点击 **新建**，从左侧添加节点。拖动节点可移动；点击节点后在右侧编辑；从节点右侧输出圆点拖到另一个节点的左侧输入圆点即可连线；点击连线可删除。
5. 点击 **保存**，打开 **运行** 面板，填写 JSON 输入并点击 **运行**，下方显示状态、输出和节点追踪。
6. 让智能体调用时，可直接说“用 dify_workflow 运行工作流 `<id>`，输入……”，或在输入框输入 `/dify run <id> {"name":"DSH"}`。

## 节点与限制

- 支持 `start`、`llm`、`code`、`http-request`、`if-else`、`end`；模板写法为 `{{变量名}}`、`{{节点ID.字段}}`、`{{#节点ID.字段#}}`。
- 代码节点可从当前会话允许工作区导入本地文本代码文件（上限 512 KB）；选择器隐藏 `.git` 与 `node_modules`，拒绝目录穿越、符号链接越界、二进制文件和超大文件。
- 仅支持 DAG（不能有环）；暂不支持循环/迭代节点、Dify 的导入导出。
- 工作流保存在当前 DSH 配置档案的 `dify-workflows/workflows.json`；API Key 保存在同目录的 `repository.json`（明文，请保护配置档案目录），界面与 RPC 只返回掩码，密钥只会发送到该 Key 配置的 Base URL。
- LLM 节点选择仓库 Key 时，由宿主直接请求该 Key 的 Base URL（OpenAI 兼容 `/chat/completions` 或 Anthropic `/messages`）；不选 Key 时通过当前会话的模型提供方启动子智能体。运行工作流仍需要活动会话。
- 仓库 Key 的 LLM 调用为单轮请求，暂不支持流式输出、工具调用和推理参数。
- HTTP 请求由 DSH 宿主进程发出；代码节点在宿主进程的 Node `vm` 中执行 JavaScript，**`vm` 不是安全边界**，请只运行可信工作流。
- 界面通过 DSH 已认证的 `/api` 连接通道与宿主通信（实际路由为 `/api/dify-workflow/...`），不会额外开放网络端口。
