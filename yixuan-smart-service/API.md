# 接入大模型 API

页面本身是纯静态的，**不能把 API Key 写进前端**——任何人查看源码或网络请求都能拿走并盗刷。因此本项目采用：

```
浏览器  ──POST /api/chat──▶  轻量代理（Node / Netlify Function）
                                   │  读取环境变量里的 Key
                                   └──▶  大模型服务（DeepSeek / OpenAI 兼容）
```

代理只做三件事：检索知识库、拼系统提示词、转发模型请求。Key 永远不进浏览器。

已实现两种代理，二选一即可：

| 方式 | 文件 | 适用 |
| --- | --- | --- |
| Node 服务（零依赖） | `server/server.js` | 本机联调、云服务器、Render/Railway 等 |
| Netlify Function | `netlify/functions/chat.js` + `netlify.toml` | 部署在 Netlify，免服务器 |

前端通过 [`assets/js/config.js`](assets/js/config.js) 自动探测：探测到 `/api/health` 可用就启用 AI；否则自动回退本地知识库（页面依然能正常对话）。

---

## 一、支持的模型服务

任何 **OpenAI 兼容 `/chat/completions`** 的服务都可以：

| 服务 | `LLM_BASE_URL` | `LLM_MODEL` 示例 |
| --- | --- | --- |
| DeepSeek（默认） | `https://api.deepseek.com` | `deepseek-chat` |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` |
| 月之暗面 Kimi | `https://api.moonshot.cn/v1` | `moonshot-v1-8k` |
| 阿里云百炼 | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-plus` |
| 自建 vLLM / Ollama | `http://127.0.0.1:11434/v1` | 你部署的模型名 |

只填 `LLM_API_KEY` 时默认走 DeepSeek + `deepseek-chat`。

---

## 二、最快验证：不用真实 Key

想先看前后端链路是否通，用自带的 mock 服务：

```powershell
# 终端 1：启动模拟模型（端口 8899）
node server/mock-llm.js

# 终端 2：启动网站 + 代理（端口 8787）
$env:LLM_BASE_URL="http://127.0.0.1:8899/v1"
$env:LLM_API_KEY="mock"
node server/server.js
```

打开 <http://127.0.0.1:8787>，状态栏会变成「AI 客服在线」，随便问一句，回答会以 `（模拟 AI 回答）` 开头。

> 本机没有全局安装 Node 时，可以用完整路径调用（DeepSeek Harness 自带）：
> `"C:\Users\MateBook D16\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe" server/server.js`

---

## 三、接真实模型（Node 方式）

### 1. 准备 Key

到模型服务控制台创建 API Key（DeepSeek 开放平台 → API keys）。

### 2. 配置环境变量

复制 `.env.example` 为 **`server/.env`**（推荐，服务器只读取 `server/` 与根目录两处的 `.env`），填入：

```ini
LLM_API_KEY=sk-你的真实Key
# 可选
# LLM_BASE_URL=https://api.deepseek.com
# LLM_MODEL=deepseek-chat
```

`.env` 已在 `.gitignore` 中，不会被提交；`server/` 也不会被静态服务对外暴露。

> 注意：**不要**把带真实 Key 的 `.env` 放进要上传到 Netlify / OSS 的发布目录。Netlify 请使用面板环境变量；纯静态托管请不要放 `.env`。

### 3. 启动

```powershell
node server/server.js
```

打开 `http://127.0.0.1:8787`。想用手机在同一局域网测试：

```powershell
$env:HOST="0.0.0.0"
node server/server.js
```

手机访问 `http://电脑IP:8787`，并在 Windows 防火墙放行端口。

### 4. 部署到服务器

把整个项目上传到服务器，装 Node 18+，用 systemd 常驻：

```ini
# /etc/systemd/system/yixuan-kefu.service
[Unit]
Description=Yixuan Smart Service
After=network.target

[Service]
WorkingDirectory=/var/www/yixuan
EnvironmentFile=/var/www/yixuan/.env
ExecStart=/usr/bin/node server/server.js
Restart=always
User=www-data

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now yixuan-kefu
```

Nginx 反向代理到 `127.0.0.1:8787`，并设置 `HOST=127.0.0.1`（不要直接暴露 Node 端口）：

```nginx
location / {
    proxy_pass http://127.0.0.1:8787;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
}
```

> 部署到 Render / Railway / Fly 等 PaaS 时，把 `HOST` 设为 `0.0.0.0`（平台会注入 `PORT`），否则外部访问不到。

---

## 四、接真实模型（Netlify Function 方式）

`netlify.toml` 已配置好函数与 `/api/*` 重写。

1. 把项目推到 GitHub（或使用 Netlify CLI）。
2. Netlify 新建站点并连接该仓库，构建命令留空，发布目录 `.`。
3. **Site configuration → Environment variables** 添加：
   - `LLM_API_KEY` = 你的 Key（必填）
   - `LLM_MODEL` = `deepseek-chat`（可选）
   - `LLM_BASE_URL` = `https://api.deepseek.com`（可选）
4. 重新部署，访问站点，状态栏显示「AI 客服在线」即成功。

> 注意：
> - Netlify 免费版函数默认超时 10 秒，长回答可能被截断；可在 Functions 设置里调高（最高 26 秒），或改用 Node 服务器。
> - 通过「拖拽上传」部署时，函数识别取决于平台对 `netlify.toml` 的处理；若状态仍是「智能客服在线」，请改用 Git 连接部署。
> - 函数环境变量只在服务端可见，不要写进 `config.js`。

---

## 五、前端开关

[`assets/js/config.js`](assets/js/config.js)：

```js
window.CHAT_CONFIG = {
  api: {
    enabled: "auto",        // auto 自动探测 | true 强制 | false 关闭
    endpoint: "/api/chat",
    health: "/api/health",
    timeout: 26000
  }
};
```

- `auto`：同源 `GET /api/health` 返回 `{ok:true, configured:true}` 才启用 AI。
- 关闭或探测失败：完全走本地知识库，和之前一样。
- 运行中请求失败：自动回退本地答案，并提示一次「AI 暂不可用」。

页面右侧状态文字会显示当前模式（「AI 客服在线」/「智能客服在线」）。

---

## 六、知识库如何参与

不是把 47 条全部塞给模型，而是**先用本地引擎检索**再喂上下文：

1. `engine.rank(question)` 对 47 条知识打分；
2. 取分数 ≥ 3 的前 6 条，格式化为「标题 + 结论 + 要点 + 标准话术 + 注意事项」；
3. 与 `KB.prompt`（知识库原始系统提示词）及补充规则一起组成 system prompt；
4. 只把用户问题、最近 3 轮历史和这段上下文发给模型。

这样每次请求的上下文通常只有 1–3k tokens，成本低、回答也更贴店规。

返回结构：

```json
{
  "reply": "回答正文",
  "handoff": true,
  "sources": ["size-basic", "size-between"],
  "model": "deepseek-chat"
}
```

`handoff` 为 `true` 时，前端会在回答下方追加「转人工核实」按钮。

---

## 七、环境变量

| 变量 | 必填 | 默认 | 说明 |
| --- | --- | --- | --- |
| `LLM_API_KEY` | 是 | — | 模型服务 Key；也接受 `DEEPSEEK_API_KEY` / `OPENAI_API_KEY` |
| `LLM_BASE_URL` | 否 | `https://api.deepseek.com` | 接口地址（到 `/v1` 为止） |
| `LLM_MODEL` | 否 | `deepseek-chat` | 模型名；OpenAI 默认 `gpt-4o-mini` |
| `LLM_TIMEOUT_MS` | 否 | `25000` | 上游请求超时 |
| `PORT` | 否 | `8787` | Node 服务端口 |
| `HOST` | 否 | `127.0.0.1` | 监听地址；局域网测试用 `0.0.0.0` |
| `ALLOW_ORIGIN` | 否 | 空 | 前后端不同域时的允许来源 |

---

## 八、成本与限流

- 每次请求约 1–3k 上下文 tokens + 300 tokens 回答；按 DeepSeek 价格，单次成本通常不到一分钱。
- Node 服务内置简易限流：同一 IP **每分钟 20 次**（`server/server.js` 中 `RATE_LIMIT`）。
- Netlify 函数没有额外限流，建议在平台侧设置用量提醒，或改用带限流的服务器。
- 建议在模型服务后台设置**每月额度上限**，防止 Key 泄露后被刷。

---

## 九、常见错误

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 状态栏仍是「智能客服在线」 | 健康检查失败或 Key 未配置 | 打开 `/api/health` 看 `configured` 是否为 true |
| `503 服务端未配置 LLM_API_KEY` | `.env` 没生效 | 确认文件名是 `.env`、和 `server/` 同级、重启服务 |
| `401 / Key 无效` | Key 错误或已删除 | 重新生成 Key |
| `429` | 触发模型服务频率/额度限制 | 稍后再试或充值 |
| `模型响应超时` | 网络或回答过长 | 调大 `LLM_TIMEOUT_MS`，或换更快的模型 |
| 回答不像知识库 | 检索没命中 | 在 `/api/chat` 返回里看 `sources`，补充对应关键词 |
| 部署后函数 502 | 环境变量未配置 / 构建问题 | 看 Netlify Functions 日志 |

---

## 十、上线前安全检查

- [ ] `.env` 没有被提交（`git status` 里不出现）
- [ ] 前端源码里没有任何 `sk-` 开头的字符串
- [ ] 模型后台设置了额度上限
- [ ] 生产环境使用 HTTPS
- [ ] 服务器上的 Node 只监听 `127.0.0.1`，由 Nginx 转发
- [ ] 若对公网开放 `/api/chat`，确认有限流（本项目已内置基础限流）

---

## 十一、还需要注意

- 模型可能出现「幻觉」，系统提示词已强制「只依据知识库、实时信息转人工」，但仍建议定期抽检对话。
- 顾客对话会发送给模型服务商，隐私政策里应如实说明。
- 当前只接入「问答」，没有接入订单/物流 API。如果之后要查真实订单，需要平台开放接口并在代理里增加鉴权与查询逻辑，不能在前端直接调用。
