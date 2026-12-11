import "server-only";
import { postMetaSchema } from "@/lib/content/schema";
import { parseContentFile } from "@/lib/content/serialize";
import { getContentFile } from "@/lib/github/client";
import type { EditableFile, EditableMeta } from "./types";

/**
 * 从 GitHub 读取并解析内容文件，产出编辑器可直接消费的快照。
 *
 * 与构建期共用 `postMetaSchema`：如果文件本身已不合规（例如遗留 visibility 字段），
 * 这里会把问题带回编辑器展示，保存时同样会被服务端拒绝，避免产生脏提交。
 */

/** Date → YYYY-MM-DD；嵌套对象/数组递归处理，保证 JSON 可传输 */
function jsonSafe(value: unknown): unknown {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  if (Array.isArray(value)) {
    return value.map(jsonSafe);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [
        key,
        jsonSafe(item),
      ]),
    );
  }
  return value;
}

export async function loadEditableFile(
  relPath: string,
): Promise<EditableFile | null> {
  const file = await getContentFile(relPath);
  if (!file) return null;

  const parsed = parseContentFile(file.text);
  const result = postMetaSchema.safeParse(parsed.data);

  return {
    path: relPath,
    sha: file.sha,
    meta: jsonSafe(parsed.data) as EditableMeta,
    body: parsed.body,
    unknownFields: parsed.unknownFields,
    issues: result.success
      ? []
      : result.error.issues.map(
          (issue) =>
            `${issue.path.join(".") || "frontmatter"}：${issue.message}`,
        ),
  };
}

/** 把 API 层/Zod 的校验错误收成可读列表 */
export function formatIssues(
  issues: { path: (string | number)[]; message: string }[],
): string[] {
  return issues.map(
    (issue) => `${issue.path.join(".") || "frontmatter"}：${issue.message}`,
  );
}
