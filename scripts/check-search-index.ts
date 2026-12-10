/**
 * Pagefind 索引与公开内容的一致性校验（验收清单 B-09 / P-09）。
 *
 * postbuild 里紧跟 pagefind 执行：
 *   - 索引页数必须等于「非 draft 独立文章 + 系列总览 + 章节」的数量；
 *   - 索引语言必须是 zh-cn（中文分词的前提）；
 *   - 索引总体积超过 5 MB 只告警（P-09 是记录项）。
 * 页数或语言不一致直接失败，避免「搜索搜不到」或「草稿被索引」悄悄上线。
 */
import fs from "node:fs";
import path from "node:path";
import { getContentIndex } from "@/lib/content/load";

const OUTPUT_DIR = path.join(process.cwd(), "public", "pagefind");
const ENTRY_FILE = path.join(OUTPUT_DIR, "pagefind-entry.json");
const MAX_BYTES = 5 * 1024 * 1024;

interface PagefindEntry {
  version?: string;
  languages?: Record<string, { page_count?: number }>;
}

function dirSize(dir: string): number {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    total += entry.isDirectory() ? dirSize(abs) : fs.statSync(abs).size;
  }
  return total;
}

function main(): void {
  if (!fs.existsSync(ENTRY_FILE)) {
    console.error(
      "✗ 未找到 public/pagefind/pagefind-entry.json，请先执行 npm run build",
    );
    process.exit(1);
  }

  const entry = JSON.parse(fs.readFileSync(ENTRY_FILE, "utf8")) as PagefindEntry;
  const languages = entry.languages ?? {};
  const indexed = Object.values(languages).reduce(
    (sum, language) => sum + (language.page_count ?? 0),
    0,
  );

  const { articles, series, chapters } = getContentIndex();
  const expected = articles.length + series.length + chapters.length;
  const size = dirSize(OUTPUT_DIR);

  console.log(
    `Pagefind ${entry.version ?? "?"}：语言 ${Object.keys(languages).join(", ") || "无"}，索引 ${indexed} 页，产物 ${(size / 1024).toFixed(1)} KB`,
  );
  console.log(
    `内容目录：文章 ${articles.length} + 系列 ${series.length} + 章节 ${chapters.length} = ${expected} 页`,
  );

  if (indexed !== expected) {
    console.error(
      `✗ B-09 不一致：索引 ${indexed} 页 ≠ 公开内容 ${expected} 页（请检查 data-pagefind-body 与 draft 过滤）`,
    );
    process.exit(1);
  }

  if (!("zh-cn" in languages)) {
    console.error(
      "✗ 索引语言不是 zh-cn：中文分词依赖 <html lang=\"zh-CN\">，请检查构建产物",
    );
    process.exit(1);
  }

  if (size > MAX_BYTES) {
    console.warn(
      `⚠ P-09：索引总体积 ${(size / 1024 / 1024).toFixed(2)} MB 超过 5 MB 预算`,
    );
  }

  console.log("✓ B-09 索引页数与公开内容一致");
}

main();
