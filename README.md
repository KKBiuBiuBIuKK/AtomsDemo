# Atoms Demo

对标 [atoms.dev](https://atoms.dev/) 的精简前端 Demo：暗色 Hero + Prompt、模版卡片、**Mock / LLM** 双模式、官网式对话流（Thinking → 正文打字机），以及**本地会话历史**。

> 无独立后端服务。`api/` 是浏览器内运行的「后端层」（契约 / Mock / LLM 客户端）。

## 初始化

```bash
cd AtomsDemo
```

无需安装依赖、无需构建。

## 本地预览

任选一种静态服务：

```bash
# Node
npx --yes serve .

# 或 Python
python3 -m http.server 8080
```

浏览器打开提示的地址（例如 `http://localhost:3000` 或 `http://localhost:8080`）。

> 请用 HTTP 服务打开页面，不要直接用 `file://`，否则 ES Module 可能被浏览器拦截。

## 配置（可选）

1. 点击右上角 **Settings**，或 Hero 区的 **Mock / LLM API** 切换。
2. **Mock**（默认）：本地流式文案，不需要 API Key。
3. **LLM API**：填写 OpenAI 兼容的 `Base URL`、`API Key`、`Model`，保存后写入 `localStorage`。
   - 示例：OpenAI `https://api.openai.com/v1` + `gpt-4o-mini`
   - 也可换成 DeepSeek、硅基流动等兼容端点

Key 只存在本机浏览器，不会上传到本仓库。

### 关于 Cursor API Key

**当前不支持**把 Cursor Dashboard 的 `CURSOR_API_KEY` 直接填进本 Demo 当 LLM Key 使用。

| Key 类型 | 本 Demo |
|---------|---------|
| OpenAI / DeepSeek 等兼容 `POST {baseURL}/chat/completions` 的 Key | 支持（LLM 模式） |
| Cursor Dashboard → API Keys（SDK / CLI / Cloud Agents） | 不支持（协议不同，不是 OpenAI Chat Completions） |

本 Demo 的 LLM 模式只认 OpenAI 兼容接口；若要用 Cursor 能力，请走 Cursor 官方 SDK/CLI，而不是把 Cursor Key 塞进这里的 Base URL。

## 核心主流程

1. 在首页输入想法，或点击下方官方展示卡片：会**新开标签打开 atoms.dev 对应页**，并同时把演示 Prompt 填入输入框。
2. 选择 **Mock** 或 **LLM API**。
3. 点击 **Start →**（也可 `Ctrl/⌘ + Enter`）。
4. 下方展开对话区，按 **Planner → Coding → 校验** 依次追加助手消息。
5. 每条助手消息先打字机**覆盖刷新 Thinking**，再打字机输出**正文**（官网式问答交互）。
6. 新提问会**追加**到对话流（不覆盖旧消息）；可在 Conversation 区域**向上滚动**查看以往内容。

## 会话历史（持久化）

实现位置：[`js/history.js`](js/history.js) + [`js/ui/timeline.js`](js/ui/timeline.js) / [`js/app.js`](js/app.js)。

| 项 | 说明 |
|----|------|
| 存储位置 | 仅本机浏览器 `localStorage` |
| 存储键 | `atoms_demo_chat_history` |
| 容量 | 最多保留约 **40** 个会话（超出丢弃最旧的） |
| 服务端 | 无；不上传、无数据库 |

### 存了什么

每个会话大致包含：

- `id` / `createdAt` / `prompt`（用户提问）
- `turns[]`：各阶段的 `stage`、`thinking`、`answer`（Planner / Coding / 校验）

LLM Settings（`mode` / `baseURL` / `apiKey` / `model`）存在另一个键 `atoms_demo_llm_config`，与会话历史分开。

### 使用方式

1. 正常 **Start** 即可；生成过程中与结束后会自动 `upsert` 写入历史。
2. **刷新页面**后自动恢复；状态栏会提示 `Restored N past session(s)`。
3. 在 Conversation 列表里**向上滚动**浏览更早的提问与回复。
4. 点击 Conversation 旁的 **Clear history** 可清空全部本地会话（需确认）。

### 注意

- 换浏览器 / 清站点数据 / 隐私模式结束 → 历史会丢。
- 仅保存在当前源（例如 `http://localhost:8080`）；换端口或域名视为另一份存储。

## 目录说明

```text
api/           后端层：types 契约、mock、llm、统一 generate 入口
js/
  history.js   会话历史 localStorage 读写
  config.js    LLM / Mock 配置
  ui/          模版、对话时间线、设置面板
  app.js       主流程编排
css/           样式
index.html     页面入口
```

## API 约定（简要）

统一入口：`api/generate.js` → `generate({ prompt, mode, llm }, { onEvent, signal })`

- `mode: 'mock' | 'llm'`
- 事件：`TimelineEvent { stage, kind, content, overwrite, phase }`
  - `kind: 'thinking'` → Thinking 区覆盖刷新
  - `kind: 'answer'`（及兼容的 `coding` / `result`）→ 正文
- LLM：`POST {baseURL}/chat/completions`，`stream: true`，Bearer Token
