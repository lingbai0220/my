/* =========================================================================
 * 本地 / 服务器运行入口（零依赖）
 *   node server/server.js
 * - 静态托管当前项目
 * - POST /api/chat   由服务端携带 Key 调用大模型
 * - GET  /api/health 供前端探测
 * ========================================================================= */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const { answerQuestion, getConfig } = require("./lib/llm");

const ROOT = path.resolve(__dirname, "..");
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || "127.0.0.1";
const ALLOW_ORIGIN = process.env.ALLOW_ORIGIN || "";
const MAX_BODY = 64 * 1024;
const RATE_LIMIT = 20;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".woff2": "font/woff2"
};

/* ------------------------------- 环境变量 ------------------------------- */

function loadEnv(file) {
  if (!fs.existsSync(file)) return;
  fs.readFileSync(file, "utf8")
    .split(/\r?\n/)
    .forEach((line) => {
      const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m) return;
      let value = m[2].trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[m[1]] === undefined) process.env[m[1]] = value;
    });
}

loadEnv(path.join(__dirname, ".env"));
loadEnv(path.join(ROOT, ".env"));

/* -------------------------------- 工具 --------------------------------- */

function corsHeaders(req) {
  if (!ALLOW_ORIGIN) return {};
  const origin = req.headers.origin || "";
  if (ALLOW_ORIGIN === "*" || origin === ALLOW_ORIGIN) {
    return {
      "Access-Control-Allow-Origin": ALLOW_ORIGIN === "*" ? "*" : origin,
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      Vary: "Origin"
    };
  }
  return {};
}

function sendJson(req, res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, Object.assign(
    {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Length": Buffer.byteLength(body)
    },
    corsHeaders(req)
  ));
  res.end(body);
}

function sendText(res, status, text) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
  res.end(text);
}

const hits = new Map();

function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > RATE_LIMIT;
}

/* -------------------------------- API ---------------------------------- */

async function handleApi(req, res, url) {
  if (url.pathname === "/api/health") {
    const cfg = getConfig();
    return sendJson(req, res, 200, {
      ok: true,
      configured: Boolean(cfg.apiKey),
      model: cfg.model
    });
  }

  if (url.pathname !== "/api/chat") {
    return sendJson(req, res, 404, { error: "Not found" });
  }

  if (req.method !== "POST") {
    return sendJson(req, res, 405, { error: "Method not allowed" });
  }

  const ip = req.socket.remoteAddress || "unknown";
  if (rateLimited(ip)) {
    return sendJson(req, res, 429, { error: "请求过于频繁，请稍后再试" });
  }

  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (Buffer.byteLength(body) > MAX_BODY) {
      sendJson(req, res, 413, { error: "请求体过大" });
      req.destroy();
      return;
    }
  }

  let payload;
  try {
    payload = JSON.parse(body || "{}");
  } catch (e) {
    return sendJson(req, res, 400, { error: "请求格式错误" });
  }

  try {
    const result = await answerQuestion(payload.question, payload.history);
    return sendJson(req, res, 200, result);
  } catch (err) {
    const status = err.status || 500;
    console.error("[api]", status, err.message);
    return sendJson(req, res, status, { error: err.message || "服务异常" });
  }
}

/* ------------------------------- 静态文件 ------------------------------- */

function serveStatic(req, res, url) {
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch (e) {
    return sendText(res, 400, "Bad request");
  }

  if (pathname === "/") pathname = "/index.html";

  // 不对外暴露后端源码与隐藏文件
  if (/^\/(server|netlify)(\/|$)/.test(pathname) || /(^|\/)\./.test(pathname)) {
    return sendText(res, 404, "Not found");
  }

  const file = path.normalize(path.join(ROOT, pathname));
  if (!file.startsWith(ROOT + path.sep)) {
    return sendText(res, 403, "Forbidden");
  }

  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) return sendText(res, 404, "Not found");
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-cache"
    });
    fs.createReadStream(file).pipe(res);
  });
}

/* -------------------------------- 启动 --------------------------------- */

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");

  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders(req));
    return res.end();
  }

  if (url.pathname.startsWith("/api/")) {
    handleApi(req, res, url).catch((err) => {
      console.error("[server]", err);
      if (!res.headersSent) sendJson(req, res, 500, { error: "服务异常" });
    });
    return;
  }

  serveStatic(req, res, url);
});

server.listen(PORT, HOST, () => {
  const cfg = getConfig();
  console.log("衣选优品智能客服 · 本地服务已启动");
  console.log("  地址: http://" + (HOST === "0.0.0.0" ? "127.0.0.1" : HOST) + ":" + PORT);
  console.log("  API: " + (cfg.apiKey ? "已配置（" + cfg.model + "）" : "未配置 LLM_API_KEY，将回退本地知识库"));
});
