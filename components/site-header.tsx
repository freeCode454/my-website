"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { COLUMNS } from "@/lib/content/columns";
import { SITE } from "@/lib/site";
import { SearchEntry } from "@/components/search/search-entry";
import styles from "./site-header.module.css";

export function SiteHeader() {
  const pathname = usePathname();
  // 记录「菜单是在哪个路径下打开的」：路径一变，open 自然变回 false，无需额外 effect。
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenPath(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const activeColumn = pathname.split("/")[1] ?? "";

  return (
    <header className={styles.nav}>
      <div className={`wrap ${styles.inner}`}>
        <Link className={styles.brand} href="/">
          <span className={styles.mark} aria-hidden="true">
            知
          </span>
          <span className={styles.brandText}>
            <span className={styles.name}>{SITE.name}</span>
            <span className={styles.sub}>{SITE.subtitle}</span>
          </span>
        </Link>

        <nav
          id="site-nav"
          className={`${styles.links} ${open ? styles.open : ""}`}
          aria-label="主导航"
        >
          {COLUMNS.map((column) => {
            const isActive = activeColumn === column.id;
            const isCurrentPage = pathname === `/${column.id}`;
            return (
              <Link
                key={column.id}
                href={`/${column.id}`}
                className={`${styles.link} ${isActive ? styles.active : ""}`}
                aria-current={isCurrentPage ? "page" : undefined}
                onClick={() => setOpenPath(null)}
              >
                {column.name}
              </Link>
            );
          })}
        </nav>

        <p className={styles.note}>
          <span className={styles.dot} aria-hidden="true" />
          内容持续更新
        </p>

        <SearchEntry />

        <button
          type="button"
          className={`${styles.menuBtn} ${open ? styles.menuBtnOpen : ""}`}
          aria-label={open ? "关闭菜单" : "打开菜单"}
          aria-expanded={open}
          aria-controls="site-nav"
          onClick={() => setOpenPath(open ? null : pathname)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>
    </header>
  );
}
