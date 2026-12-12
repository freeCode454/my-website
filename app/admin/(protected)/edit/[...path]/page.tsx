import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContentEditor } from "@/components/admin/content-editor";
import { loadEditableFile } from "@/lib/admin/load";
import { isAllowedContentPath } from "@/lib/content/placement";
import { GitHubError } from "@/lib/github/client";
import styles from "./edit.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "编辑内容",
  robots: { index: false, follow: false },
};

/**
 * 在线编辑既有文章 / 系列总览 / 章节（验收 F-18）。
 * URL：/admin/edit/<column>/<slug>、/admin/edit/<column>/<series>/<index|chapter>。
 * 内容从 GitHub 读取最新版本，保存时带 sha 做乐观锁。
 */
export default async function AdminEditPage({
  params,
}: {
  params: Promise<{ path: string[] }>;
}) {
  const { path: segments } = await params;

  if (!Array.isArray(segments) || segments.length < 2 || segments.length > 3) {
    notFound();
  }

  const relPath = `content/${segments.join("/")}.md`;
  if (!isAllowedContentPath(relPath)) {
    notFound();
  }

  let file: Awaited<ReturnType<typeof loadEditableFile>> = null;
  let githubError: GitHubError | null = null;

  try {
    file = await loadEditableFile(relPath);
  } catch (error) {
    if (error instanceof GitHubError) {
      githubError = error;
    } else {
      throw error;
    }
  }

  // 渲染放在 try/catch 之外：渲染期错误交给错误边界，而不是被这里吞掉。
  if (githubError) {
    return (
      <div className={styles.error} role="alert">
        <h1 className={styles.errorTitle}>无法读取文件</h1>
        <p className={styles.errorText}>{githubError.message}</p>
        <p className={styles.errorHint}>
          该错误来自 GitHub API；公开站点不受影响。检查 GITHUB_TOKEN
          等环境变量后，可返回列表重试。
        </p>
        <Link className={styles.back} href="/admin">
          返回内容列表
        </Link>
      </div>
    );
  }

  if (!file) notFound();

  return <ContentEditor mode="edit" initial={file} />;
}
