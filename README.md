# Hermes 助手 App

独立 app（桌面 + 手机），复用 Hermes Agent 开源代码重新开发。核心诉求：**子 agent 的调用** 与 **方便的子 agent 建立**。

## 核心映射

| 概念 | Hermes 后端 | 说明 |
|---|---|---|
| 助手 | **profile**（`~/.hermes/profiles/<name>/`） | 自带 model、SOUL.md（人设）、skills、credentials |
| 新建助手 | `profiles.create` RPC | 传 `name`/`soul`/`model`/`provider`/`description` |
| 编辑助手 | `profiles.configure` RPC | 改 soul/model/provider/toolsets |
| 选助手对话 | `session.create({ profile })` + `prompt.submit` | 会话绑在助手 profile 下 |
| 子 agent 调用 | `delegate_task` + `delegation.backends.profile_routes` | 主 agent 指名派给某助手 |
| 子 agent 监控 | `subagent.roster` / `subagent.list` / `subagent.tail` / `subagent.interrupt` | 实时查看/干预 |

**后端零改动**：所有能力都走 gateway 的 WebSocket JSON-RPC（`/api/ws`）。

## 结构

```
hermes-app/
├── packages/
│   ├── protocol/   @hermes-app/protocol — vendor 自 @hermes/shared 的 JSON-RPC 客户端
│   │               （json-rpc-channel / json-rpc-gateway / gateway-events / gateway-contract），零依赖
│   └── core/       @hermes-app/core — UI 无关的应用逻辑：
│                   HermesApp（连接）+ AssistantsApi / SessionsApi / SubagentsApi
├── apps/
│   ├── desktop/    Electron + Vite + React 桌面端
│   └── mobile/     Expo / React Native 手机端
└── spike/          connect.ts — 协议层验证脚本（Node 直跑）
```

## 运行

前置：node ≥26、pnpm ≥12（本机在 `~/.hermes/tools/` 有 Hermes 自带的一套）。

```bash
export PATH="$HOME/.hermes/tools/node-26.12.1-linux-x64/bin:$HOME/.hermes/tools/pnpm-12.15.0-linux-x64:$PATH"
pnpm install --no-frozen-lockfile   # 已配 npmmirror；electron 二进制如失败可手动补

# 协议层 spike（连一个在跑的 Hermes gateway）
HERMES_WS_URL=ws://127.0.0.1:9119/api/ws \
HERMES_TOKEN=<dashboard session token> \
node spike/connect.ts

# 桌面端
cd apps/desktop && pnpm run build && pnpm run start

# 手机端
cd apps/mobile && pnpm run start   # expo start，手机装 Expo Go 扫码连
```

## 手机端（Expo/RN）踩坑记录

pnpm monorepo + Expo 52 三件事要配好，否则 Metro bundle 失败：

1. **`@babel/runtime` 显式声明**进 `apps/mobile` 的 dependencies（pnpm 严格模式不提升，babel 注入的 `@babel/runtime/helpers/*` 找不到）。
2. **workspace 包要加 `main` 字段**（Metro 不认 package `exports`，只认 `main`）：`packages/{protocol,core}/package.json` 都有 `"main": "./src/index.ts"`。
3. **mobile 的 tsconfig 开 `allowImportingTsExtensions: true` + `noEmit: true`**（core 源码用 `.ts` 后缀 import，tsc 追到源码要放行）。

另外 Metro **直接支持 `.ts` 后缀 import**（sourceExts 含 ts），所以 core/protocol 无需为 RN 做任何改动——同一套代码 Node/Vite/Metro 三端通用。版本对齐：Expo 52 = react 18.3.1 + react-native 0.76.9（不是 react 19）。

## 鉴权

- **loopback（本地桌面/同机）**：`?token=<session token>`，token 从 dashboard 首页 HTML 的 `window.__HERMES_SESSION_TOKEN__` 取，或由桌面壳自管 Hermes 时通过 `HERMES_DASHBOARD_SESSION_TOKEN` 注入。
- **远程（gated 模式）**：dashboard 绑定非 loopback 地址时自动 gated（`auth_required=True`），必须配 auth provider（如 bundled `basic` 用户名/密码，`HERMES_DASHBOARD_BASIC_AUTH_*`）。app 走 **native RFC 8252 密码登录**拿 access token 再连：
  1. `GET /auth/native/authorize?code_challenge=&code_challenge_method=S256&redirect_uri=&provider=` → 302 + PKCE cookie（broker）
  2. `POST /auth/password-login {provider,username,password}`（带 PKCE cookie）→ `next` 里的 code
  3. `POST /auth/native/token {code,code_verifier}` → `{access_token,refresh_token,...}`
  4. `ws://host/api/ws?token=<access_token>`

  桌面端由 Electron main 进程（Node/undici）经 IPC 完成（renderer 的 fetch 不支持 `redirect:"manual"`/`getSetCookie()`）；手机端走平台 OAuth/WebView 或手动输入 access token。`core/AuthApi` 是纯 API 封装，已在 gated 实例上实测全流程。

## 状态

- [x] 协议层 vendor + 验证（spike 跑通 profiles.list / session.create / subagent.roster）
- [x] core 层（HermesApp + 三个 API）
- [x] 桌面端骨架（连接屏 → 助手列表 → 对话，可编译、Electron 可启动）
- [x] 聊天流式渲染（`ChatStream` 订阅 message.start/delta/complete，逐 chunk 累积 + 去重，spike 验证 match=true）
- [x] 助手新建表单（`AssistantForm`：名称/描述/人设 SOUL/克隆/供应商/模型，走 `profiles.create`，spike 验证建+读+删）
- [x] 子 agent 监控（`SubagentMonitor` 订阅 subagent.start/progress/tool/complete 实时事件 + `SubagentPanel` UI：状态/工具数/tokens/摘要 + 停止按钮，spike 验证 running→completed/interrupted）
- [x] 手机端跑起来（Expo 52 + RN 0.76.9，Metro bundle 成功 562 modules → 1.63MB hbc，typecheck 通过，dev server 起得来）
- [x] 手机端聊天 UI（连接屏 → 助手列表 → 聊天：消息气泡 + 流式 + 子 agent 条，复用同一套 core）
- [x] 助手编辑/删除（桌面 `EditAssistantForm`：描述/SOUL/模型/供应商 + 删除确认；`profiles.configure` + HTTP `DELETE /api/profiles/{name}`，spike 验证 create→update→delete 闭环）
- [x] 远程鉴权（`AuthApi`：PKCE + native 密码登录 → access_token → WS `?token=`；桌面 Electron main 进程 IPC + 连接界面「密码登录」；tencent-lv 起 gated 实例实测 authorize→password-login→native/token→WS 全通）
- [x] 手机端新建表单（RN `AssistantForm` 模态）

## 子 agent 监控（已实测）

`delegate_task` 的每个子 agent 帧以 `subagent.*` 事件实时流出（`subagent.start` → `progress`/`thinking`/`tool` → `complete`），`session_id` 为父会话短 id，`subagent_id` 形如 `sa-<task_index>-<...>`：

- `SubagentMonitor`（core）按 `subagent_id` 维护实时快照，`onChange` 推给 UI
- `subagent.interrupt(session_id, subagent_id)` 停一个子 agent（实测 `found:true`，monitor 状态 → `interrupted`）
- `subagent.list`/`subagent.roster` 是拉取式补充（初始态/跨会话），事件流是主路径

## 流式协议（已实测）

`prompt.submit` 后，回复经 gateway 事件流返回，`session_id` 用**运行时短 id**（`session.create` 返回的 `session_id`）：

- `message.start` → `payload.turn_id`
- `message.delta` → `payload.text`（chunk）、`turn_id`/`segment`/`offset`（去重键，offset 为已发送 UTF-16 码元数）
- `message.complete` → `payload.text`（全文）/`status`/`usage`/`error`

`ChatStream`（`packages/core/src/chat.ts`）负责过滤 session、去重、累积，UI 只做 append。
