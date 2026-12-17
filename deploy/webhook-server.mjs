#!/usr/bin/env node
/**
 * GitHub push webhook 接收器（推荐方案 A：/admin 保存 → GitHub 提交 → webhook → 自动重建上线）。
 *
 * 安全设计：
 *   - 只监听 127.0.0.1（默认 9000），公网只能经 Caddy 的 HTTPS 路径 /hooks/deploy 访问；
 *   - 先校验 X-Hub-Signature-256（HMAC-SHA256 + 常数时间比较）再解析任何内容，失败返回 401；
 *   - 限制请求体大小（5 MB），不把 payload 内容传给任何命令；
 *   - 只接受 push 事件且 ref === refs/heads/<DEPLOY_BRANCH>（默认 master），可选校验仓库全名；
 *   - 触发的目标是 root 所有的固定脚本（默认 /usr/local/sbin/my-website-deploy），
 *     脚本自身还有 flock 防并发，重复投递无副作用（无新提交会直接退出）；
 *   - 日志只记录事件/分支/短提交号，不打印 secret、签名或请求体。
 *   - GitHub 的签名不带时间戳，不具备防重放；因为部署是幂等的（无新提交即跳过），重放不会造成额外操作。
 *
 * 环境变量（见 deploy/webhook.env.example）：
 *   DEPLOY_WEBHOOK_SECRET  必填，与 GitHub webhook 的 Secret 一致（≥16 字符，建议 32+ 随机）
 *   DEPLOY_BRANCH          默认 master
 *   DEPLOY_REPO            可选，owner/repo；设置后只接受该仓库的 push
 *   DEPLOY_SCRIPT          默认 /usr/local/sbin/my-website-deploy
 *   WEBHOOK_HOST/WEBHOOK_PORT  默认 127.0.0.1 / 9000
 */
import http from "node:http";
import crypto from "node:crypto";
import { spawn } from "node:child_process";

const HOST = process.env.WEBHOOK_HOST ?? "127.0.0.1";
const PORT = Number(process.env.WEBHOOK_PORT ?? 9000);
const SECRET = process.env.DEPLOY_WEBHOOK_SECRET ?? "";
const BRANCH = process.env.DEPLOY_BRANCH ?? "master";
const EXPECTED_REPO = (process.env.DEPLOY_REPO ?? "").trim();
const SCRIPT = process.env.DEPLOY_SCRIPT ?? "/usr/local/sbin/my-website-deploy";
const MAX_BODY_BYTES = 5 * 1024 * 1024;

if (SECRET.length < 16) {
  console.error(
    "[webhook] DEPLOY_WEBHOOK_SECRET 未配置或过短（至少 16 个字符，建议 32 位以上随机）",
  );
  process.exit(1);
}

const log = (message) =>
  console.log(`[${new Date().toISOString()}] [webhook] ${message}`);

function send(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(text),
  });
  res.end(text);
}

/** 校验 GitHub 的 X-Hub-Signature-256 头（sha256=<hex>，对原始请求体做 HMAC） */
function verifySignature(rawBody, header) {
  if (typeof header !== "string" || !header.startsWith("sha256=")) return false;
  const expected = `sha256=${crypto
    .createHmac("sha256", SECRET)
    .update(rawBody)
    .digest("hex")}`;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(header, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

let deploying = false;

function triggerDeploy(reason) {
  if (deploying) {
    log(`部署进行中，忽略重复触发（${reason}）`);
    return;
  }
  deploying = true;
  log(`触发部署（${reason}）`);

  const child = spawn(SCRIPT, [], {
    detached: true,
    stdio: "ignore",
    env: {
      PATH: "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
      HOME: process.env.HOME ?? "/root",
    },
  });
  child.on("error", (error) => {
    deploying = false;
    log(`启动部署脚本失败：${error.message}`);
  });
  child.on("exit", (code) => {
    deploying = false;
    log(`部署脚本结束，退出码 ${code ?? "未知"}`);
  });
  child.unref();
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");

  if (req.method !== "POST") {
    send(res, 405, { error: "method not allowed" });
    return;
  }
  if (url.pathname !== "/" && url.pathname !== "/hooks/deploy") {
    send(res, 404, { error: "not found" });
    return;
  }

  const chunks = [];
  let size = 0;
  let tooLarge = false;

  req.on("data", (chunk) => {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      tooLarge = true;
      return;
    }
    chunks.push(chunk);
  });

  req.on("end", () => {
    if (tooLarge) {
      send(res, 413, { error: "payload too large" });
      return;
    }

    const raw = Buffer.concat(chunks);
    if (!verifySignature(raw, req.headers["x-hub-signature-256"])) {
      log("签名校验失败，拒绝请求");
      send(res, 401, { error: "invalid signature" });
      return;
    }

    let payload;
    try {
      payload = JSON.parse(raw.toString("utf8"));
    } catch {
      send(res, 400, { error: "invalid json" });
      return;
    }

    const event = req.headers["x-github-event"];
    if (event === "ping") {
      log("收到 ping");
      send(res, 200, { ok: true, pong: true });
      return;
    }
    if (event !== "push") {
      send(res, 202, { ignored: true, reason: "event" });
      return;
    }

    const ref = typeof payload?.ref === "string" ? payload.ref : "";
    const repoFull =
      typeof payload?.repository?.full_name === "string"
        ? payload.repository.full_name
        : "";
    const commit =
      typeof payload?.after === "string" ? payload.after.slice(0, 7) : "?";

    if (ref !== `refs/heads/${BRANCH}`) {
      send(res, 202, { ignored: true, reason: "branch" });
      return;
    }
    if (EXPECTED_REPO && repoFull !== EXPECTED_REPO) {
      send(res, 202, { ignored: true, reason: "repo" });
      return;
    }

    send(res, 202, { accepted: true });
    triggerDeploy(`push ${repoFull || "?"} ${ref} ${commit}`);
  });
});

server.listen(PORT, HOST, () => {
  log(`监听 http://${HOST}:${PORT}（分支 ${BRANCH}${EXPECTED_REPO ? `，仓库 ${EXPECTED_REPO}` : ""}）`);
});
