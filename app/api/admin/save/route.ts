import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { formatIssues } from "@/lib/admin/load";
import { isAdmin, isSameOrigin } from "@/lib/auth/guards";
import { isAllowedContentPath, validatePlacement } from "@/lib/content/placement";
import { postMetaSchema } from "@/lib/content/schema";
import { serializeContentFile } from "@/lib/content/serialize";
import { GitHubError, putContentFile } from "@/lib/github/client";

/**
 * POST /api/admin/save（架构 5.4 / 5.5）
 *
 * 保存 = 一次 GitHub Contents API 提交，不等于上线（Vercel 约 1–3 分钟后部署）。
 * 校验链路与构建期一致：schema + 路径白名单 + 路径/frontmatter 一致性，
 * 再用 serializeContentFile 按内容规范固定格式写出，保证往返 diff 为空。
 */

const MAX_BODY_CHARS = 1_000_000;
const MAX_PAYLOAD_BYTES = 4_000_000;

const SaveBody = z.object({
  path: z.string().min(1).max(300),
  /** 更新必须带 sha；新建不带。GitHub 用它做乐观锁，过期返回 409 */
  sha: z.string().min(1).max(200).optional(),
  meta: postMetaSchema,
  body: z
    .string()
    .min(1, "正文不能为空")
    .max(MAX_BODY_CHARS, "正文超过 1 MB，请改走本地 Git 提交"),
  message: z.string().max(200).optional(),
});

const NO_STORE = { "Cache-Control": "no-store" };

function fail(
  status: number,
  error: string,
  extra: Record<string, unknown> = {},
) {
  return NextResponse.json({ error, ...extra }, { status, headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  if (!(await isAdmin())) {
    return fail(401, "未登录");
  }
  if (!isSameOrigin(req.headers)) {
    return fail(403, "非法来源");
  }

  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_PAYLOAD_BYTES) {
    return fail(413, "请求体过大", {
      hint: "正文上限 1 MB；超过时请改走本地 Git",
    });
  }

  const raw = await req.json().catch(() => null);
  const parsed = SaveBody.safeParse(raw);
  if (!parsed.success) {
    return fail(422, "内容校验失败", {
      issues: formatIssues(parsed.error.issues),
    });
  }

  const { path, sha, meta, body, message } = parsed.data;

  if (!isAllowedContentPath(path)) {
    return fail(422, "路径不合法", {
      issues: ["只允许 content/<栏目> 下的文章、系列 index.md 或章节文件"],
    });
  }

  const placementIssues = validatePlacement(path, meta);
  if (placementIssues.length > 0) {
    return fail(422, "路径与 frontmatter 不一致", { issues: placementIssues });
  }

  const fileText = serializeContentFile(
    meta as Record<string, unknown>,
    body,
  );
  const slug = path.split("/").pop()?.replace(/\.md$/, "") ?? "content";
  const commitMessage =
    message?.trim() ||
    (sha ? `content: update ${slug}` : `content: create ${slug}`);

  try {
    const result = await putContentFile(path, fileText, commitMessage, sha);
    return NextResponse.json(
      {
        ok: true,
        path,
        sha: result.sha,
        commitSha: result.commitSha,
        commitUrl: result.commitUrl,
        message: "已提交到 GitHub，Vercel 将在约 1–3 分钟内自动部署",
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    if (error instanceof GitHubError) {
      if (error.code === "conflict") {
        return fail(409, "conflict", {
          hint: "文件已被其他修改，请加载最新版本后重试",
        });
      }
      if (error.code === "exists_or_invalid") {
        return fail(422, "exists_or_invalid", {
          hint: "新建时路径可能已存在；请换 slug 或编辑既有文件",
        });
      }
      // token 缺失/失效 → 502 + 可读提示，避免前端误判为「登录过期」
      return fail(502, error.message, { code: error.code });
    }
    return fail(502, "保存到 GitHub 失败，请稍后重试", {
      code: "github_error",
    });
  }
}
