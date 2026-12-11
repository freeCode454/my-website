/**
 * 管理区编辑器与 API 之间共用的数据结构（不依赖 Node，客户端可引用）。
 */

export interface EditableMeta {
  [key: string]: unknown;
}

/** 一篇文章在编辑器里的完整快照 */
export interface EditableFile {
  /** 仓库相对路径，如 content/pitfalls/foo.md */
  path: string;
  /** GitHub blob sha，保存时作为乐观锁 */
  sha: string;
  /** JSON 安全的 frontmatter（日期为 YYYY-MM-DD 字符串），含未知扩展字段 */
  meta: EditableMeta;
  /** 不含 frontmatter 的正文 */
  body: string;
  /** 不在已知字段清单里的扩展字段名，保存时原样保留 */
  unknownFields: string[];
  /** 加载时的 schema 校验问题；为空表示可安全往返保存 */
  issues: string[];
}

export interface SaveSuccess {
  ok: true;
  /** 保存后文件的新 blob sha，继续编辑时作为下一次保存的乐观锁 */
  sha?: string;
  commitSha?: string;
  commitUrl?: string;
  message: string;
}

export interface SaveConflict {
  error: "conflict";
  hint: string;
}
