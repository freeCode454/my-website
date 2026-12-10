/**
 * 内容规范机器校验（docs/acceptance-checklist-v0.1.md B-03）。
 *
 * 硬校验完全复用 lib/content/load.ts —— frontmatter schema、栏目/系列与目录一致、
 * seriesOrder 与文件名序号一致且连续、slug 唯一、正文不手写 h1；
 * 任何一条不通过都直接失败，阻断构建。
 *
 * 这里只补两类「仅提示、不阻断」的告警：
 *   1. 未知扩展字段（schema 是 passthrough，原样保留，但需要人工确认）；
 *   2. 提示词正文 {{变量}} 与 promptVariables 的一致性（验收清单 0.3-4）。
 */
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { getContentIndex } from "@/lib/content/load";
import { KNOWN_META_FIELDS } from "@/lib/content/schema";

const CONTENT_DIR = path.join(process.cwd(), "content");
const KNOWN = new Set<string>(KNOWN_META_FIELDS);
const VARIABLE_RE = /\{\{\s*([A-Za-z0-9_-]+)\s*\}\}/g;

function listMarkdownFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listMarkdownFiles(abs));
      continue;
    }
    if (entry.isFile() && entry.name.endsWith(".md")) out.push(abs);
  }
  return out;
}

function toRelative(abs: string): string {
  return path.relative(process.cwd(), abs).split(path.sep).join("/");
}

function collectWarnings(): string[] {
  const warnings: string[] = [];

  for (const abs of listMarkdownFiles(CONTENT_DIR)) {
    const rel = toRelative(abs);
    const { data, content } = matter(fs.readFileSync(abs, "utf8"));

    const unknown = Object.keys(data).filter((key) => !KNOWN.has(key));
    if (unknown.length > 0) {
      warnings.push(`${rel}: 未知扩展字段 ${unknown.join("、")}（已原样保留）`);
    }

    if (data.column === "prompts") {
      const used = new Set<string>();
      for (const match of content.matchAll(VARIABLE_RE)) used.add(match[1]);
      const declared = new Set<string>(
        Array.isArray(data.promptVariables)
          ? data.promptVariables.filter(
              (value: unknown): value is string => typeof value === "string",
            )
          : [],
      );

      const undeclared = [...used].filter((name) => !declared.has(name));
      const unused = [...declared].filter((name) => !used.has(name));
      if (undeclared.length > 0) {
        warnings.push(
          `${rel}: 正文使用了未声明的变量 ${undeclared
            .map((name) => `{{${name}}}`)
            .join("、")}`,
        );
      }
      if (unused.length > 0) {
        warnings.push(
          `${rel}: promptVariables 声明了正文未使用的变量 ${unused
            .map((name) => `{{${name}}}`)
            .join("、")}`,
        );
      }
    }
  }

  return warnings;
}

function main(): void {
  let index;
  try {
    index = getContentIndex();
  } catch (error) {
    console.error("✗ 内容校验失败（阻断构建）：");
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }

  const warnings = collectWarnings();
  const published = index.articles.length + index.series.length + index.chapters.length;

  console.log(
    `✓ 内容校验通过：独立文章 ${index.articles.length} / 系列 ${index.series.length} / 章节 ${index.chapters.length}（共 ${published} 个可索引页面，草稿 ${index.draftCount} 个未发布）`,
  );

  if (warnings.length > 0) {
    console.warn(`⚠ ${warnings.length} 条告警（仅提示，不阻断）：`);
    for (const warning of warnings) console.warn(`  - ${warning}`);
  }
}

main();
