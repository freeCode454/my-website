import Link from "next/link";
import { COLUMNS } from "@/lib/content/columns";
import { SITE } from "@/lib/site";
import styles from "./site-footer.module.css";

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={`wrap ${styles.inner}`}>
        <div className={styles.about}>
          <p className={styles.brand}>
            <span className={styles.mark} aria-hidden="true">
              知
            </span>
            {SITE.name}
          </p>
          <p className={styles.tagline}>{SITE.tagline}</p>
        </div>

        <nav className={styles.links} aria-label="页脚导航">
          <Link href="/">首页</Link>
          {COLUMNS.map((column) => (
            <Link key={column.id} href={`/${column.id}`}>
              {column.name}
            </Link>
          ))}
        </nav>

        <p className={styles.copy}>
          © 2026 {SITE.author} · 内容采用 {SITE.license} 协议 · Next.js 构建
        </p>
      </div>
    </footer>
  );
}
