/* =========================================================================
 * Netlify Function：/api/chat 与 /api/health 的服务端实现
 * 部署后在 Netlify 站点设置里配置环境变量 LLM_API_KEY（及可选的 LLM_MODEL）
 * ========================================================================= */
"use strict";

const { answerQuestion, getConfig } = require("../../server/lib/llm");

const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

exports.handler = async function (event) {
  const method = event.httpMethod || "GET";

  if (method === "GET") {
    const cfg = getConfig();
    return {
      statusCode: 200,
      headers: HEADERS,
      body: JSON.stringify({ ok: true, configured: Boolean(cfg.apiKey), model: cfg.model })
    };
  }

  if (method === "OPTIONS") {
    return { statusCode: 204, headers: HEADERS, body: "" };
  }

  if (method !== "POST") {
    return {
      statusCode: 405,
      headers: HEADERS,
      body: JSON.stringify({ error: "Method not allowed" })
    };
  }

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch (e) {
    return {
      statusCode: 400,
      headers: HEADERS,
      body: JSON.stringify({ error: "请求格式错误" })
    };
  }

  try {
    const result = await answerQuestion(payload.question, payload.history);
    return {
      statusCode: 200,
      headers: HEADERS,
      body: JSON.stringify(result)
    };
  } catch (err) {
    const status = err.status || 500;
    console.error("[api]", status, err.message);
    return {
      statusCode: status,
      headers: HEADERS,
      body: JSON.stringify({ error: err.message || "服务异常" })
    };
  }
};
