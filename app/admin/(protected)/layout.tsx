import type { Metadata } from "next";
import Link from "next/link";
import { LogoutButton } from "@/components/admin/logout-button";
import { requireAdmin } from "@/lib/auth/guards";
import styles from "./layout.module.css";

export const metadata: Metadata = {
  title: "内容管理",
  robots: { index: false, follow: false },
};

/**
 * 管理区布局（架构 4.6）：proxy 之外再校验一次会话，
 * 未登录直接跳登录页；页头只放管理区自己的入口，不影响读者侧导航。
 */
export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireAdmin();

  return (
    // data-pagefind-ignore 是防御性措施：即使未来布局误加 data-pagefind-body，
    // 管理区也不会进入搜索索引（架构 3.6）
    <div className={styles.shell} data-pagefind-ignore="all">
      <div className={`wrap ${styles.bar}`}>
        <nav className={styles.nav} aria-label="管理区导航">
          <Link className={styles.link} href="/admin">
            内容列表
          </Link>
          <Link className={styles.link} href="/admin/new">
            新建内容
          </Link>
          <Link className={styles.link} href="/">
            返回站点
          </Link>
        </nav>
        <LogoutButton />
      </div>
      <div className={`wrap ${styles.body}`}>{children}</div>
    </div>
  );
}
