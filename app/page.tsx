import type { Metadata } from "next";
import Link from "next/link";
import { COLUMNS } from "@/lib/content/columns";
import {
  getColumnCount,
  getLatestPosts,
  getNodeHref,
  getNodeReading,
  getSeriesNode,
  getStats,
} from "@/lib/content/load";
import {
  formatCount,
  formatMonthDay,
  formatNumber,
  formatYear,
  weekdayLabel,
} from "@/lib/format";
import { SITE } from "@/lib/site";
import {
  LatestTimeline,
  type TimelineItem,
} from "@/components/home/latest-timeline";
import styles from "./home.module.css";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function HomePage() {
  const stats = getStats();
  const latest = getLatestPosts(10);
  const total = formatCount(stats.totalChars);

  const items: TimelineItem[] = latest.map((node) => {
    const reading = getNodeReading(node);
    const series =
      node.kind === "chapter" && node.seriesSlug
        ? getSeriesNode(node.column, node.seriesSlug)
        : undefined;

    return {
      key: node.filePath,
      href: getNodeHref(node),
      columnId: node.column,
      columnName: COLUMNS.find((column) => column.id === node.column)?.name ?? "",
      dateLabel: formatMonthDay(node.meta.date),
      weekday: weekdayLabel(node.meta.date),
      year: formatYear(node.meta.date),
      title: node.meta.title,
      summary: node.meta.summary,
      meta: `${formatNumber(reading.chars)} 字 · 约 ${reading.minutes} 分钟`,
      context: series ? `系列《${series.meta.title}》` : undefined,
    };
  });

  return (
    <>
      <section className={styles.hero}>
        <div className={`wrap ${styles.heroGrid}`}>
          <div>
            <p className={styles.eyebrow}>
              {SITE.subtitle} · {stats.columnCount} 个栏目
            </p>
            <h1 className={styles.title}>
              把踩过的坑、调好的提示词、
              <span className={styles.hl}>趁手的工具</span>
              ，都收进这本册子里。
            </h1>
            <p className={styles.lead}>
              {SITE.tagline}内容全部公开，按栏目归档，写完就发，不设私有区。
            </p>
            <div className={styles.actions}>
              {stats.latest ? (
                <Link className={styles.primary} href={getNodeHref(stats.latest)}>
                  从最新一篇开始 →
                </Link>
              ) : null}
              <a className={styles.ghost} href="#columns">
                浏览栏目
              </a>
            </div>
            {stats.latest ? (
              <p className={styles.latestLine}>
                最近更新 · {formatMonthDay(stats.latest.meta.date)}《
                {stats.latest.meta.title}》
              </p>
            ) : null}
          </div>

          <aside className={styles.facts} aria-label="站点概况">
            <p className={styles.factsBadge}>持续更新中</p>
            <dl className={styles.factsGrid}>
              <div>
                <dt>公开笔记</dt>
                <dd>
                  {stats.postCount}
                  <span>篇</span>
                </dd>
              </div>
              <div>
                <dt>栏目</dt>
                <dd>
                  {stats.columnCount}
                  <span>个</span>
                </dd>
              </div>
              <div>
                <dt>累计字数</dt>
                <dd>
                  {total.num}
                  <span>{total.unit}字</span>
                </dd>
              </div>
              <div>
                <dt>系列</dt>
                <dd>
                  {stats.seriesCount}
                  <span>组</span>
                </dd>
              </div>
            </dl>
            <p className={styles.factsNote}>
              数字来自当前内容目录（现为占位笔记），随内容增加自动更新。
            </p>
          </aside>
        </div>
      </section>

      <section id="columns" className={`wrap ${styles.section}`}>
        <header className={styles.secHead}>
          <h2>五个栏目</h2>
          <p>按主题归档，点进去就是该栏目的全部内容</p>
        </header>
        <ul className={styles.catGrid}>
          {COLUMNS.map((column) => (
            <li key={column.id}>
              <Link
                className={styles.catCard}
                href={`/${column.id}`}
                data-column={column.id}
              >
                <span className={styles.catChar} aria-hidden="true">
                  {column.char}
                </span>
                <span className={styles.catName}>{column.name}</span>
                <span className={styles.catTag}>{column.tagline}</span>
                <span className={styles.catCount}>
                  {getColumnCount(column.id)} 篇
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className={`wrap ${styles.section}`}>
        <header className={styles.secHead}>
          <h2>最新内容</h2>
          <p>按发布日期倒序，展示最近 {items.length} 篇</p>
        </header>
        <LatestTimeline
          items={items}
          columns={COLUMNS.map((column) => ({
            id: column.id,
            name: column.name,
          }))}
        />
      </section>
    </>
  );
}
