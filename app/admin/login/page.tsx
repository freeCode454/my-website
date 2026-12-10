import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/login-form";
import { isAdmin } from "@/lib/auth/guards";
import styles from "./login.module.css";

export const metadata: Metadata = {
  title: "管理员登录",
  robots: { index: false, follow: false },
};

/** next 只接受 /admin 下的站内路径，避免开放重定向 */
function safeNext(value: string | undefined): string {
  if (!value) return "/admin";
  if (value.startsWith("//")) return "/admin";
  if (!/^\/admin(\/|\?|$)/.test(value)) return "/admin";
  return value;
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const target = safeNext(typeof next === "string" ? next : undefined);

  if (await isAdmin()) redirect(target);

  return (
    <div className={`wrap ${styles.page}`}>
      <h1 className={styles.title}>管理员登录</h1>
      <p className={styles.desc}>
        站点内容全站公开，这里只给作者用来在线编辑内容。登录状态 12 小时后自动失效。
      </p>
      <LoginForm next={target} />
    </div>
  );
}
