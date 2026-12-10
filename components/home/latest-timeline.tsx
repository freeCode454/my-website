"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Column } from "@/lib/content/columns";
import styles from "./latest-timeline.module.css";

export interface TimelineItem {
  key: string;
  href: string;
  columnId: Column;
  columnName: string;
  dateLabel: string;
  weekday: string;
  year: string;
  title: string;
  summary: string;
  /** 例如「1,203 字 · 约 3 分钟」 */
  meta: string;
  /** 章节所属的系列名 */
  context?: string;
}

interface LatestTimelineProps {
  items: TimelineItem[];
  columns: { id: Column; name: string }[];
}

const ALL = "all";

export function LatestTimeline({ items, columns }: LatestTimelineProps) {
  const [filter, setFilter] = useState<string>(ALL);

  const visible = useMemo(
    () =>
      filter === ALL
        ? items
        : items.filter((item) => item.columnId === filter),
    [filter, items],
  );

  return (
    <div>
      <div className={styles.filters} role="group" aria-label="按栏目筛选">
        <button
          type="button"
          className={`${styles.filter} ${filter === ALL ? styles.filterOn : ""}`}
          aria-pressed={filter === ALL}
          onClick={() => setFilter(ALL)}
        >
          全部
        </button>
        {columns.map((column) => (
          <button
            key={column.id}
            type="button"
            className={`${styles.filter} ${
              filter === column.id ? styles.filterOn : ""
            }`}
            aria-pressed={filter === column.id}
            onClick={() => setFilter(column.id)}
          >
            {column.name}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className={styles.empty}>该栏目最近还没有新内容。</p>
      ) : (
        <ol className={styles.timeline}>
          {visible.map((item) => (
            <li
              key={item.key}
              className={styles.item}
              data-column={item.columnId}
            >
              <div className={styles.date}>
                <span className={styles.dateMain}>{item.dateLabel}</span>
                <span className={styles.dateSub}>
                  {item.weekday} · {item.year}
                </span>
              </div>

              <div className={styles.rail} aria-hidden="true">
                <span className={styles.dot} />
              </div>

              <Link className={styles.card} href={item.href}>
                <p className={styles.meta}>
                  <span className={styles.pill}>{item.columnName}</span>
                  <span>{item.meta}</span>
                  {item.context ? (
                    <span className={styles.context}>{item.context}</span>
                  ) : null}
                </p>
                <h3 className={styles.title}>{item.title}</h3>
                <p className={styles.summary}>{item.summary}</p>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
