/**
 * 生成 Pagefind 站内搜索索引（替代 `pagefind --site` CLI）。
 *
 * 为什么不用 CLI：CLI 从 `.next/server/app` 的文件路径推导结果 URL，会带上
 * `.html`（如 `/tools/raycast.html`），而 `next start` 只响应无后缀路由，
 * 搜索结果一点就 404。这里改用 Pagefind 的 Node API，逐个文件显式给出干净 URL。
 *
 * 白名单不依赖 Pagefind 的「全站出现过 data-pagefind-body 就跳过其余页面」推断：
 * 只有 HTML 里确实带 `data-pagefind-body` 的页面才会被送进索引，
 * 首页、栏目页、搜索页、管理页与草稿都不会进来（验收 F-13）。
 */
import fs from "node:fs";
import path from "node:path";

const SITE_DIR = path.join(process.cwd(), ".next", "server", "app");
const OUTPUT_PATH = "public/pagefind";
const OUTPUT_DIR = path.join(process.cwd(), OUTPUT_PATH);
/** Next.js 内部产物，不是可访问路由 */
const SKIP_FILES = new Set(["_not-found.html", "_global-error.html"]);

function listHtml(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listHtml(abs));
      continue;
    }
    if (entry.isFile() && entry.name.endsWith(".html")) out.push(abs);
  }
  return out;
}

/** `tools/raycast.html` → `/tools/raycast`；`index.html` → `/`；`a/index.html` → `/a` */
function toUrl(relPath: string): string {
  const withoutExt = relPath.slice(0, -".html".length);
  if (withoutExt === "index") return "/";
  if (withoutExt.endsWith("/index")) return `/${withoutExt.slice(0, -"/index".length)}`;
  return `/${withoutExt}`;
}

async function main(): Promise<void> {
  if (!fs.existsSync(SITE_DIR)) {
    console.error("✗ 未找到 .next/server/app，请先执行 next build");
    process.exit(1);
  }

  // pagefind 只提供 ESM 入口，脚本本身按 CJS 转译，这里必须用动态 import。
  const pagefind = await import("pagefind");

  const { index, errors } = await pagefind.createIndex();
  if (!index) {
    console.error(`✗ Pagefind 索引服务启动失败：${errors.join("；")}`);
    process.exit(1);
  }

  let scanned = 0;
  let indexed = 0;

  for (const abs of listHtml(SITE_DIR).sort()) {
    const rel = path.relative(SITE_DIR, abs).split(path.sep).join("/");
    if (SKIP_FILES.has(path.basename(rel))) continue;
    scanned += 1;

    const content = fs.readFileSync(abs, "utf8");
    if (!content.includes("data-pagefind-body")) continue;

    const url = toUrl(rel);
    const result = await index.addHTMLFile({ url, content });
    if (result.errors.length > 0) {
      console.error(`✗ 索引 ${rel} 失败：${result.errors.join("；")}`);
      await pagefind.close();
      process.exit(1);
    }
    indexed += 1;
  }

  if (indexed === 0) {
    console.error("✗ 没有任何页面带 data-pagefind-body，索引为空");
    await pagefind.close();
    process.exit(1);
  }

  fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
  const written = await index.writeFiles({ outputPath: OUTPUT_PATH });
  await pagefind.close();

  if (written.errors.length > 0) {
    console.error(`✗ 写入索引失败：${written.errors.join("；")}`);
    process.exit(1);
  }

  console.log(
    `✓ Pagefind 索引已生成：扫描 ${scanned} 个页面，索引 ${indexed} 个内容页 → ${OUTPUT_PATH}`,
  );
}

main().catch((error: unknown) => {
  console.error("✗ 生成搜索索引时出错：");
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
