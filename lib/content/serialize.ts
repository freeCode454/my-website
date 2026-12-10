import matter from "gray-matter";
import { KNOWN_META_FIELDS } from "./schema";

/**
 * 内容文件的解析与序列化（内容规范 §4.4）。
 *
 * 后台保存不直接用 gray-matter 的 dump：它不保证字段顺序、引号风格与块状数组，
 * 会让「不做修改直接保存」产生 diff（验收 F-19）。这里按规范固定输出：
 *   1. 字段顺序 = KNOWN_META_FIELDS（规范表格顺序），未知字段按原顺序追加在末尾；
 *   2. 日期不加引号、布尔与枚举小写；
 *   3. 数组一律块状写法（两格缩进的 `- `）；
 *   4. title / summary 始终加双引号（规范示例与现有文件都这样写，保证往返逐字节一致）；
 *      其余字符串仅在 YAML 需要时才加引号；
 *   5. draft 为 false 时不写（默认值），其余可选字段为 undefined 时省略。
 */

const ALWAYS_QUOTED = new Set(["title", "summary"]);
const KNOWN = new Set<string>(KNOWN_META_FIELDS);

const NUMERIC_RE = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/;
const DATE_LIKE_RE = /^\d{4}-\d{2}-\d{2}/;
const RESERVED_RE = /^(?:true|false|null|yes|no|on|off|~)$/i;
const SPECIAL_START_RE = /^[-?:,[\]{}#&*!|>'"%@`]/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof Date)
  );
}

function formatDate(value: Date): string {
  const iso = value.toISOString();
  return iso.endsWith("T00:00:00.000Z") ? iso.slice(0, 10) : iso;
}

/** 该字符串直接写进 YAML 是否会产生歧义 */
function needsQuotes(text: string): boolean {
  if (text === "") return true;
  if (text !== text.trim()) return true;
  if (SPECIAL_START_RE.test(text)) return true;
  if (text.includes(": ") || text.endsWith(":")) return true;
  if (text.includes(" #")) return true;
  if (/[\n\r\t]/.test(text)) return true;
  if (RESERVED_RE.test(text)) return true;
  if (NUMERIC_RE.test(text)) return true;
  if (DATE_LIKE_RE.test(text)) return true;
  return false;
}

function scalar(value: unknown, forceQuote = false): string {
  if (value instanceof Date) return formatDate(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : JSON.stringify(String(value));
  }
  if (value === null || value === undefined) return "null";
  const text = String(value);
  return forceQuote || needsQuotes(text) ? JSON.stringify(text) : text;
}

function keyText(key: string): string {
  return needsQuotes(key) ? JSON.stringify(key) : key;
}

function pushValue(
  lines: string[],
  key: string,
  value: unknown,
  indent: string,
  forceQuote = false,
): void {
  const name = keyText(key);

  if (Array.isArray(value)) {
    if (value.length === 0) {
      lines.push(`${indent}${name}: []`);
      return;
    }
    lines.push(`${indent}${name}:`);
    for (const item of value) {
      if (isPlainObject(item)) {
        lines.push(`${indent}  -`);
        pushObject(lines, item, `${indent}    `);
      } else {
        lines.push(`${indent}  - ${scalar(item)}`);
      }
    }
    return;
  }

  if (isPlainObject(value)) {
    lines.push(`${indent}${name}:`);
    pushObject(lines, value, `${indent}  `);
    return;
  }

  lines.push(`${indent}${name}: ${scalar(value, forceQuote)}`);
}

function pushObject(
  lines: string[],
  value: Record<string, unknown>,
  indent: string,
): void {
  for (const [key, item] of Object.entries(value)) {
    if (item === undefined) continue;
    pushValue(lines, key, item, indent);
  }
}

/** frontmatter + 正文 → 完整文件文本（LF 换行，文件末尾恰好一个换行） */
export function serializeContentFile(
  meta: Record<string, unknown>,
  body: string,
): string {
  const lines: string[] = [];

  for (const key of KNOWN_META_FIELDS) {
    const value = meta[key];
    if (value === undefined) continue;
    if (key === "draft" && value === false) continue;
    pushValue(lines, key, value, "", ALWAYS_QUOTED.has(key));
  }

  // 未知扩展字段原样保留，按原顺序追加（内容规范 4.4-7）
  for (const [key, value] of Object.entries(meta)) {
    if (KNOWN.has(key) || value === undefined) continue;
    pushValue(lines, key, value, "");
  }

  const frontmatter = lines.map((line) => `${line}\n`).join("");
  const text = body.replace(/^\n+/, "").replace(/\s+$/, "");
  if (text === "") return `---\n${frontmatter}---\n`;
  return `---\n${frontmatter}---\n\n${text}\n`;
}

export interface ParsedContentFile {
  /** 原始 frontmatter 对象，含未知扩展字段；字段校验交给调用方 */
  data: Record<string, unknown>;
  /** 不含 frontmatter 的正文（保留原始空白） */
  body: string;
  unknownFields: string[];
}

/** 解析内容文件；不做 schema 校验，便于编辑器先展示问题再决定如何处理 */
export function parseContentFile(text: string): ParsedContentFile {
  const { data, content } = matter(text);
  const record = data as Record<string, unknown>;
  return {
    data: record,
    body: content,
    unknownFields: Object.keys(record).filter((key) => !KNOWN.has(key)),
  };
}
