import "server-only";

/**
 * 管理员会话 Cookie（架构 4.3 / 4.4）。
 *
 * 载荷只有 `{ role, exp }`，用 AES-256-GCM 加密后写入 `kb_admin`：
 * GCM 同时提供机密性与完整性，篡改、过期、密钥轮换一律视为未登录。
 * Cookie 里不放密码、邮箱或 GitHub token。
 */

export type Session = { role: "admin"; exp: number };

export const ADMIN_COOKIE = "kb_admin";
/** 12 小时 */
export const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60;

const enc = new TextEncoder();
const dec = new TextDecoder();
const b64u = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64url");

async function getKey(): Promise<CryptoKey> {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET 缺失或过短（至少 32 个字符）");
  }
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(secret));
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

export async function seal(session: Session): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await getKey(),
    enc.encode(JSON.stringify(session)),
  );
  return `v1.${b64u(iv)}.${b64u(new Uint8Array(cipher))}`;
}

export async function unseal(token?: string): Promise<Session | null> {
  if (!token) return null;
  const [version, ivPart, cipherPart] = token.split(".");
  if (version !== "v1" || !ivPart || !cipherPart) return null;

  try {
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: Buffer.from(ivPart, "base64url") },
      await getKey(),
      Buffer.from(cipherPart, "base64url"),
    );
    const session = JSON.parse(dec.decode(plain)) as Session;
    if (session.role !== "admin") return null;
    if (!Number.isFinite(session.exp) || session.exp < Date.now()) return null;
    return session;
  } catch {
    // 解密失败 / 篡改 / 密钥轮换 / AUTH_SECRET 未配置
    return null;
  }
}
