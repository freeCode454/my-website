"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from "react";
import { COLUMNS, type Column } from "@/lib/content/columns";
import {
  TOOL_PLATFORMS,
  TOOL_PRICING,
  TOOL_PRICING_LABEL,
} from "@/lib/content/vocab";
import type { EditableFile, EditableMeta, SaveSuccess } from "@/lib/admin/types";
import styles from "./content-editor.module.css";

/**
 * 在线内容编辑器（架构 5.6，验收 F-18～F-23）。
 *
 * - 基础表单 + 栏目专属字段 + 等宽 textarea 正文；
 * - 草稿每 2 秒写 localStorage，离开页面前提醒；
 * - 保存是显式动作：提交到 GitHub Contents API（带 sha 乐观锁）；
 * - 409 冲突不自动合并，提供「加载最新版本 / 以我的版本覆盖（二次确认）」。
 */

const MAX_BODY_CHARS = 1_000_000;
const DRAFT_DEBOUNCE_MS = 2000;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** 由表单管理的字段；其余 frontmatter 字段视为「未知扩展字段」原样保留 */
const MANAGED_FIELDS = new Set([
  "title",
  "date",
  "updated",
  "column",
  "series",
  "seriesOrder",
  "summary",
  "tags",
  "draft",
  "cover",
  "aliases",
  "promptModels",
  "promptScenes",
  "promptVariables",
  "promptVersion",
  "toolUrl",
  "toolPlatforms",
  "toolPricing",
  "toolOpenSource",
]);

interface FormState {
  column: Column;
  slug: string;
  title: string;
  date: string;
  updated: string;
  summary: string;
  tags: string[];
  draft: boolean;
  cover: string;
  aliases: string[];
  promptModels: string[];
  promptScenes: string[];
  promptVariables: string[];
  promptVersion: string;
  toolUrl: string;
  toolPlatforms: string[];
  toolPricing: "" | (typeof TOOL_PRICING)[number];
  toolOpenSource: "" | "true" | "false";
  body: string;
}

interface DraftSnapshot {
  savedAt: number;
  form: Partial<FormState>;
}

function subscribeDraftStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

/**
 * 挂载后读取一次本地草稿。
 * 服务端快照固定为 null，避免 hydration 不一致；localStorage 作为外部存储接入，
 * 不在 effect 里同步 setState。
 */
function useLocalDraft(key: string): DraftSnapshot | null {
  const raw = useSyncExternalStore(
    subscribeDraftStorage,
    () => {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    () => null,
  );

  return useMemo(() => {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as DraftSnapshot;
      if (parsed && parsed.form && typeof parsed.form === "object") {
        return parsed;
      }
    } catch {
      // 草稿损坏时静默忽略
    }
    return null;
  }, [raw]);
}

interface Failure {
  message: string;
  issues?: string[];
}

export interface ContentEditorProps {
  mode: "new" | "edit";
  /** 编辑模式必传：GitHub 上的当前文件快照 */
  initial?: EditableFile;
  /** 新建模式的默认栏目 */
  defaultColumn?: Column;
}

function text(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function dateText(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const raw = text(value);
  return /^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.slice(0, 10) : "";
}

function list(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => text(item)).filter((item) => item !== "");
}

function cleanList(values: string[]): string[] {
  return values.map((value) => value.trim()).filter((value) => value !== "");
}

function toFormState(
  initial: EditableFile | undefined,
  defaultColumn: Column,
): FormState {
  const meta = initial?.meta ?? {};
  const column = COLUMNS.some((item) => item.id === meta.column)
    ? (meta.column as Column)
    : defaultColumn;

  return {
    column,
    slug: initial ? (initial.path.split("/").pop() ?? "").replace(/\.md$/, "") : "",
    title: text(meta.title),
    date: dateText(meta.date),
    updated: dateText(meta.updated),
    summary: text(meta.summary),
    tags: list(meta.tags),
    draft: meta.draft === true,
    cover: text(meta.cover),
    aliases: list(meta.aliases),
    promptModels: list(meta.promptModels),
    promptScenes: list(meta.promptScenes),
    promptVariables: list(meta.promptVariables),
    promptVersion: text(meta.promptVersion),
    toolUrl: text(meta.toolUrl),
    toolPlatforms: list(meta.toolPlatforms),
    toolPricing: TOOL_PRICING.includes(meta.toolPricing as never)
      ? (meta.toolPricing as FormState["toolPricing"])
      : "",
    toolOpenSource:
      meta.toolOpenSource === true
        ? "true"
        : meta.toolOpenSource === false
          ? "false"
          : "",
    body: initial?.body ?? "",
  };
}

/** content/pitfalls/foo.md → /pitfalls/foo；系列 index.md 省略文件名 */
function publicHref(path: string): string {
  const parts = path.split("/").slice(1);
  const last = parts[parts.length - 1] ?? "";
  if (last === "index.md") {
    parts.pop();
  } else {
    parts[parts.length - 1] = last.replace(/\.md$/, "");
  }
  return `/${parts.map(encodeURIComponent).join("/")}`;
}

function ArrayEditor({
  label,
  hint,
  values,
  placeholder,
  onChange,
}: {
  label: string;
  hint?: string;
  values: string[];
  placeholder?: string;
  onChange: (next: string[]) => void;
}) {
  return (
    <div className={styles.array}>
      <div className={styles.arrayHead}>
        <span className={styles.label}>{label}</span>
        <button
          className={styles.arrayAdd}
          type="button"
          onClick={() => onChange([...values, ""])}
        >
          + 添加
        </button>
      </div>
      {hint ? <p className={styles.fieldHint}>{hint}</p> : null}
      {values.length === 0 ? (
        <p className={styles.arrayEmpty}>暂无</p>
      ) : (
        <div className={styles.arrayRows}>
          {values.map((value, index) => (
            <div className={styles.arrayRow} key={index}>
              <input
                className={styles.input}
                type="text"
                value={value}
                placeholder={placeholder}
                aria-label={`${label}第 ${index + 1} 项`}
                onChange={(event) => {
                  const next = [...values];
                  next[index] = event.target.value;
                  onChange(next);
                }}
              />
              <button
                className={styles.arrayRemove}
                type="button"
                aria-label={`删除${label}第 ${index + 1} 项`}
                onClick={() => onChange(values.filter((_, i) => i !== index))}
              >
                删除
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Field({
  id,
  label,
  hint,
  children,
}: {
  id?: string;
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      {hint ? <p className={styles.fieldHint}>{hint}</p> : null}
      {children}
    </div>
  );
}

export function ContentEditor({ mode, initial, defaultColumn }: ContentEditorProps) {
  const [form, setForm] = useState<FormState>(() =>
    toFormState(initial, defaultColumn ?? "pitfalls"),
  );
  const [sha, setSha] = useState<string | undefined>(initial?.sha);
  const [unknownMeta, setUnknownMeta] = useState<EditableMeta>(() => {
    const meta = initial?.meta ?? {};
    return Object.fromEntries(
      Object.entries(meta).filter(([key]) => !MANAGED_FIELDS.has(key)),
    );
  });
  const [unknownFields, setUnknownFields] = useState<string[]>(
    initial?.unknownFields ?? [],
  );
  const [issues, setIssues] = useState<string[]>(initial?.issues ?? []);

  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<SaveSuccess | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [conflict, setConflict] = useState<string | null>(null);
  const [pendingOverwrite, setPendingOverwrite] = useState(false);
  const [restored, setRestored] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [stash, setStash] = useState<DraftSnapshot | null>(null);

  const dirtyRef = useRef(false);
  const skipDraftWriteRef = useRef(false);
  const firstDraftEffect = useRef(true);

  const draftKey =
    mode === "edit" && initial
      ? `kb-admin-draft:${initial.path}`
      : "kb-admin-draft:new";

  const localDraft = useLocalDraft(draftKey);
  const [dismissedDraftKey, setDismissedDraftKey] = useState<string | null>(
    null,
  );
  const savedDraft = dismissedDraftKey === draftKey ? null : localDraft;

  const contentPath =
    mode === "edit" && initial
      ? initial.path
      : `content/${form.column}/${form.slug.trim()}.md`;

  const seriesInfo = useMemo(() => {
    const series = initial?.meta.series;
    if (typeof series !== "string" || series === "") return null;
    const order = initial?.meta.seriesOrder;
    return {
      series,
      seriesOrder: typeof order === "number" ? order : undefined,
      isIndex: initial?.path.endsWith("/index.md") ?? false,
    };
  }, [initial]);

  /* —— 本地草稿：进入页面时检测；编辑时每 2 秒落盘 —— */
  useEffect(() => {
    if (firstDraftEffect.current) {
      firstDraftEffect.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      if (skipDraftWriteRef.current) return;
      try {
        window.localStorage.setItem(
          draftKey,
          JSON.stringify({ savedAt: Date.now(), form } satisfies DraftSnapshot),
        );
      } catch {
        // 存储满或隐私模式时忽略
      }
    }, DRAFT_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [draftKey, form]);

  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  function patch(partial: Partial<FormState>) {
    setForm((prev) => ({ ...prev, ...partial }));
    dirtyRef.current = true;
    skipDraftWriteRef.current = false;
    setSuccess(null);
  }

  function clearDraftStorage() {
    skipDraftWriteRef.current = true;
    try {
      window.localStorage.removeItem(draftKey);
    } catch {
      // 忽略
    }
    setDismissedDraftKey(draftKey);
  }

  function restoreFromDraft(snapshot: DraftSnapshot) {
    setForm((prev) => ({
      ...prev,
      ...snapshot.form,
      tags: list(snapshot.form.tags ?? prev.tags),
      aliases: list(snapshot.form.aliases ?? prev.aliases),
      promptModels: list(snapshot.form.promptModels ?? prev.promptModels),
      promptScenes: list(snapshot.form.promptScenes ?? prev.promptScenes),
      promptVariables: list(snapshot.form.promptVariables ?? prev.promptVariables),
      toolPlatforms: list(snapshot.form.toolPlatforms ?? prev.toolPlatforms),
    }));
    dirtyRef.current = true;
    skipDraftWriteRef.current = false;
    if (mode === "edit") setRestored(true);
    setSuccess(null);
    setFailure(null);
  }

  function applyServerFile(file: EditableFile) {
    const nextForm = toFormState(file, form.column);
    setForm(nextForm);
    setSha(file.sha);
    setIssues(file.issues);
    setUnknownMeta(
      Object.fromEntries(
        Object.entries(file.meta).filter(([key]) => !MANAGED_FIELDS.has(key)),
      ),
    );
    setUnknownFields(file.unknownFields);
    dirtyRef.current = false;
  }

  function buildMeta(): EditableMeta {
    const meta: EditableMeta = {
      title: form.title.trim(),
      date: form.date,
      column: form.column,
      summary: form.summary.trim(),
      tags: cleanList(form.tags),
      draft: form.draft,
    };

    if (form.updated.trim()) meta.updated = form.updated.trim();
    if (form.cover.trim()) meta.cover = form.cover.trim();
    const aliases = cleanList(form.aliases);
    if (aliases.length > 0) meta.aliases = aliases;

    if (seriesInfo) {
      meta.series = seriesInfo.series;
      if (seriesInfo.seriesOrder !== undefined) {
        meta.seriesOrder = seriesInfo.seriesOrder;
      }
    }

    if (form.column === "prompts") {
      meta.promptModels = cleanList(form.promptModels);
      meta.promptScenes = cleanList(form.promptScenes);
      const variables = cleanList(form.promptVariables);
      if (variables.length > 0) meta.promptVariables = variables;
      meta.promptVersion = form.promptVersion.trim();
    }

    if (form.column === "tools") {
      meta.toolUrl = form.toolUrl.trim();
      meta.toolPlatforms = form.toolPlatforms;
      if (form.toolPricing !== "") meta.toolPricing = form.toolPricing;
      if (form.toolOpenSource !== "") {
        meta.toolOpenSource = form.toolOpenSource === "true";
      }
    }

    return { ...meta, ...unknownMeta };
  }

  function collectIssues(): string[] {
    const found: string[] = [];
    const title = form.title.trim();
    if (title.length < 4 || title.length > 50) {
      found.push("title：标题需 4–50 个字符");
    }
    if (!form.date) found.push("date：请选择发布日期");
    if (form.updated && form.date && form.updated < form.date) {
      found.push("updated：更新时间不能早于发布日期");
    }
    const summary = form.summary.trim();
    if (!summary) found.push("summary：摘要不能为空");
    else if (summary.length > 120) found.push("summary：摘要不超过 120 字");
    const tags = cleanList(form.tags);
    if (tags.length < 1) found.push("tags：至少 1 个标签");
    if (tags.length > 6) found.push("tags：最多 6 个标签");
    if (mode === "new" && !SLUG_RE.test(form.slug.trim())) {
      found.push("slug：只能是小写字母、数字与连字符，例如 nextjs-cache");
    }
    if (form.column === "prompts") {
      if (cleanList(form.promptModels).length === 0) {
        found.push("promptModels：至少填写一个适用模型");
      }
      if (cleanList(form.promptScenes).length === 0) {
        found.push("promptScenes：至少填写一个适用场景");
      }
      if (!form.promptVersion.trim()) {
        found.push("promptVersion：请填写版本，如 v1.2");
      }
    }
    if (form.column === "tools") {
      if (!/^https:\/\//.test(form.toolUrl.trim())) {
        found.push("toolUrl：工具链接必须是 https:// 开头");
      }
      const platforms = cleanList(form.toolPlatforms);
      if (platforms.length < 1 || platforms.length > 4) {
        found.push("toolPlatforms：平台需选择 1–4 个");
      }
      if (form.toolPricing === "") found.push("toolPricing：请选择价格类型");
    }
    if (!form.body.trim()) found.push("正文：正文不能为空");
    if (form.body.length > MAX_BODY_CHARS) {
      found.push("正文：超过 1 MB，请改走本地 Git 提交");
    }
    return found;
  }

  async function doSave(shaOverride?: string): Promise<void> {
    const clientIssues = collectIssues();
    if (clientIssues.length > 0) {
      setFailure({ message: "请先修正表单问题", issues: clientIssues });
      return;
    }

    const effectiveSha = shaOverride ?? sha;
    const payload = {
      path: contentPath,
      ...(effectiveSha ? { sha: effectiveSha } : {}),
      meta: buildMeta(),
      body: form.body,
    };

    try {
      const res = await fetch("/api/admin/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => null)) as
        | (SaveSuccess & { hint?: string; issues?: string[]; error?: string })
        | null;

      if (res.status === 409) {
        setConflict(data?.hint ?? "文件已被其他修改，请加载最新版本后重试");
        setSuccess(null);
        return;
      }
      if (res.status === 401) {
        setFailure({ message: "登录已过期，请重新登录后再保存" });
        return;
      }
      if (!res.ok || !data?.ok) {
        setFailure({
          message: data?.error ?? "保存失败，请稍后重试",
          issues: data?.issues,
        });
        return;
      }

      setSha(data.sha ?? shaOverride ?? sha);
      setSuccess(data);
      setConflict(null);
      setPendingOverwrite(false);
      setRestored(false);
      setStash(null);
      setFailure(null);
      setNotice(null);
      dirtyRef.current = false;
      clearDraftStorage();
    } catch {
      setFailure({ message: "网络错误，请重试；若不确定是否已提交，可先重新加载最新版本核对" });
    }
  }

  async function fetchLatest(): Promise<EditableFile | null> {
    try {
      const res = await fetch(
        `/api/admin/file?path=${encodeURIComponent(contentPath)}`,
      );
      const data = (await res.json().catch(() => null)) as
        | (EditableFile & { error?: string; hint?: string })
        | null;
      if (!res.ok || !data) {
        setFailure({
          message: data?.error ?? "加载最新版本失败，请稍后重试",
          issues: data?.hint ? [data.hint] : undefined,
        });
        return null;
      }
      return data;
    } catch {
      setFailure({ message: "网络错误，无法加载最新版本" });
      return null;
    }
  }

  async function handleLoadLatest() {
    if (busy) return;
    setBusy(true);
    try {
      const file = await fetchLatest();
      if (!file) return;
      setStash({ savedAt: Date.now(), form });
      applyServerFile(file);
      // 保留冲突前的本地草稿：加载最新版本不覆盖 localStorage 里的用户版本
      skipDraftWriteRef.current = true;
      setConflict(null);
      setPendingOverwrite(false);
      setRestored(false);
      setFailure(null);
      setNotice(
        "已加载 GitHub 最新版本；你刚才的修改已暂存，可点击「恢复我的草稿」继续处理。",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmOverwrite() {
    if (busy) return;
    setBusy(true);
    try {
      // 覆盖前再取一次最新 sha：从加载冲突到现在，远端可能又变了
      const file = await fetchLatest();
      if (!file) return;
      setSha(file.sha);
      await doSave(file.sha);
    } finally {
      setBusy(false);
    }
  }

  function handleSaveClick(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || conflict) return;
    if (restored) {
      setPendingOverwrite(true);
      return;
    }
    setBusy(true);
    void doSave().finally(() => setBusy(false));
  }

  const isEdit = mode === "edit" && initial !== undefined;
  const lockedAfterCreate = mode === "new" && Boolean(sha);
  const previewHref = isEdit ? publicHref(initial.path) : null;
  const createdEditHref =
    !isEdit && sha ? `/admin/edit/${form.column}/${form.slug.trim()}` : null;

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1 className={styles.title}>
          {isEdit ? "编辑内容" : "新建文章"}
        </h1>
        <p className={styles.path}>
          {isEdit ? initial.path : contentPath}
          {isEdit && sha ? <span className={styles.sha}>sha {sha.slice(0, 7)}</span> : null}
        </p>
        <p className={styles.desc}>
          {isEdit
            ? "编辑的是 GitHub 上的最新内容；保存是一次提交，Vercel 约 1–3 分钟后部署，不等于立即上线。"
            : "新建独立文章会写入 content/<栏目>/<slug>.md；系列与章节请走本地 Git。"}
          {previewHref ? (
            <>
              {" "}
              <a href={previewHref} target="_blank" rel="noreferrer">
                查看公开页面
              </a>
            </>
          ) : null}
        </p>
      </header>

      {savedDraft ? (
        <div className={styles.banner} role="status">
          <span>
            发现本地未保存草稿（
            {new Date(savedDraft.savedAt).toLocaleString("zh-CN", {
              hour12: false,
            })}
            ）。
          </span>
          <span className={styles.bannerActions}>
            <button
              type="button"
              className={styles.bannerBtn}
              onClick={() => {
                restoreFromDraft(savedDraft);
                setDismissedDraftKey(draftKey);
                setNotice("已恢复本地草稿；保存前会提示确认覆盖远端。");
              }}
            >
              恢复草稿
            </button>
            <button
              type="button"
              className={styles.bannerBtnDanger}
              onClick={clearDraftStorage}
            >
              丢弃草稿
            </button>
          </span>
        </div>
      ) : null}

      {stash ? (
        <div className={styles.banner} role="status">
          <span>冲突处理中：你的版本已暂存。</span>
          <span className={styles.bannerActions}>
            <button
              type="button"
              className={styles.bannerBtn}
              onClick={() => {
                restoreFromDraft(stash);
                setStash(null);
                setNotice("已恢复你的草稿；保存前会提示确认覆盖远端。");
              }}
            >
              恢复我的草稿
            </button>
            <button
              type="button"
              className={styles.bannerBtnDanger}
              onClick={() => setStash(null)}
            >
              放弃我的草稿
            </button>
          </span>
        </div>
      ) : null}

      {notice ? (
        <div className={styles.notice} role="status">
          {notice}
        </div>
      ) : null}

      {issues.length > 0 ? (
        <div className={styles.issues} role="alert">
          <h2 className={styles.blockTitle}>文件校验问题</h2>
          <ul>
            {issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {failure ? (
        <div className={styles.error} role="alert">
          <p>{failure.message}</p>
          {failure.issues && failure.issues.length > 0 ? (
            <ul>
              {failure.issues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {conflict ? (
        <div className={styles.conflict} role="alert">
          <h2 className={styles.blockTitle}>保存冲突：文件已被其他修改</h2>
          <p>
            {conflict}。系统不会自动合并，请选择「加载最新版本」手动对比，或用「以我的版本覆盖」。
          </p>
          <div className={styles.conflictActions}>
            <button
              type="button"
              className={styles.primaryBtn}
              disabled={busy}
              onClick={() => void handleLoadLatest()}
            >
              加载最新版本
            </button>
            <button
              type="button"
              className={styles.dangerBtn}
              disabled={busy}
              onClick={() => setPendingOverwrite(true)}
            >
              以我的版本覆盖
            </button>
          </div>

          {pendingOverwrite ? (
            <div className={styles.overwriteBox}>
              <p>
                确认覆盖：将重新读取最新 sha，并用当前编辑器内容提交；对方的修改会被覆盖。
                建议先「加载最新版本」对比后再决定。
              </p>
              <div className={styles.conflictActions}>
                <button
                  type="button"
                  className={styles.dangerBtn}
                  disabled={busy}
                  onClick={() => void handleConfirmOverwrite()}
                >
                  确认覆盖并提交
                </button>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  disabled={busy}
                  onClick={() => setPendingOverwrite(false)}
                >
                  取消
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {pendingOverwrite && !conflict ? (
        <div className={styles.conflict} role="alert">
          <h2 className={styles.blockTitle}>确认覆盖远端</h2>
          <p>
            你恢复了本地草稿。提交前需要确认：将重新读取最新 sha，并用当前内容覆盖远端最新版本。
          </p>
          <div className={styles.conflictActions}>
            <button
              type="button"
              className={styles.dangerBtn}
              disabled={busy}
              onClick={() => void handleConfirmOverwrite()}
            >
              确认覆盖并提交
            </button>
            <button
              type="button"
              className={styles.secondaryBtn}
              disabled={busy}
              onClick={() => setPendingOverwrite(false)}
            >
              取消
            </button>
          </div>
        </div>
      ) : null}

      {success ? (
        <div className={styles.success} role="status">
          <p>{success.message}</p>
          <p className={styles.successMeta}>
            {success.commitUrl ? (
              <a href={success.commitUrl} target="_blank" rel="noreferrer">
                查看这次提交
              </a>
            ) : null}
            {createdEditHref ? (
              <>
                {" · "}
                <Link href={createdEditHref}>在编辑页打开</Link>
              </>
            ) : null}
          </p>
        </div>
      ) : null}

      <form className={styles.form} onSubmit={handleSaveClick}>
        <section className={styles.section} aria-labelledby="sec-basic">
          <h2 id="sec-basic" className={styles.sectionTitle}>
            基本信息
          </h2>

          <Field id="field-title" label="标题（4–50 字）">
            <input
              id="field-title"
              className={styles.input}
              type="text"
              value={form.title}
              maxLength={50}
              onChange={(event) => patch({ title: event.target.value })}
            />
          </Field>

          <div className={styles.grid2}>
            <Field id="field-column" label="栏目" hint={isEdit ? "既有文件栏目不可改" : undefined}>
              <select
                id="field-column"
                className={styles.input}
                value={form.column}
                disabled={isEdit || lockedAfterCreate}
                onChange={(event) =>
                  patch({ column: event.target.value as Column })
                }
              >
                {COLUMNS.map((column) => (
                  <option key={column.id} value={column.id}>
                    {column.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              id="field-slug"
              label="slug"
              hint={
                isEdit
                  ? "发布后 slug 只读；重命名请走本地 Git"
                  : "小写字母、数字与连字符，如 nextjs-cache"
              }
            >
              <input
                id="field-slug"
                className={`${styles.input} ${styles.mono}`}
                type="text"
                value={form.slug}
                disabled={isEdit || lockedAfterCreate}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                onChange={(event) => patch({ slug: event.target.value })}
              />
            </Field>
          </div>

          {seriesInfo ? (
            <p className={styles.seriesLine}>
              所属系列：<code>{seriesInfo.series}</code>
              {seriesInfo.seriesOrder !== undefined ? (
                <>
                  ，seriesOrder = <code>{seriesInfo.seriesOrder}</code>
                </>
              ) : null}
              {seriesInfo.isIndex ? "（系列总览）" : "（章节）"}
              <span> — 系列结构字段只读，创建系列/章节请走本地 Git。</span>
            </p>
          ) : null}

          <div className={styles.grid2}>
            <Field id="field-date" label="发布日期">
              <input
                id="field-date"
                className={styles.input}
                type="date"
                value={form.date}
                onChange={(event) => patch({ date: event.target.value })}
              />
            </Field>
            <Field id="field-updated" label="更新时间（可选）">
              <input
                id="field-updated"
                className={styles.input}
                type="date"
                value={form.updated}
                onChange={(event) => patch({ updated: event.target.value })}
              />
            </Field>
          </div>

          <Field id="field-summary" label="摘要（≤ 120 字）">
            <textarea
              id="field-summary"
              className={styles.textarea}
              rows={2}
              maxLength={120}
              value={form.summary}
              onChange={(event) => patch({ summary: event.target.value })}
            />
          </Field>

          <ArrayEditor
            label="标签 tags（1–6 个）"
            values={form.tags}
            placeholder="如 Next.js"
            onChange={(next) => patch({ tags: next })}
          />
        </section>

        <section className={styles.section} aria-labelledby="sec-publish">
          <h2 id="sec-publish" className={styles.sectionTitle}>
            发布设置
          </h2>
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              checked={form.draft}
              onChange={(event) => patch({ draft: event.target.checked })}
            />
            标记为草稿（draft: true，不参与构建与搜索索引）
          </label>

          <div className={styles.grid2}>
            <Field id="field-cover" label="封面图路径（可选）">
              <input
                id="field-cover"
                className={`${styles.input} ${styles.mono}`}
                type="text"
                placeholder="/images/<栏目>/<slug>/cover.png"
                value={form.cover}
                onChange={(event) => patch({ cover: event.target.value })}
              />
            </Field>
          </div>

          <ArrayEditor
            label="旧路径 aliases（可选）"
            hint="slug 变更时保留旧链接，写入后需配合跳转规则使用"
            values={form.aliases}
            placeholder="/pitfalls/old-slug"
            onChange={(next) => patch({ aliases: next })}
          />
        </section>

        {form.column === "prompts" ? (
          <section className={styles.section} aria-labelledby="sec-prompts">
            <h2 id="sec-prompts" className={styles.sectionTitle}>
              提示词库专属字段
            </h2>
            <ArrayEditor
              label="适用模型 promptModels（至少 1 个）"
              values={form.promptModels}
              placeholder="如 GPT-5"
              onChange={(next) => patch({ promptModels: next })}
            />
            <ArrayEditor
              label="适用场景 promptScenes（至少 1 个）"
              values={form.promptScenes}
              placeholder="如 代码审查"
              onChange={(next) => patch({ promptScenes: next })}
            />
            <ArrayEditor
              label="占位变量 promptVariables（可选）"
              values={form.promptVariables}
              placeholder="如 language"
              onChange={(next) => patch({ promptVariables: next })}
            />
            <Field id="field-prompt-version" label="版本 promptVersion">
              <input
                id="field-prompt-version"
                className={`${styles.input} ${styles.mono}`}
                type="text"
                placeholder="v1.0"
                value={form.promptVersion}
                onChange={(event) => patch({ promptVersion: event.target.value })}
              />
            </Field>
            <p className={styles.fieldHint}>
              正文里的 {"{{变量}}"} 一致性只提示、不阻断保存。
            </p>
          </section>
        ) : null}

        {form.column === "tools" ? (
          <section className={styles.section} aria-labelledby="sec-tools">
            <h2 id="sec-tools" className={styles.sectionTitle}>
              常用工具专属字段
            </h2>
            <Field id="field-tool-url" label="工具链接 toolUrl（https）">
              <input
                id="field-tool-url"
                className={`${styles.input} ${styles.mono}`}
                type="text"
                placeholder="https://example.com"
                value={form.toolUrl}
                onChange={(event) => patch({ toolUrl: event.target.value })}
              />
            </Field>

            <div className={styles.field}>
              <span className={styles.label}>
                支持平台 toolPlatforms（1–4 个）
              </span>
              <div className={styles.platforms}>
                {TOOL_PLATFORMS.map((platform) => (
                  <label key={platform} className={styles.platform}>
                    <input
                      type="checkbox"
                      checked={form.toolPlatforms.includes(platform)}
                      onChange={(event) => {
                        const next = event.target.checked
                          ? [...form.toolPlatforms, platform]
                          : form.toolPlatforms.filter(
                              (item) => item !== platform,
                            );
                        patch({ toolPlatforms: next });
                      }}
                    />
                    {platform}
                  </label>
                ))}
              </div>
            </div>

            <div className={styles.grid2}>
              <Field id="field-tool-pricing" label="价格 toolPricing">
                <select
                  id="field-tool-pricing"
                  className={styles.input}
                  value={form.toolPricing}
                  onChange={(event) =>
                    patch({
                      toolPricing: event.target
                        .value as FormState["toolPricing"],
                    })
                  }
                >
                  <option value="">请选择</option>
                  {TOOL_PRICING.map((pricing) => (
                    <option key={pricing} value={pricing}>
                      {TOOL_PRICING_LABEL[pricing]}（{pricing}）
                    </option>
                  ))}
                </select>
              </Field>

              <Field id="field-tool-oss" label="开源情况 toolOpenSource">
                <select
                  id="field-tool-oss"
                  className={styles.input}
                  value={form.toolOpenSource}
                  onChange={(event) =>
                    patch({
                      toolOpenSource: event.target
                        .value as FormState["toolOpenSource"],
                    })
                  }
                >
                  <option value="">未设置</option>
                  <option value="true">开源</option>
                  <option value="false">闭源</option>
                </select>
              </Field>
            </div>
          </section>
        ) : null}

        {unknownFields.length > 0 ? (
          <section className={styles.warning} aria-labelledby="sec-unknown">
            <h2 id="sec-unknown" className={styles.blockTitle}>
              未知扩展字段（原样保留）
            </h2>
            <p>
              以下字段不在内容规范里，本次保存会按原值带回：
              <code>{unknownFields.join(", ")}</code>
            </p>
            {unknownFields.includes("visibility") ? (
              <p className={styles.warningStrong}>
                visibility 已废弃：请删除该字段，仅用 draft 控制发布；保存会被服务端拒绝。
              </p>
            ) : null}
          </section>
        ) : null}

        <section className={styles.section} aria-labelledby="sec-body">
          <h2 id="sec-body" className={styles.sectionTitle}>
            正文（Markdown，不写一级标题）
          </h2>
          <p className={styles.fieldHint}>
            图片请走本地 Git：public/images/&lt;栏目&gt;/&lt;slug&gt;/，首版不提供上传。
            正文上限 1 MB（约 10 万中文字符）。
          </p>
          <textarea
            aria-labelledby="sec-body"
            className={`${styles.textarea} ${styles.body}`}
            value={form.body}
            spellCheck={false}
            onChange={(event) => patch({ body: event.target.value })}
          />
          <p className={styles.counter}>
            {form.body.length.toLocaleString("zh-CN")} 字符
            {form.body.length > MAX_BODY_CHARS ? "（超过 1 MB 上限）" : ""}
          </p>
        </section>

        <div className={styles.actions}>
          <button
            className={styles.primaryBtn}
            type="submit"
            disabled={busy || conflict !== null}
          >
            {busy ? "处理中…" : "保存到 GitHub"}
          </button>
          <span className={styles.actionHint}>
            {conflict
              ? "存在冲突：请先在顶部处理冲突。"
              : restored
                ? "当前内容来自本地草稿，提交前会要求确认覆盖。"
                : "保存后需等待 Vercel 部署（约 1–3 分钟）才对外可见。"}
          </span>
        </div>
      </form>
    </div>
  );
}
