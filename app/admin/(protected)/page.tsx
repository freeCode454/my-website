import type { Metadata } from "next";
import Link from "next/link";
import { COLUMNS, type ColumnInfo } from "@/lib/content/columns";
import { isAllowedContentPath } from "@/lib/content/placement";
import { GitHubError, listContentFiles } from "@/lib/github/client";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "内容管理",
  robots: { index: false, follow: false },
};

/**
 * 内容文件列表（验收 F-17）：读 GitHub 仓库最新文件树，按栏目/系列分组。
 * 读的是 GitHub 而不是构建快照，保存后立刻能看到最新路径（架构 5.3）。
 */

interface FileItem {
  path: string;
  size: number;
}

interface SeriesGroup {
  slug: string;
  index?: FileItem;
  chapters: FileItem[];
}

interface ColumnGroup {
  column: ColumnInfo;
  articles: FileItem[];
  series: SeriesGroup[];
}

function fileName(path: string): string {
  return path.split("/").pop()?.replace(/\.md$/, "") ?? path;
}

/** content/pitfalls/foo.md → /admin/edit/pitfalls/foo */
function editHref(path: string): string {
  const parts = path.split("/").slice(1);
  parts[parts.length - 1] = parts[parts.length - 1].replace(/\.md$/, "");
  return `/admin/edit/${parts.map(encodeURIComponent).join("/")}`;
}

function groupFiles(files: FileItem[]): {
  groups: ColumnGroup[];
  skipped: FileItem[];
} {
  const map = new Map<string, ColumnGroup>();
  for (const column of COLUMNS) {
    map.set(column.id, { column, articles: [], series: [] });
  }
  const seriesMap = new Map<string, SeriesGroup>();
  const skipped: FileItem[] = [];

  for (const file of files) {
    if (!isAllowedContentPath(file.path)) {
      skipped.push(file);
      continue;
    }
    const segments = file.path.split("/");
    const columnId = segments[1];
    const group = map.get(columnId);
    if (!group) {
      skipped.push(file);
      continue;
    }

    const rest = segments.slice(2);
    if (rest.length === 1) {
      group.articles.push(file);
      continue;
    }

    const seriesSlug = rest[0];
    const seriesKey = `${columnId}/${seriesSlug}`;
    let series = seriesMap.get(seriesKey);
    if (!series) {
      series = { slug: seriesSlug, chapters: [] };
      seriesMap.set(seriesKey, series);
      group.series.push(series);
    }
    if (rest[1] === "index.md") {
      series.index = file;
    } else {
      series.chapters.push(file);
    }
  }

  const groups = COLUMNS.map((column) => map.get(column.id)!);
  for (const group of groups) {
    group.articles.sort((a, b) => a.path.localeCompare(b.path));
    group.series.sort((a, b) => a.slug.localeCompare(b.slug));
    for (const series of group.series) {
      series.chapters.sort((a, b) => a.path.localeCompare(b.path));
    }
  }
  return { groups, skipped };
}

function GitHubErrorPanel({ error }: { error: GitHubError }) {
  return (
    <div className={styles.errorPanel} role="alert">
      <h2 className={styles.errorTitle}>无法读取内容仓库</h2>
      <p className={styles.errorText}>{error.message}</p>
      <p className={styles.errorHint}>
        检查 Vercel 环境变量：GITHUB_TOKEN（fine-grained，Contents: Read and
        write）、GITHUB_OWNER、GITHUB_REPO、GITHUB_BRANCH。修改后需要重新部署。
        公开站点不受影响。
      </p>
    </div>
  );
}

export default async function AdminHomePage() {
  let files: FileItem[] | null = null;
  let error: GitHubError | null = null;

  try {
    files = await listContentFiles();
  } catch (caught) {
    if (caught instanceof GitHubError) {
      error = caught;
    } else {
      error = new GitHubError("读取内容列表失败，请稍后重试", 0, "github_error");
    }
  }

  const total = files?.length ?? 0;
  const { groups, skipped } = groupFiles(files ?? []);
  const articleCount = groups.reduce((sum, g) => sum + g.articles.length, 0);
  const seriesCount = groups.reduce((sum, g) => sum + g.series.length, 0);
  const chapterCount = groups.reduce(
    (sum, g) =>
      sum + g.series.reduce((count, series) => count + series.chapters.length, 0),
    0,
  );

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1 className={styles.title}>内容管理</h1>
        <p className={styles.desc}>
          列表来自 GitHub 上的最新内容；保存是一次 GitHub 提交，Vercel
          将在约 1–3 分钟内自动部署。图片请走本地 Git 放到
          <code> public/images/&lt;栏目&gt;/&lt;slug&gt;/</code>，首版不提供上传。
        </p>
      </header>

      {error ? (
        <GitHubErrorPanel error={error} />
      ) : (
        <>
          <p className={styles.counts}>
            共 <strong>{total}</strong> 个 .md 文件：独立文章 {articleCount}、系列{" "}
            {seriesCount}、章节 {chapterCount}
            {skipped.length > 0 ? `；另有 ${skipped.length} 个路径不在编辑范围` : ""}
          </p>

          {groups.map((group) => {
            const entryCount = group.articles.length + group.series.length;
            return (
              <section
                key={group.column.id}
                className={styles.group}
                data-column={group.column.id}
              >
                <div className={styles.groupHead}>
                  <h2 className={styles.groupTitle}>
                    <span className={styles.groupChar} aria-hidden="true">
                      {group.column.char}
                    </span>
                    {group.column.name}
                    <span className={styles.groupCount}>{entryCount} 项</span>
                  </h2>
                  <Link
                    className={styles.newLink}
                    href={`/admin/new?column=${group.column.id}`}
                  >
                    在此栏目新建文章
                  </Link>
                </div>

                {entryCount === 0 ? (
                  <p className={styles.empty}>暂无内容。</p>
                ) : (
                  <ul className={styles.list}>
                    {group.articles.map((file) => (
                      <li key={file.path} className={styles.row}>
                        <Link className={styles.rowLink} href={editHref(file.path)}>
                          {fileName(file.path)}
                        </Link>
                        <span className={styles.rowMeta}>
                          独立文章 · {file.path}
                        </span>
                      </li>
                    ))}

                    {group.series.map((series) => (
                      <li key={series.slug} className={styles.seriesItem}>
                        <div className={styles.seriesHead}>
                          {series.index ? (
                            <Link
                              className={styles.seriesLink}
                              href={editHref(series.index.path)}
                            >
                              系列 · {series.slug}
                            </Link>
                          ) : (
                            <span className={styles.seriesBroken}>
                              系列 · {series.slug}（缺少 index.md）
                            </span>
                          )}
                          <span className={styles.rowMeta}>
                            {series.chapters.length} 章
                          </span>
                        </div>
                        <ul className={styles.chapters}>
                          {series.chapters.map((chapter) => (
                            <li key={chapter.path} className={styles.chapterRow}>
                              <Link
                                className={styles.chapterLink}
                                href={editHref(chapter.path)}
                              >
                                {fileName(chapter.path)}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}

          {skipped.length > 0 ? (
            <section className={styles.group}>
              <h2 className={styles.groupTitle}>不在首版编辑范围的路径</h2>
              <ul className={styles.list}>
                {skipped.map((file) => (
                  <li key={file.path} className={styles.row}>
                    <span className={styles.rowMeta}>{file.path}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
