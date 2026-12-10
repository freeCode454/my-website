import Link from "next/link";
import { COLUMNS } from "@/lib/content/columns";
import styles from "./not-found.module.css";

export default function NotFound() {
  return (
    <div className={`wrap ${styles.page}`}>
      <p className={styles.code}>404</p>
      <h1 className={styles.title}>这一页不在册子里</h1>
      <p className={styles.desc}>
        链接可能已经变更，或者内容还没写出来。回首页看看最新内容吧。
      </p>
      <div className={styles.actions}>
        <Link className={styles.primary} href="/">
          回到首页
        </Link>
      </div>
      <ul className={styles.columns}>
        {COLUMNS.map((column) => (
          <li key={column.id}>
            <Link href={`/${column.id}`} data-column={column.id}>
              <span className={styles.char} aria-hidden="true">
                {column.char}
              </span>
              {column.name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
