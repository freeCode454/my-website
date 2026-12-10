import Link from "next/link";
import { COLUMN_MAP } from "@/lib/content/columns";
import {
  getNodeHref,
  getNodeReading,
  type ContentNode,
} from "@/lib/content/load";
import { renderMarkdown, withSectionNumbers } from "@/lib/content/render";
import { formatDate, formatNumber } from "@/lib/format";
import { SITE } from "@/lib/site";
import { ArticleToc } from "./article-toc";
import { CodeCopy } from "./code-copy";
import { MobileToc } from "./mobile-toc";
import { ReadingControls } from "./reading-controls";
import { ReadingProgress } from "./reading-progress";
import styles from "./article-view.module.css";

const PRICING_LABEL: Record<string, string> = {
  free: "免费",
  freemium: "免费增值",
  paid: "付费",
};

interface ArticleViewProps {
  node: ContentNode;
  /** 章节页传入所属系列，用于面包屑、章节定位与上下章导航 */
  series?: ContentNode;
}

export async function ArticleView({ node, series }: ArticleViewProps) {
  const column = COLUMN_MAP[node.column];
  const { html, toc } = await renderMarkdown(node.body, {
    withCopyButtons: node.column === "prompts",
    cacheKey: node.filePath,
  });

  const tocItems = withSectionNumbers(toc);
  const hasToc = tocItems.length > 0;
  const reading = getNodeReading(node);
  const meta = node.meta;

  const chapters = node.kind === "series" ? (node.chapters ?? []) : [];
  const seriesChapters =
    node.kind === "chapter" ? (series?.chapters ?? []) : [];
  const position =
    node.kind === "chapter"
      ? seriesChapters.findIndex((chapter) => chapter.slug === node.slug)
      : -1;
  const prevChapter = position > 0 ? seriesChapters[position - 1] : undefined;
  const nextChapter =
    position >= 0 && position < seriesChapters.length - 1
      ? seriesChapters[position + 1]
      : undefined;

  const crumbs = [
    { href: "/", label: "首页" },
    { href: `/${column.id}`, label: column.name },
  ];
  if (node.kind === "chapter" && series) {
    crumbs.push({ href: getNodeHref(series), label: series.meta.title });
  }

  return (
    <>
      <ReadingProgress />

      <nav className={`wrap ${styles.crumbs}`} aria-label="面包屑">
        <ol>
          {crumbs.map((crumb) => (
            <li key={crumb.href}>
              <Link href={crumb.href}>{crumb.label}</Link>
            </li>
          ))}
          <li aria-current="page">{meta.title}</li>
        </ol>
      </nav>

      <div
        className={`wrap ${styles.reading} ${
          hasToc ? "" : styles.readingNoToc
        }`}
      >
        {hasToc ? <ArticleToc items={tocItems} /> : null}

        <div className={styles.articleCol}>
          {hasToc ? <MobileToc items={tocItems} /> : null}

          <article
            className={styles.paper}
            data-column={node.column}
            data-pagefind-body
          >
            <div className={styles.paperInner}>
              <div className={styles.paperTop}>
                <span className={styles.badge}>
                  <span className={styles.badgeChar} aria-hidden="true">
                    {column.char}
                  </span>
                  {column.name}
                </span>
                <ReadingControls />
              </div>

              <header className={styles.header}>
                {node.kind === "chapter" && series ? (
                  <p className={styles.seriesLine}>
                    <Link href={getNodeHref(series)}>{series.meta.title}</Link>
                    <span>
                      第 {node.order} 章 / 共 {seriesChapters.length} 章
                    </span>
                  </p>
                ) : null}

                <h1 className={styles.title}>{meta.title}</h1>

                <div className={styles.meta}>
                  <span className={styles.author}>
                    <span className={styles.avatar} aria-hidden="true">
                      禾
                    </span>
                    {SITE.author}
                  </span>
                  <span>
                    发布于{" "}
                    <time dateTime={formatDate(meta.date)}>
                      {formatDate(meta.date)}
                    </time>
                  </span>
                  {meta.updated ? (
                    <span>
                      更新于{" "}
                      <time dateTime={formatDate(meta.updated)}>
                        {formatDate(meta.updated)}
                      </time>
                    </span>
                  ) : null}
                  <span>{formatNumber(reading.chars)} 字</span>
                  <span>约 {reading.minutes} 分钟读完</span>
                </div>

                <ul className={styles.tags}>
                  {meta.tags.map((tag) => (
                    <li key={tag}>{tag}</li>
                  ))}
                </ul>

                {node.column === "prompts" ? (
                  <dl className={styles.spec}>
                    <div>
                      <dt>适用模型</dt>
                      <dd>{meta.promptModels?.join(" / ")}</dd>
                    </div>
                    <div>
                      <dt>场景</dt>
                      <dd>{meta.promptScenes?.join("、")}</dd>
                    </div>
                    <div>
                      <dt>变量</dt>
                      <dd>
                        {meta.promptVariables?.length
                          ? meta.promptVariables.map((variable) => (
                              <code key={variable}>{`{{${variable}}}`}</code>
                            ))
                          : "无"}
                      </dd>
                    </div>
                    <div>
                      <dt>版本</dt>
                      <dd>v{meta.promptVersion}</dd>
                    </div>
                  </dl>
                ) : null}

                {node.column === "tools" ? (
                  <dl className={styles.spec}>
                    <div>
                      <dt>官网</dt>
                      <dd>
                        {meta.toolUrl ? (
                          <a
                            href={meta.toolUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {meta.toolUrl}
                          </a>
                        ) : null}
                      </dd>
                    </div>
                    <div>
                      <dt>平台</dt>
                      <dd>{meta.toolPlatforms?.join(" / ")}</dd>
                    </div>
                    <div>
                      <dt>价格</dt>
                      <dd>
                        {meta.toolPricing
                          ? PRICING_LABEL[meta.toolPricing]
                          : ""}
                      </dd>
                    </div>
                    <div>
                      <dt>开源</dt>
                      <dd>{meta.toolOpenSource ? "是" : "否"}</dd>
                    </div>
                  </dl>
                ) : null}
              </header>

              <div className={styles.rule} aria-hidden="true">
                <span />
              </div>

              <div
                id="article-body"
                className={styles.body}
                dangerouslySetInnerHTML={{ __html: html }}
              />

              {chapters.length > 0 ? (
                <ChapterList chapters={chapters} />
              ) : null}

              <footer className={styles.foot}>
                <span>
                  {meta.updated
                    ? `最后更新于 ${formatDate(meta.updated)}`
                    : `发布于 ${formatDate(meta.date)}`}
                </span>
                <span>
                  全文 {formatNumber(reading.chars)} 字 · {SITE.license}
                </span>
              </footer>
            </div>
          </article>

          {node.kind === "chapter" && series ? (
            <nav className={styles.pager} aria-label="系列内导航">
              {prevChapter ? (
                <Link
                  className={styles.pagerItem}
                  href={getNodeHref(prevChapter)}
                >
                  <span>上一章</span>
                  <strong>{prevChapter.meta.title}</strong>
                </Link>
              ) : (
                <span className={styles.pagerEmpty} aria-hidden="true" />
              )}

              <Link className={styles.pagerIndex} href={getNodeHref(series)}>
                系列目录
              </Link>

              {nextChapter ? (
                <Link
                  className={`${styles.pagerItem} ${styles.pagerNext}`}
                  href={getNodeHref(nextChapter)}
                >
                  <span>下一章</span>
                  <strong>{nextChapter.meta.title}</strong>
                </Link>
              ) : (
                <span className={styles.pagerEmpty} aria-hidden="true" />
              )}
            </nav>
          ) : null}

          {node.kind !== "chapter" ? (
            <p className={styles.back}>
              <Link href={`/${column.id}`}>← 回到「{column.name}」栏目</Link>
            </p>
          ) : null}
        </div>
      </div>

      {node.column === "prompts" ? <CodeCopy /> : null}
    </>
  );
}

function ChapterList({ chapters }: { chapters: ContentNode[] }) {
  return (
    <section className={styles.chapters} aria-labelledby="series-chapters">
      <header className={styles.chaptersHead}>
        <h2 id="series-chapters">系列章节</h2>
        <p>共 {chapters.length} 章，按顺序阅读</p>
      </header>
      <ol className={styles.chapterList}>
        {chapters.map((chapter) => (
          <li key={chapter.slug}>
            <Link href={getNodeHref(chapter)}>
              <span className={styles.chapterNum}>
                {String(chapter.order).padStart(2, "0")}
              </span>
              <span className={styles.chapterText}>
                <span className={styles.chapterTitle}>
                  {chapter.meta.title}
                </span>
                <span className={styles.chapterSummary}>
                  {chapter.meta.summary}
                </span>
              </span>
              <span className={styles.chapterArrow} aria-hidden="true">
                →
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
