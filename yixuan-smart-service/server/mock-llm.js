/* =========================================================================
 * 本地模拟大模型服务（仅用于联调，不要部署到生产）
 *   node server/mock-llm.js
 * 然后在 .env 中设置：
 *   LLM_BASE_URL=http://127.0.0.1:8899/v1
 *   LLM_API_KEY=mock
 * ========================================================================= */
"use strict";

const http = require("http");

const PORT = 8899;

const server = http.createServer(async (req, res) => {
  if (req.method === "GET") {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("mock llm ok");
  }

  let body = "";
  for await (const chunk of req) body += chunk;

  let question = "";
  try {
    const data = JSON.parse(body || "{}");
    const users = (data.messages || []).filter((m) => m.role === "user");
    question = (users[users.length - 1] && users[users.length - 1].content) || "";
  } catch (e) {
    /* ignore */
  }

  const reply = [
    "（模拟 AI 回答）已收到您的问题：" + question.slice(0, 40) + "。",
    "· 这是一条由本地 mock 服务返回的测试回答，用于验证前后端链路。",
    "· 在 .env 里配置真实的 LLM_API_KEY 后，就会替换为模型生成的回答。",
    "如需人工核实，可点右上角「人工客服」。"
  ].join("\n");

  res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
  res.end(
    JSON.stringify({
      id: "mock",
      object: "chat.completion",
      choices: [{ index: 0, message: { role: "assistant", content: reply }, finish_reason: "stop" }],
      usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 }
    })
  );
});

server.listen(PORT, "127.0.0.1", () => {
  console.log("Mock LLM 已启动：http://127.0.0.1:" + PORT + "/v1");
});
