import { NextResponse, type NextRequest } from "next/server";
import { isSameOrigin } from "@/lib/auth/guards";
import {
  checkRateLimit,
  clientIp,
  constantTimeEqual,
  resetRateLimit,
} from "@/lib/auth/password";
import {
  ADMIN_COOKIE,
  ADMIN_SESSION_TTL_SECONDS,
  seal,
} from "@/lib/auth/session";

/**
 * 管理员登录（架构 4.5）：常数时间比较 + 失败延迟 + 进程内限流。
 * 成功后写入 12 小时的加密 Cookie；密码只在服务端环境变量里。
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req.headers)) {
    return NextResponse.json({ error: "非法来源" }, { status: 403 });
  }

  const ip = clientIp(req.headers);
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { error: "尝试过于频繁，请一分钟后再试" },
      { status: 429 },
    );
  }

  const body = (await req.json().catch(() => null)) as { password?: unknown } | null;
  const password = typeof body?.password === "string" ? body.password : "";
  const expected = process.env.ADMIN_PASSWORD;

  if (!expected) {
    return NextResponse.json(
      { error: "服务端未配置 ADMIN_PASSWORD" },
      { status: 500 },
    );
  }

  if (!constantTimeEqual(password, expected)) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    return NextResponse.json({ error: "密码错误" }, { status: 401 });
  }

  let token: string;
  try {
    token = await seal({
      role: "admin",
      exp: Date.now() + ADMIN_SESSION_TTL_SECONDS * 1000,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "会话签发失败，请检查 AUTH_SECRET",
      },
      { status: 500 },
    );
  }

  resetRateLimit(ip);

  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_SESSION_TTL_SECONDS,
  });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
