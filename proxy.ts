import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, unseal } from "@/lib/auth/session";

/**
 * 管理区门禁（架构 4.6）。
 *
 * 只做两件事：未登录访问 /admin（登录页除外）时跳转 /admin/login，
 * 以及给管理页响应加 no-store 与 noindex。真正的安全边界在页面布局
 * （requireAdmin）与 API（isAdmin → 401），这里被绕过也不会裸奔。
 */
export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (pathname === "/admin/login") {
    const res = NextResponse.next();
    res.headers.set("Cache-Control", "no-store");
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  const session = await unseal(req.cookies.get(ADMIN_COOKIE)?.value);
  if (session?.role !== "admin") {
    const url = new URL("/admin/login", req.url);
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  const res = NextResponse.next();
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
