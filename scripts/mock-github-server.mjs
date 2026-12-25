/**
 * 本地 GitHub Contents API 模拟服务（仅用于开发/冒烟测试，绝不部署到生产）。
 *
 * 模拟端点：
 *   GET  /repos/:owner/:repo/git/trees/:ref?recursive=1
 *   GET  /repos/:owner/:repo/branches/:branch
 *   GET  /repos/:owner/:repo/contents/<path>?ref=:branch
 *   PUT  /repos/:owner/:repo/contents/<path>
 * 调试端点（仅 mock）：
 *   GET  /__state            列出全部文件的原始文本与 sha
 *   GET  /__state/<path>     读取单个文件原始文本
 *
 * 鉴权：所有 /repos 请求必须带 `Authorization: Bearer mock-token`（可用 MOCK_TOKEN 覆盖）。
 * 启动：node scripts/mock-github-server.mjs [端口]
 * 可选：MOCK_CONTENT_DIR=<仓库 content 目录> 时，用真实内容文件作为种子（仅读入内存，
 *       保存只改内存 mock、不回写磁盘），用于本地演示 /admin 内容列表与编辑。
 */
import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.argv[2] ?? process.env.MOCK_PORT ?? 4010);
const TOKEN = process.env.MOCK_TOKEN ?? "mock-token";
const REPO = "freeCode454/my-website";
const COMMIT_SHA = "mock-commit-sha";

/** @type {Map<string, {text: string, sha: string}>} */
const files = new Map();
/** 记录 PUT 提交，供冒烟脚本核对提交信息 */
const puts = [];

function shaOf(text) {
  return `blob-${crypto.createHash("sha1").update(text).digest("hex").slice(0, 16)}`;
}

function setFile(path, text) {
  files.set(path, { text, sha: shaOf(text) });
}

setFile(
  "content/pitfalls/demo-post.md",
  `---
title: "模拟环境的一篇文章"
date: 2026-12-01
column: pitfalls
summary: "用于后台保存冒烟，不接触真实仓库。"
tags:
  - 测试
customField: keep-me
---

第一段中文正文。
`,
);

setFile(
  "content/pitfalls/react-18-upgrade/index.md",
  `---
title: "React 18 升级模拟系列"
date: 2026-12-02
column: pitfalls
series: react-18-upgrade
seriesOrder: 0
summary: "用于列表分组冒烟。"
tags:
  - React
---

系列总览正文。
`,
);

setFile(
  "content/pitfalls/react-18-upgrade/01-concurrent-rendering.md",
  `---
title: "模拟章节一"
date: 2026-12-03
column: pitfalls
series: react-18-upgrade
seriesOrder: 1
summary: "用于列表分组冒烟。"
tags:
  - React
---

章节正文。
`,
);

const CONTENT_DIR = process.env.MOCK_CONTENT_DIR?.trim();

/** 递归读取目录下全部 .md 作为 mock 种子（只读磁盘，保存不回写） */
function seedFromDir(dir, rel = "") {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    const nextRel = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      seedFromDir(abs, nextRel);
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      setFile(`content/${nextRel}`, fs.readFileSync(abs, "utf8"));
    }
  }
}

if (CONTENT_DIR) {
  files.clear();
  seedFromDir(CONTENT_DIR);
  console.log(
    `已从 ${CONTENT_DIR} 载入 ${files.size} 个真实内容文件作为 mock 种子（仅内存保存，不回写磁盘）`,
  );
}

function send(res, status, data, headers = {}) {
  const body = typeof data === "string" ? data : JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    ...headers,
  });
  res.end(body);
}

function unauthorized(res) {
  send(res, 401, { message: "Bad credentials" });
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return null;
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
  const pathname = decodeURIComponent(url.pathname);
  console.log(`${req.method} ${pathname}${url.search}`);

  // 调试端点：读取 mock 状态
  if (pathname === "/__state" && req.method === "GET") {
    return send(
      res,
      200,
      [...files.entries()].map(([path, file]) => ({
        path,
        sha: file.sha,
        text: file.text,
      })),
    );
  }
  if (pathname === "/__puts" && req.method === "GET") {
    return send(res, 200, puts);
  }
  if (pathname.startsWith("/__state/") && req.method === "GET") {
    const path = pathname.slice("/__state/".length);
    const file = files.get(path);
    if (!file) return send(res, 404, { message: "not found" });
    return send(res, 200, { path, sha: file.sha, text: file.text });
  }

  const auth = req.headers.authorization ?? "";
  if (auth !== `Bearer ${TOKEN}`) return unauthorized(res);

  // 分支信息
  const branchMatch = pathname.match(
    /^\/repos\/[^/]+\/[^/]+\/branches\/(.+)$/,
  );
  if (branchMatch && req.method === "GET") {
    return send(res, 200, { name: branchMatch[1], commit: { sha: COMMIT_SHA } });
  }

  // Git Trees
  const treeMatch = pathname.match(/^\/repos\/[^/]+\/[^/]+\/git\/trees\/(.+)$/);
  if (treeMatch && req.method === "GET") {
    return send(res, 200, {
      sha: COMMIT_SHA,
      truncated: false,
      tree: [...files.entries()].map(([path, file]) => ({
        path,
        type: "blob",
        size: Buffer.byteLength(file.text, "utf8"),
        sha: file.sha,
      })),
    });
  }

  // Contents API
  const contentsMatch = pathname.match(
    /^\/repos\/([^/]+)\/([^/]+)\/contents\/(.+)$/,
  );
  if (contentsMatch) {
    const repoFull = `${contentsMatch[1]}/${contentsMatch[2]}`;
    if (repoFull !== REPO) return send(res, 404, { message: "repo not found" });
    const filePath = contentsMatch[3];

    if (req.method === "GET") {
      const file = files.get(filePath);
      if (!file) return send(res, 404, { message: "Not Found" });
      return send(res, 200, {
        type: "file",
        encoding: "base64",
        size: Buffer.byteLength(file.text, "utf8"),
        sha: file.sha,
        content: Buffer.from(file.text, "utf8").toString("base64"),
      });
    }

    if (req.method === "PUT") {
      const body = await readJson(req);
      if (!body || typeof body.content !== "string" || !body.message) {
        return send(res, 422, { message: "invalid payload" });
      }
      const text = Buffer.from(body.content, "base64").toString("utf8");
      const existing = files.get(filePath);

      if (existing) {
        if (!body.sha) {
          return send(res, 422, { message: "sha wasn't supplied" });
        }
        if (body.sha !== existing.sha) {
          return send(res, 409, { message: "sha does not match" });
        }
      } else if (body.sha) {
        return send(res, 422, { message: "sha supplied for new file" });
      }

      const newSha = shaOf(`${text}#${Date.now()}`);
      files.set(filePath, { text, sha: newSha });
      puts.push({
        path: filePath,
        message: body.message,
        branch: body.branch,
        hadSha: Boolean(body.sha),
        at: new Date().toISOString(),
      });
      const commit = crypto.randomBytes(8).toString("hex");
      return send(res, existing ? 200 : 201, {
        content: { path: filePath, sha: newSha },
        commit: {
          sha: commit,
          html_url: `http://127.0.0.1:${PORT}/mock/commit/${commit}`,
        },
      });
    }
  }

  send(res, 404, { message: "Not Found" });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`mock GitHub API listening on http://127.0.0.1:${PORT}`);
});
