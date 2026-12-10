import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { COLUMNS, type Column, type ColumnInfo } from "./columns";
import { postMetaSchema, type PostMeta } from "./schema";
import { countChars, readingMinutes } from "@/lib/format";

export type ContentKind = "article" | "series" | "chapter";

export interface ContentNode {
  kind: ContentKind;
  column: Column;
  slug: string;
  /** 相对项目根目录的路径，用于报错定位与渲染缓存 */
  filePath: string;
  meta: PostMeta;
  /** 不含 frontmatter 的 Markdown 正文 */
  body: string;
  /** 仅章节节点：所属系列 slug */
  seriesSlug?: string;
  /** 仅章节节点：系列内序号（从 1 开始） */
  order?: number;
  /** 仅系列节点：按 seriesOrder 升序的公开章节 */
  chapters?: ContentNode[];
}

export interface ContentIndex {
  /** 独立文章 */
  articles: ContentNode[];
  /** 系列（index.md），chapters 已挂载 */
  series: ContentNode[];
  /** 全部公开章节，扁平存放 */
  chapters: ContentNode[];
  /** 标记为 draft 的文件数 */
  draftCount: number;
}

export interface ContentStats {
  postCount: number;
  columnCount: number;
  seriesCount: number;
  totalChars: number;
  latest: ContentNode | null;
}

const CONTENT_DIR = path.join(process.cwd(), "content");
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** 跳过代码围栏后，判断正文里是否手写了一级标题 */
function hasTopLevelH1(body: string): boolean {
  let inFence = false;
  for (const line of body.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (!inFence && /^#\s+\S/.test(line)) return true;
  }
  return false;
}

function fail(filePath: string, message: string): never {
  throw new Error(`[content] ${filePath}: ${message}`);
}

function toRelative(absPath: string): string {
  return path.relative(process.cwd(), absPath).split(path.sep).join("/");
}

function parseFile(absPath: string): { meta: PostMeta; body: string } {
  const relPath = toRelative(absPath);
  const raw = fs.readFileSync(absPath, "utf8");
  const { data, content } = matter(raw);

  const result = postMetaSchema.safeParse(data);
  if (!result.success) {
    const detail = result.error.issues
      .map((issue) => `${issue.path.join(".") || "(frontmatter)"}: ${issue.message}`)
      .join("；");
    fail(relPath, `frontmatter 不符合 content-spec：${detail}`);
  }

  const body = content.trim();
  if (hasTopLevelH1(body)) {
    fail(relPath, "正文不要手写一级标题（h1），标题请写在 frontmatter 的 title 里");
  }

  return { meta: result.data, body };
}

function byDateDesc(a: ContentNode, b: ContentNode): number {
  return (
    b.meta.date.getTime() - a.meta.date.getTime() ||
    a.filePath.localeCompare(b.filePath)
  );
}

function loadSeries(column: ColumnInfo, seriesDir: string): {
  series: ContentNode | null;
  chapters: ContentNode[];
  draftCount: number;
} {
  const seriesSlug = path.basename(seriesDir);
  const relDir = toRelative(seriesDir);

  if (!SLUG_RE.test(seriesSlug)) {
    fail(relDir, "系列目录名只能是小写字母、数字与连字符");
  }

  const entries = fs
    .readdirSync(seriesDir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name));

  if (entries.some((entry) => entry.isDirectory())) {
    fail(relDir, "系列目录内不允许再嵌套目录");
  }

  const indexPath = path.join(seriesDir, "index.md");
  if (!fs.existsSync(indexPath)) {
    fail(relDir, "系列目录缺少 index.md");
  }

  const { meta: indexMeta, body: indexBody } = parseFile(indexPath);
  if (indexMeta.column !== column.id) {
    fail(toRelative(indexPath), `column 应为 ${column.id}，与所在目录保持一致`);
  }
  if (indexMeta.series !== seriesSlug) {
    fail(
      toRelative(indexPath),
      `series 应为 ${seriesSlug}，与所在目录保持一致`,
    );
  }
  if (indexMeta.seriesOrder !== 0) {
    fail(toRelative(indexPath), "系列 index.md 的 seriesOrder 必须为 0");
  }

  const chapterNodes: ContentNode[] = [];
  const seenSlugs = new Set<string>();
  let draftCount = 0;

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
    if (entry.name === "index.md") continue;

    const slug = entry.name.slice(0, -3);
    const chapterPath = path.join(seriesDir, entry.name);
    const { meta, body } = parseFile(chapterPath);

    if (meta.column !== column.id) {
      fail(toRelative(chapterPath), `column 应为 ${column.id}，与所在目录保持一致`);
    }
    if (meta.series !== seriesSlug) {
      fail(
        toRelative(chapterPath),
        `series 应为 ${seriesSlug}，与所在目录保持一致`,
      );
    }
    if (meta.seriesOrder === undefined || meta.seriesOrder < 1) {
      fail(toRelative(chapterPath), "章节的 seriesOrder 必须是 1 起的整数");
    }

    const expectedPrefix = `${String(meta.seriesOrder).padStart(2, "0")}-`;
    if (!slug.startsWith(expectedPrefix)) {
      fail(
        toRelative(chapterPath),
        `文件名需以 ${expectedPrefix} 开头，与 seriesOrder 保持一致`,
      );
    }
    if (seenSlugs.has(slug)) {
      fail(toRelative(chapterPath), "同一系列内章节 slug 重复");
    }
    seenSlugs.add(slug);

    if (meta.draft) {
      draftCount += 1;
      continue;
    }

    chapterNodes.push({
      kind: "chapter",
      column: column.id,
      slug,
      filePath: toRelative(chapterPath),
      meta,
      body,
      seriesSlug,
      order: meta.seriesOrder,
    });
  }

  chapterNodes.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  chapterNodes.forEach((node, index) => {
    if (node.order !== index + 1) {
      fail(
        node.filePath,
        `seriesOrder 需要从 1 开始连续编号，期望 ${index + 1}，实际 ${node.order}`,
      );
    }
  });

  if (indexMeta.draft) {
    // 系列本身是草稿：整组内容都不发布。
    return { series: null, chapters: [], draftCount: draftCount + 1 };
  }

  return {
    series: {
      kind: "series",
      column: column.id,
      slug: seriesSlug,
      filePath: toRelative(indexPath),
      meta: indexMeta,
      body: indexBody,
      chapters: chapterNodes,
    },
    chapters: chapterNodes,
    draftCount,
  };
}

function loadAll(): ContentIndex {
  const articles: ContentNode[] = [];
  const seriesList: ContentNode[] = [];
  const chapters: ContentNode[] = [];
  let draftCount = 0;

  for (const column of COLUMNS) {
    const columnDir = path.join(CONTENT_DIR, column.id);
    if (!fs.existsSync(columnDir)) continue;

    const entries = fs
      .readdirSync(columnDir, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name));
    const seenSlugs = new Set<string>();

    for (const entry of entries) {
      if (entry.isDirectory()) {
        const slug = entry.name;
        const { series, chapters: seriesChapters, draftCount: seriesDrafts } =
          loadSeries(column, path.join(columnDir, slug));
        if (seenSlugs.has(slug)) {
          fail(toRelative(path.join(columnDir, slug)), "与同栏目下其他内容 slug 冲突");
        }
        seenSlugs.add(slug);
        draftCount += seriesDrafts;
        if (series) {
          seriesList.push(series);
          chapters.push(...seriesChapters);
        }
        continue;
      }

      if (!entry.isFile() || !entry.name.endsWith(".md")) continue;

      if (entry.name === "index.md") {
        fail(toRelative(path.join(columnDir, entry.name)), "index.md 只能出现在系列目录里");
      }

      const slug = entry.name.slice(0, -3);
      const articlePath = path.join(columnDir, entry.name);
      const { meta, body } = parseFile(articlePath);

      if (meta.column !== column.id) {
        fail(toRelative(articlePath), `column 应为 ${column.id}，与所在目录保持一致`);
      }
      if (meta.series !== undefined || meta.seriesOrder !== undefined) {
        fail(toRelative(articlePath), "独立文章不要填写 series / seriesOrder");
      }
      if (seenSlugs.has(slug)) {
        fail(toRelative(articlePath), "与同栏目下其他内容 slug 冲突");
      }
      seenSlugs.add(slug);

      if (meta.draft) {
        draftCount += 1;
        continue;
      }

      articles.push({
        kind: "article",
        column: column.id,
        slug,
        filePath: toRelative(articlePath),
        meta,
        body,
      });
    }
  }

  articles.sort(byDateDesc);
  seriesList.sort(byDateDesc);
  chapters.sort(byDateDesc);

  return { articles, series: seriesList, chapters, draftCount };
}

let productionCache: ContentIndex | null = null;

/** 读取全站内容索引。开发态每次重扫文件，生产态只构建一次。 */
export function getContentIndex(): ContentIndex {
  if (process.env.NODE_ENV === "production") {
    productionCache ??= loadAll();
    return productionCache;
  }
  return loadAll();
}

/** 文章 + 章节，按日期倒序 */
export function getPosts(): ContentNode[] {
  const { articles, chapters } = getContentIndex();
  return [...articles, ...chapters].sort(byDateDesc);
}

export function getLatestPosts(limit = 10): ContentNode[] {
  return getPosts().slice(0, limit);
}

export function getColumnPosts(column: Column): ContentNode[] {
  return getPosts().filter((node) => node.column === column);
}

export function getColumnArticles(column: Column): ContentNode[] {
  return getContentIndex().articles.filter((node) => node.column === column);
}

export function getColumnSeries(column: Column): ContentNode[] {
  return getContentIndex().series.filter((node) => node.column === column);
}

/** 栏目页列表：独立文章与系列混排，按日期倒序 */
export function getColumnEntries(column: Column): ContentNode[] {
  return [...getColumnArticles(column), ...getColumnSeries(column)].sort(
    byDateDesc,
  );
}

export function getColumnCount(column: Column): number {
  return getColumnPosts(column).length;
}

/** 取独立文章或系列（系列返回带 chapters 的节点） */
export function getNode(column: Column, slug: string): ContentNode | undefined {
  const { articles, series } = getContentIndex();
  return (
    articles.find((node) => node.column === column && node.slug === slug) ??
    series.find((node) => node.column === column && node.slug === slug)
  );
}

export function getChapterNode(
  column: Column,
  seriesSlug: string,
  chapterSlug: string,
): ContentNode | undefined {
  return getContentIndex().chapters.find(
    (node) =>
      node.column === column &&
      node.seriesSlug === seriesSlug &&
      node.slug === chapterSlug,
  );
}

export function getSeriesNode(
  column: Column,
  seriesSlug: string,
): ContentNode | undefined {
  return getContentIndex().series.find(
    (node) => node.column === column && node.slug === seriesSlug,
  );
}

/** generateStaticParams 用：栏目下可静态生成的 /<column>/<slug> */
export function getColumnSlugs(column: Column): string[] {
  return [
    ...getColumnArticles(column).map((node) => node.slug),
    ...getColumnSeries(column).map((node) => node.slug),
  ];
}

/** generateStaticParams 用：栏目下可静态生成的 /<column>/<series>/<chapter> */
export function getColumnChapterParams(
  column: Column,
): { series: string; chapter: string }[] {
  return getColumnSeries(column).flatMap((node) =>
    (node.chapters ?? []).map((chapter) => ({
      series: node.slug,
      chapter: chapter.slug,
    })),
  );
}

export function getNodeHref(node: ContentNode): string {
  if (node.kind === "chapter" && node.seriesSlug) {
    return `/${node.column}/${node.seriesSlug}/${node.slug}`;
  }
  return `/${node.column}/${node.slug}`;
}

const statsCache = new WeakMap<ContentNode, { chars: number; minutes: number }>();

/** 单篇的字数与预计阅读时间 */
export function getNodeReading(node: ContentNode): {
  chars: number;
  minutes: number;
} {
  const cached = statsCache.get(node);
  if (cached) return cached;
  const chars = countChars(node.body);
  const value = { chars, minutes: readingMinutes(chars) };
  statsCache.set(node, value);
  return value;
}

export function getStats(): ContentStats {
  const { series } = getContentIndex();
  const posts = getPosts();
  return {
    postCount: posts.length,
    columnCount: COLUMNS.length,
    seriesCount: series.length,
    totalChars: posts.reduce(
      (total, node) => total + getNodeReading(node).chars,
      0,
    ),
    latest: posts[0] ?? null,
  };
}
