import type { TocDisplayItem } from "@/lib/content/render";
import styles from "./article-toc.module.css";

/** 移动端折叠目录：默认收起，点击展开 */
export function MobileToc({ items }: { items: TocDisplayItem[] }) {
  return (
    <details className={styles.mobile}>
      <summary className={styles.summary}>
        <span>展开目录 · {items.length} 个标题</span>
        <span className={styles.chevron} aria-hidden="true" />
      </summary>
      <nav aria-label="本页目录（折叠）">
        <ul className={styles.list}>
          {items.map((item) => (
            <li
              key={item.id}
              className={item.depth === 3 ? styles.sub : undefined}
            >
              <a href={`#${item.id}`}>
                {item.num ? (
                  <span className={styles.num}>{item.num}</span>
                ) : (
                  <span className={styles.diamond} aria-hidden="true" />
                )}
                <span className={styles.text}>{item.text}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </details>
  );
}
