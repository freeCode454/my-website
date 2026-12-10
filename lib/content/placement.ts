import { isColumn } from "./columns";
import type { PostMeta } from "./schema";

/**
 * 内容文件的路径规则（内容规范 §3）与「路径 ↔ frontmatter」一致性校验。
 *
 * 构建期（lib/content/load.ts）与后台保存（app/api/admin/save）共用这一份，
 * 避免出现「后台能存、构建失败」的脏提交（架构 5.4）。
 */

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** 允许的路径形态：栏目/文章、栏目/系列/index.md、栏目/系列/章节 */
export const CONTENT_PATH_RE =
  /^content\/(pitfalls|techniques|prompts|tools|insights)\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)?(?:index|[a-z0-9]+(?:-[a-z0-9]+)*)\.md$/;

/** 路径是否在白名单内（仅看形态，不看 frontmatter） */
export function isAllowedContentPath(relPath: string): boolean {
  return CONTENT_PATH_RE.test(relPath);
}

/**
 * 校验「文件路径 + frontmatter」是否自洽，返回全部问题（空数组表示通过）。
 * 只做单文件就能判定的规则；跨文件规则（slug 唯一、章节序号连续）仍由构建期负责。
 */
export function validatePlacement(relPath: string, meta: PostMeta): string[] {
  const segments = relPath.split("/");
  if (segments[0] !== "content") {
    return ["路径必须以 content/ 开头"];
  }

  const columnDir = segments[1];
  if (!isColumn(columnDir)) {
    return [`未知栏目目录：${columnDir ?? "(缺失)"}`];
  }

  const issues: string[] = [];
  if (meta.column !== columnDir) {
    issues.push(`column 应为 ${columnDir}，与所在目录保持一致`);
  }

  const rest = segments.slice(2);

  if (rest.length === 1) {
    const file = rest[0];
    if (file === "index.md") {
      issues.push("index.md 只能出现在系列目录里");
      return issues;
    }
    if (!file.endsWith(".md") || !SLUG_RE.test(file.slice(0, -3))) {
      issues.push("文件名只能是小写字母、数字与连字符，并以 .md 结尾");
    }
    if (meta.series !== undefined || meta.seriesOrder !== undefined) {
      issues.push("独立文章不要填写 series / seriesOrder");
    }
    return issues;
  }

  if (rest.length === 2) {
    const [seriesDir, file] = rest;
    if (!SLUG_RE.test(seriesDir)) {
      issues.push("系列目录名只能是小写字母、数字与连字符");
    }
    if (meta.series !== seriesDir) {
      issues.push(`series 应为 ${seriesDir}，与所在目录保持一致`);
    }

    if (file === "index.md") {
      if (meta.seriesOrder !== 0) {
        issues.push("系列 index.md 的 seriesOrder 必须为 0");
      }
      return issues;
    }

    const slug = file.slice(0, -3);
    if (!file.endsWith(".md") || !SLUG_RE.test(slug)) {
      issues.push("章节文件名只能是小写字母、数字与连字符，并以 .md 结尾");
    }
    if (meta.seriesOrder === undefined || meta.seriesOrder < 1) {
      issues.push("章节的 seriesOrder 必须是 1 起的整数");
    } else {
      const prefix = `${String(meta.seriesOrder).padStart(2, "0")}-`;
      if (!slug.startsWith(prefix)) {
        issues.push(`文件名需以 ${prefix} 开头，与 seriesOrder 保持一致`);
      }
    }
    return issues;
  }

  issues.push("路径层级只能是 栏目/文章、栏目/系列/index.md 或 栏目/系列/章节");
  return issues;
}
