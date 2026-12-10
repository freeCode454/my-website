import Link from "next/link";
import { COLUMN_MAP, type Column } from "@/lib/content/columns";
import {
  getColumnEntries,
  getColumnPosts,
  getColumnSeries,
  getNodeHref,
  getNodeReading,
  type ContentNode,
} from "@/lib/content/load";
import {
  formatMonthDay,
  formatNumber,
  formatYear,
  weekdayLabel,
} from "@/lib/format";
import styles from "./column-page.module.css";

export function ColumnPage({ column }: { column: Column }) {
  const info = COLUMN_MAP[column];
  const entries = getColumnEntries(column);
  const postCount = getColumnPosts(column).length;
  const seriesCount = getColumnSeries(column).length;

  return (
    <div className={`wrap ${styles.page}`}>
      <nav className={styles.crumbs} aria-label="面包屑">
        <ol>
          <li>
            <Link href="/">首页</Link>
          </li>
          <li aria-current="page">{info.name}</li>
        </ol>
      </nav>

      <header className={styles.head} data-column={column}>
        <span className={styles.char} aria-hidden="true">
          {info.char}
        </span>
        <div className={styles.headText}>
          <p className={styles.eyebrow}>栏目</p>
          <h1 className={styles.title}>{info.name}</h1>
          <p className={styles.desc}>{info.description}</p>
        </div>
        <p className={styles.count}>
          共 {postCount} 篇
          {seriesCount > 0 ? ` · ${seriesCount} 个系列` : ""}
        </p>
      </header>

      {entries.length === 0 ? (
        <p className={styles.empty}>
          这个栏目还没有公开内容，过阵子再来看看。
        </p>
      ) : (
        <ol className={styles.list}>
          {entries.map((node) => (
            <Entry key={node.filePath} node={node} />
          ))}
        </ol>
      )}
    </div>
  );
}

function Entry({ node }: { node: ContentNode }) {
  const reading = getNodeReading(node);
  const isSeries = node.kind === "series";
  const chapterCount = node.chapters?.length ?? 0;

  return (
    <li className={styles.entry}>
      <div className={styles.date}>
        <span className={styles.dateMain}>
          {formatMonthDay(node.meta.date)}
        </span>
        <span className={styles.dateSub}>
          {weekdayLabel(node.meta.date)} · {formatYear(node.meta.date)}
        </span>
      </div>

      <Link className={styles.card} href={getNodeHref(node)}>
        <p className={styles.meta}>
          {isSeries ? (
            <span className={styles.pillSeries}>系列 · {chapterCount} 章</span>
          ) : (
            <span className={styles.pill}>单篇</span>
          )}
          <span>
            {isSeries
              ? `导言 ${formatNumber(reading.chars)} 字`
              : `${formatNumber(reading.chars)} 字 · 约 ${reading.minutes} 分钟`}
          </span>
        </p>
        <h2 className={styles.cardTitle}>{node.meta.title}</h2>
        <p className={styles.summary}>{node.meta.summary}</p>
        <ul className={styles.tags}>
          {node.meta.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
      </Link>
    </li>
  );
}
