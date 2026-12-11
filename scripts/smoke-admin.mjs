/**
 * /admin 在线编辑冒烟测试（本地，不接触真实 GitHub）。
 *
 * 前置：
 *   1. node scripts/mock-github-server.mjs 4010
 *   2. 以环境变量启动生产构建：
 *      AUTH_SECRET=... ADMIN_PASSWORD=... GITHUB_TOKEN=mock-token \
 *      GITHUB_OWNER=freeCode454 GITHUB_REPO=my-website GITHUB_BRANCH=master \
 *      GITHUB_API_BASE=http://127.0.0.1:4010 npx next start -p 3100
 *   3. node scripts/smoke-admin.mjs http://127.0.0.1:3100 http://127.0.0.1:4010
 *
 * 覆盖：门禁 401/跳转、登录、列表、读取、sha 乐观锁 409、格式往返一致、
 * 新建、路径已存在 422、正文超限 422、未登录保存 401。
 */
const BASE = (process.argv[2] ?? "http://127.0.0.1:3100").replace(/\/+$/, "");
const MOCK = (process.argv[3] ?? "http://127.0.0.1:4010").replace(/\/+$/, "");
const PASSWORD = process.env.ADMIN_PASSWORD ?? "smoke-admin-password-123456";

const failures = [];
let cookie = "";
let passed = 0;

function check(condition, label) {
  if (condition) {
    passed += 1;
    console.log(`✓ ${label}`);
  } else {
    failures.push(label);
    console.error(`✗ ${label}`);
  }
}

async function jsonFetch(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    redirect: "manual",
    ...options,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers ?? {}),
    },
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    // HTML 响应
  }
  return { res, text, data };
}

async function main() {
  // 1. 未登录访问 /admin 跳登录页
  {
    const { res } = await jsonFetch("/admin");
    const location = res.headers.get("location") ?? "";
    check(
      [302, 307, 308].includes(res.status) && location.includes("/admin/login"),
      `未登录访问 /admin 跳转登录页（${res.status}）`,
    );
  }

  // 2. 登录页可访问
  {
    const { res, text } = await jsonFetch("/admin/login");
    check(res.status === 200 && text.includes("管理员登录"), "登录页返回 200");
  }

  // 3. 错误密码 401
  {
    const { res } = await jsonFetch("/api/auth/admin/login", {
      method: "POST",
      body: JSON.stringify({ password: "wrong-password" }),
    });
    check(res.status === 401, "错误密码返回 401");
  }

  // 4. 正确密码 → 会话 Cookie
  {
    const { res } = await jsonFetch("/api/auth/admin/login", {
      method: "POST",
      body: JSON.stringify({ password: PASSWORD }),
    });
    const cookies = res.headers.getSetCookie();
    const session = cookies.find((item) => item.startsWith("kb_admin="));
    if (session) cookie = session.split(";")[0];
    check(res.status === 200 && Boolean(cookie), "登录成功并下发 kb_admin");
  }

  // 5. 内容列表：分组 + noindex
  {
    const { res, text } = await jsonFetch("/admin");
    check(res.status === 200, "登录后访问 /admin 返回 200");
    check(text.includes("demo-post"), "列表包含独立文章 demo-post");
    check(
      text.includes("react-18-upgrade") && text.includes("01-concurrent-rendering"),
      "列表按系列分组展示 index 与章节",
    );
    const robots = res.headers.get("x-robots-tag") ?? "";
    check(robots.includes("noindex"), "管理页响应带 X-Robots-Tag: noindex");
  }

  // 6. 读取文件
  let original = null;
  let file = null;
  {
    const { res, data } = await jsonFetch(
      "/api/admin/file?path=" + encodeURIComponent("content/pitfalls/demo-post.md"),
    );
    file = data;
    check(res.status === 200 && data?.sha, "读取文件成功并返回 sha");
    check(
      Array.isArray(data?.unknownFields) && data.unknownFields.includes("customField"),
      "未知字段 customField 被识别并保留",
    );

    const stateRes = await fetch(`${MOCK}/__state/content/pitfalls/demo-post.md`);
    original = await stateRes.json();
    check(stateRes.ok && original.text.includes("customField"), "mock 存在原始文件");
  }

  // 7. 过期 sha → 409
  {
    const { res } = await jsonFetch("/api/admin/save", {
      method: "POST",
      body: JSON.stringify({
        path: file.path,
        sha: "stale-sha-0000",
        meta: file.meta,
        body: file.body,
      }),
    });
    check(res.status === 409, "过期 sha 保存返回 409 冲突");
  }

  // 8. 正确 sha 保存且格式往返逐字节一致
  let newSha = null;
  {
    const { res, data } = await jsonFetch("/api/admin/save", {
      method: "POST",
      body: JSON.stringify({
        path: file.path,
        sha: file.sha,
        meta: file.meta,
        body: file.body,
      }),
    });
    newSha = data?.sha;
    check(res.status === 200 && data?.ok, "带正确 sha 保存成功");
    check(
      typeof data?.message === "string" &&
        data.message.includes("Vercel 将在约 1–3 分钟内自动部署"),
      "保存提示为「已提交，部署中」而非「已发布」",
    );

    const afterRes = await fetch(`${MOCK}/__state/content/pitfalls/demo-post.md`);
    const after = await afterRes.json();
    check(after.text === original.text, "不改内容保存后 git diff 为空（逐字节一致）");

    const putsRes = await fetch(`${MOCK}/__puts`);
    const puts = await putsRes.json();
    const last = puts.at(-1);
    check(
      last?.message === "content: update demo-post",
      `提交信息为 content: update demo-post（实际：${last?.message}）`,
    );
  }

  // 9. 旧 sha 再次保存 → 409（乐观锁在更新后依然生效）
  {
    const { res } = await jsonFetch("/api/admin/save", {
      method: "POST",
      body: JSON.stringify({
        path: file.path,
        sha: file.sha,
        meta: file.meta,
        body: file.body,
      }),
    });
    check(res.status === 409, "更新后使用旧 sha 保存返回 409");
  }

  // 10. 已存在路径不带 sha 新建 → 422
  {
    const { res } = await jsonFetch("/api/admin/save", {
      method: "POST",
      body: JSON.stringify({
        path: file.path,
        meta: { ...file.meta, series: undefined },
        body: file.body,
      }),
    });
    check(res.status === 422, "已存在路径不带 sha 保存返回 422");
  }

  // 11. 新建独立文章
  {
    const meta = {
      title: "冒烟新建文章",
      date: "2026-12-11",
      column: "insights",
      summary: "由冒烟脚本创建，仅写入 mock。",
      tags: ["测试"],
      draft: false,
    };
    const { res, data } = await jsonFetch("/api/admin/save", {
      method: "POST",
      body: JSON.stringify({
        path: "content/insights/mock-new.md",
        meta,
        body: "新建文章的正文。",
      }),
    });
    check(res.status === 200 && data?.ok, "新建独立文章成功");

    const stateRes = await fetch(`${MOCK}/__state/content/insights/mock-new.md`);
    const state = await stateRes.json();
    check(
      state.text?.startsWith('---\ntitle: "冒烟新建文章"\n'),
      "新建文件按规范顺序序列化（title 首行、引号正确）",
    );
    check(!state.text?.includes("draft: false"), "draft: false 不写入文件");
  }

  // 12. schema 校验失败 → 422 可读 issues
  {
    const { res, data } = await jsonFetch("/api/admin/save", {
      method: "POST",
      body: JSON.stringify({
        path: "content/insights/bad.md",
        meta: {
          title: "短",
          date: "2026-12-11",
          column: "insights",
          summary: "x",
          tags: [],
        },
        body: "正文",
      }),
    });
    check(res.status === 422 && Array.isArray(data?.issues), "schema 校验失败返回 422 + issues");
  }

  // 13. 正文超过 1 MB → 422
  {
    const { res } = await jsonFetch("/api/admin/save", {
      method: "POST",
      body: JSON.stringify({
        path: "content/insights/too-big.md",
        meta: {
          title: "超大正文测试",
          date: "2026-12-11",
          column: "insights",
          summary: "测试 1MB 上限。",
          tags: ["测试"],
        },
        body: "汉".repeat(1_000_001),
      }),
    });
    check(res.status === 422 || res.status === 413, "正文超过 1 MB 被拒绝");
  }

  // 14. 未登录保存 → 401
  {
    const savedCookie = cookie;
    cookie = "";
    const { res } = await jsonFetch("/api/admin/save", {
      method: "POST",
      body: JSON.stringify({ path: file.path, meta: file.meta, body: file.body }),
    });
    cookie = savedCookie;
    check(res.status === 401, "未登录调用保存 API 返回 401 JSON");
  }

  // 15. 编辑页 / 新建页可渲染
  {
    const edit = await jsonFetch("/admin/edit/pitfalls/demo-post");
    check(
      edit.res.status === 200 &&
        edit.text.includes("编辑内容") &&
        edit.text.includes("保存到 GitHub"),
      "编辑页渲染表单",
    );

    const fresh = await jsonFetch("/admin/new?column=insights");
    check(
      fresh.res.status === 200 && fresh.text.includes("新建文章"),
      "新建页渲染表单",
    );
  }

  console.log(`\n通过 ${passed} 项，失败 ${failures.length} 项`);
  if (failures.length > 0) {
    for (const label of failures) console.error(`  - ${label}`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error("冒烟脚本异常：", error);
  process.exit(1);
});
