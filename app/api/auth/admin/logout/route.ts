import { NextResponse, type NextRequest } from "next/server";
import { isSameOrigin } from "@/lib/auth/guards";
import { ADMIN_COOKIE } from "@/lib/auth/session";

/**
 * 管理员登出：删除 Cookie。
 * 没有服务端会话表，因此无法单独撤销其他设备的会话——改密码或换 AUTH_SECRET 才会全部失效。
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req.headers)) {
    return NextResponse.json({ error: "非法来源" }, { status: 403 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
