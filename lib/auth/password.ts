import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/**
 * 管理员密码校验与登录限流（架构 4.5）。
 *
 * 限流是进程内的滑动窗口，只是减速带：Vercel 多实例时不具备全局一致性，
 * 真正的防线是足够长的随机密码 + 常数时间比较 + 失败延迟。
 */

const WINDOW_MS = 60_000;
const MAX_ATTEMPTS = 5;
const MAX_TRACKED_IPS = 1000;

const attempts = new Map<string, { count: number; resetAt: number }>();

/** 两次比较都走 SHA-256，避免按长度提前返回而泄露密码长度 */
export function constantTimeEqual(input: string, expected: string): boolean {
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/** 每个 IP 每分钟最多 MAX_ATTEMPTS 次尝试；返回 true 表示放行 */
export function checkRateLimit(ip: string): boolean {
  const now = Date.now();

  if (attempts.size >= MAX_TRACKED_IPS) {
    for (const [key, entry] of attempts) {
      if (entry.resetAt <= now) attempts.delete(key);
    }
    if (attempts.size >= MAX_TRACKED_IPS) attempts.clear();
  }

  const entry = attempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    attempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }

  if (entry.count >= MAX_ATTEMPTS) return false;

  entry.count += 1;
  return true;
}

/** 登录成功后清空该 IP 的计数 */
export function resetRateLimit(ip: string): void {
  attempts.delete(ip);
}

/** 取客户端 IP；Vercel 会注入 x-forwarded-for */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || headers.get("x-real-ip")?.trim() || "unknown";
}
