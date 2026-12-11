import { NextResponse, type NextRequest } from "next/server";
import { isAdmin, isSameOrigin } from "@/lib/auth/guards";
import { loadEditableFile } from "@/lib/admin/load";
import { GitHubError } from "@/lib/github/client";
import { isAllowedContentPath } from "@/lib/content/placement";

/**
 * GET /api/admin/file?path=content/<column>/...
 *
 * 编辑器「加载最新版本」与冲突恢复用：直接读 GitHub 上的最新内容，
 * 而不是 Vercel 构建快照（架构 5.3）。
 */

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: NextRequest) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "未登录" }, { status: 401, headers: NO_STORE });
  }
  if (!isSameOrigin(req.headers)) {
    return NextResponse.json({ error: "非法来源" }, { status: 403, headers: NO_STORE });
  }

  const path = req.nextUrl.searchParams.get("path")?.trim() ?? "";
  if (!isAllowedContentPath(path)) {
    return NextResponse.json(
      { error: "路径不合法", hint: "只允许 content/<栏目> 下的 .md 文件" },
      { status: 422, headers: NO_STORE },
    );
  }

  try {
    const file = await loadEditableFile(path);
    if (!file) {
      return NextResponse.json(
        { error: "文件不存在", hint: "GitHub 上找不到该文件，可能已被删除或重命名" },
        { status: 404, headers: NO_STORE },
      );
    }
    return NextResponse.json(file, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof GitHubError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 502, headers: NO_STORE },
      );
    }
    return NextResponse.json(
      { error: "读取文件失败，请稍后重试" },
      { status: 500, headers: NO_STORE },
    );
  }
}
