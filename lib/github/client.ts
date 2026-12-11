import "server-only";

/**
 * GitHub Contents API 客户端（架构 5.4）。
 *
 * 只在服务端使用：token 仅来自环境变量 `GITHUB_TOKEN`，
 * 永远不下发浏览器、不拼进 URL、不打印到日志。
 * `GITHUB_API_BASE` 仅用于本地联调（指向 mock 服务），生产不配置。
 */

const DEFAULT_API_BASE = "https://api.github.com";

export type GitHubErrorCode =
  | "config_missing"
  | "token_missing"
  | "token_invalid"
  | "not_found"
  | "conflict"
  | "exists_or_invalid"
  | "github_error";

export class GitHubError extends Error {
  readonly status: number;
  readonly code: GitHubErrorCode;

  constructor(message: string, status: number, code: GitHubErrorCode) {
    super(message);
    this.name = "GitHubError";
    this.status = status;
    this.code = code;
  }
}

interface GitHubConfig {
  owner: string;
  repo: string;
  branch: string;
  token: string;
  apiBase: string;
}

export function getGitHubConfig(): GitHubConfig {
  const owner = process.env.GITHUB_OWNER?.trim();
  const repo = process.env.GITHUB_REPO?.trim();
  const branch = process.env.GITHUB_BRANCH?.trim() || "master";
  const token = process.env.GITHUB_TOKEN?.trim();
  const apiBase = (process.env.GITHUB_API_BASE?.trim() || DEFAULT_API_BASE).replace(
    /\/+$/,
    "",
  );

  if (!owner || !repo) {
    throw new GitHubError(
      "缺少 GITHUB_OWNER / GITHUB_REPO 环境变量，无法访问内容仓库",
      0,
      "config_missing",
    );
  }
  if (!token) {
    throw new GitHubError(
      "未配置 GITHUB_TOKEN，无法读写内容仓库；请在 Vercel 环境变量中配置 fine-grained token",
      0,
      "token_missing",
    );
  }

  return { owner, repo, branch, token, apiBase };
}

/** 把 HTTP 状态码映射成语义化错误码，供 API 层转成对用户可读的提示 */
function mapStatus(status: number): GitHubErrorCode {
  if (status === 401 || status === 403) return "token_invalid";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 422) return "exists_or_invalid";
  return "github_error";
}

function readableHint(code: GitHubErrorCode, status: number): string {
  switch (code) {
    case "token_missing":
    case "config_missing":
      return "后台尚未配置 GITHUB_TOKEN / GITHUB_OWNER / GITHUB_REPO，请先在环境变量中配置后重新部署";
    case "token_invalid":
      return "GitHub 拒绝了请求：token 可能已过期或权限不足，请更新 GITHUB_TOKEN 环境变量并重新部署";
    case "conflict":
      return "文件已被其他修改，请加载最新版本后重试";
    case "exists_or_invalid":
      return "GitHub 返回 422：新建时路径可能已存在，或提交内容被拒绝；请换 slug 或编辑既有文件";
    case "not_found":
      return "GitHub 上找不到目标文件或分支，请检查 GITHUB_OWNER / GITHUB_REPO / GITHUB_BRANCH";
    default:
      return `GitHub API 请求失败（HTTP ${status}），请稍后重试`;
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  /** 404 时返回 null 而不是抛错（读取文件时使用） */
  allowNotFound?: boolean;
}

async function request(
  config: GitHubConfig,
  pathname: string,
  options: RequestOptions = {},
): Promise<Response | null> {
  const { method = "GET", body, allowNotFound = false } = options;

  let res: Response;
  try {
    res = await fetch(`${config.apiBase}${pathname}`, {
      method,
      headers: {
        Authorization: `Bearer ${config.token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "my-website-admin",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new GitHubError(
      "无法连接 GitHub API，请检查网络后重试",
      0,
      "github_error",
    );
  }

  if (res.ok) return res;
  if (res.status === 404 && allowNotFound) return null;

  const detail = (await res.text().catch(() => "")).slice(0, 300);
  const code = mapStatus(res.status);
  throw new GitHubError(
    `${readableHint(code, res.status)}${detail ? `（${detail}）` : ""}`,
    res.status,
    code,
  );
}

export interface RemoteFile {
  sha: string;
  /** 文件全文（UTF-8）；超过 1 MB 的文件 Contents API 不内联返回，首版不支持 */
  text: string;
}

/** 读取仓库中的单个文件；不存在返回 null */
export async function getContentFile(
  filePath: string,
): Promise<RemoteFile | null> {
  const config = getGitHubConfig();
  const res = await request(
    config,
    `/repos/${config.owner}/${config.repo}/contents/${encodePath(filePath)}?ref=${encodeURIComponent(config.branch)}`,
    { allowNotFound: true },
  );
  if (!res) return null;

  const data = (await res.json()) as {
    sha?: string;
    content?: string;
    encoding?: string;
    size?: number;
  };

  if (!data.sha || !data.content || data.encoding !== "base64") {
    throw new GitHubError(
      "文件过大或格式不受支持：Contents API 仅内联返回 1 MB 以内的文本文件，请改走本地 Git",
      0,
      "github_error",
    );
  }

  return {
    sha: data.sha,
    text: Buffer.from(data.content, "base64").toString("utf8"),
  };
}

export interface PutResult {
  /** 新文件的 blob sha，后续更新继续作为乐观锁使用 */
  sha?: string;
  commitSha?: string;
  commitUrl?: string;
}

/**
 * 新建或更新文件（GitHub Contents API 的 PUT）。
 * 更新必须带 `sha`；GitHub 在服务端原子校验，过期 sha 返回 409。
 */
export async function putContentFile(
  filePath: string,
  text: string,
  message: string,
  sha?: string,
): Promise<PutResult> {
  const config = getGitHubConfig();
  const res = await request(
    config,
    `/repos/${config.owner}/${config.repo}/contents/${encodePath(filePath)}`,
    {
      method: "PUT",
      body: {
        message,
        content: Buffer.from(text, "utf8").toString("base64"),
        branch: config.branch,
        ...(sha ? { sha } : {}),
      },
    },
  );

  const data = (await res!.json()) as {
    content?: { sha?: string };
    commit?: { sha?: string; html_url?: string };
  };

  return {
    sha: data.content?.sha,
    commitSha: data.commit?.sha,
    commitUrl: data.commit?.html_url,
  };
}

export interface RepoContentFile {
  path: string;
  size: number;
}

/**
 * 列出 `content/` 下全部 `.md`（Git Trees API，一次请求拿全量路径）。
 * 个别环境下 trees 接口不接受分支名，此时先解析分支的 commit sha 再重试。
 */
export async function listContentFiles(): Promise<RepoContentFile[]> {
  const config = getGitHubConfig();
  const base = `/repos/${config.owner}/${config.repo}/git/trees`;

  let res: Response | null = null;
  try {
    res = await request(
      config,
      `${base}/${encodeURIComponent(config.branch)}?recursive=1`,
    );
  } catch (error) {
    if (
      error instanceof GitHubError &&
      error.code === "not_found" &&
      error.status === 404
    ) {
      const branchRes = await request(
        config,
        `/repos/${config.owner}/${config.repo}/branches/${encodeURIComponent(config.branch)}`,
      );
      const branchData = (await branchRes!.json()) as {
        commit?: { sha?: string };
      };
      const sha = branchData.commit?.sha;
      if (!sha) {
        throw new GitHubError(
          `无法解析分支 ${config.branch} 的最新提交`,
          404,
          "not_found",
        );
      }
      res = await request(config, `${base}/${sha}?recursive=1`);
    } else {
      throw error;
    }
  }

  const data = (await res!.json()) as {
    tree?: { type?: string; path?: string; size?: number }[];
    truncated?: boolean;
  };

  if (data.truncated) {
    throw new GitHubError(
      "内容仓库文件树被 GitHub 截断（文件过多），请缩小仓库范围后再试",
      0,
      "github_error",
    );
  }

  return (data.tree ?? [])
    .filter(
      (node) =>
        node.type === "blob" &&
        typeof node.path === "string" &&
        node.path.startsWith("content/") &&
        node.path.endsWith(".md"),
    )
    .map((node) => ({ path: node.path as string, size: node.size ?? 0 }))
    .sort((a, b) => a.path.localeCompare(b.path));
}

/** 逐段编码路径，避免 `/` 被转义、也防止空格等字符破坏 URL */
function encodePath(filePath: string): string {
  return filePath.split("/").map(encodeURIComponent).join("/");
}
