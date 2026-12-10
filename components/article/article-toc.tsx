"use client";

import { useEffect, useState } from "react";
import type { TocDisplayItem } from "@/lib/content/render";
import styles from "./article-toc.module.css";

/**
 * 桌面端左侧粘性目录。
 * 滚动时用 requestAnimationFrame 节流，按标题距视口顶部的位置高亮当前章节。
 */
export function ArticleToc({ items }: { items: TocDisplayItem[] }) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? "");

  useEffect(() => {
    if (items.length === 0) return;

    let frame = 0;

    const update = () => {
      const offset = 110;
      let current = items[0].id;
      for (const item of items) {
        const heading = document.getElementById(item.id);
        if (heading && heading.getBoundingClientRect().top <= offset) {
          current = item.id;
        }
      }
      setActiveId(current);
    };

    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [items]);

  return (
    <aside className={styles.toc} aria-label="本页目录">
      <p className={styles.title}>本页目录</p>
      <nav>
        <ul className={styles.list}>
          {items.map((item) => {
            const isActive = item.id === activeId;
            return (
              <li
                key={item.id}
                className={item.depth === 3 ? styles.sub : undefined}
              >
                <a
                  href={`#${item.id}`}
                  className={isActive ? styles.active : undefined}
                  aria-current={isActive ? "location" : undefined}
                >
                  {item.num ? (
                    <span className={styles.num}>{item.num}</span>
                  ) : (
                    <span className={styles.diamond} aria-hidden="true" />
                  )}
                  <span className={styles.text}>{item.text}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
