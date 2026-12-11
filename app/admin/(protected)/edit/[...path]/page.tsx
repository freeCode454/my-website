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

  try {
    const file = await loadEditableFile(relPath);
    if (!file) notFound();
    return <ContentEditor mode="edit" initial={file} />;
  } catch (error) {
    if (error instanceof GitHubError) {
      return (
        <div className={styles.error} role="alert">
          <h1 className={styles.errorTitle}>无法读取文件</h1>
          <p className={styles.errorText}>{error.message}</p>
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
    throw error;
  }
}
