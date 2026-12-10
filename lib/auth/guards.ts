import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, unseal, type Session } from "./session";

/**
 * 页面与 API 的二次校验（架构 4.6）。
 *
 * proxy.ts 只负责「未登录跳登录页」的体验，不作为唯一安全边界：
 * 管理页布局再 requireAdmin() 一次，管理 API 直接用 isAdmin() 返回 401。
 */

/** 当前请求是否携带有效的管理员会话；无效返回 null */
export async function isAdmin(): Promise<Session | null> {
  const store = await cookies();
  const session = await unseal(store.get(ADMIN_COOKIE)?.value);
  return session?.role === "admin" ? session : null;
}

/** 管理页用：未登录直接跳转登录页 */
export async function requireAdmin(): Promise<Session> {
  const session = await isAdmin();
  if (!session) redirect("/admin/login");
  return session;
}

/** 校验 Origin 与 Host 同源，挡跨站 POST（SameSite=Lax 之外的第二道） */
export function isSameOrigin(headers: Headers): boolean {
  const origin = headers.get("origin");
  const host = headers.get("host");
  if (!origin || !host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
