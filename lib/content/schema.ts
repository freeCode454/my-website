import { z } from "zod";
import { COLUMN_IDS } from "./columns";

/** slug 规则：小写字母、数字，以单个连字符分隔 */
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const TOOL_PLATFORMS = [
  "Web",
  "Windows",
  "macOS",
  "Linux",
  "iOS",
  "Android",
  "CLI",
  "插件",
] as const;

export const TOOL_PRICING = ["free", "freemium", "paid"] as const;

/** 日期：允许 YAML 原生日期或 YYYY-MM-DD 字符串 */
const isoDate = z.coerce.date({
  invalid_type_error: "日期需为 YYYY-MM-DD 格式",
});

/**
 * frontmatter 校验（docs/content-spec-v0.1.md §2）。
 * 未知的扩展字段原样保留，方便后续管线平滑加字段。
 */
const baseFields = z.object({
  title: z
    .string()
    .min(4, "标题至少 4 个字符")
    .max(50, "标题不超过 50 个字符"),
  date: isoDate,
  updated: isoDate.optional(),
  column: z.enum(COLUMN_IDS),
  series: z
    .string()
    .regex(SLUG_RE, "series 只能是小写字母、数字与连字符")
    .optional(),
  seriesOrder: z.number().int().min(0).optional(),
  summary: z
    .string()
    .min(1, "摘要不能为空")
    .max(120, "摘要不超过 120 字"),
  tags: z
    .array(z.string().min(1))
    .min(1, "至少 1 个标签")
    .max(6, "最多 6 个标签"),
  draft: z.boolean().default(false),
  cover: z
    .string()
    .regex(/^\/images\//, "封面路径需以 /images/ 开头")
    .optional(),
  aliases: z.array(z.string().min(1)).optional(),

  // 提示词库专用
  promptModels: z.array(z.string().min(1)).min(1).optional(),
  promptScenes: z.array(z.string().min(1)).min(1).optional(),
  promptVariables: z.array(z.string().min(1)).optional(),
  promptVersion: z.string().min(1).optional(),

  // 常用工具专用
  toolUrl: z.string().url().startsWith("https://", "工具链接必须是 https").optional(),
  toolPlatforms: z.array(z.enum(TOOL_PLATFORMS)).min(1).max(4).optional(),
  toolPricing: z.enum(TOOL_PRICING).optional(),
  toolOpenSource: z.boolean().optional(),
});

export const postMetaSchema = baseFields
  .passthrough()
  .superRefine((meta, ctx) => {
    const add = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: z.ZodIssueCode.custom, path, message });

    if (meta.updated && meta.updated.getTime() < meta.date.getTime()) {
      add(["updated"], "updated 不能早于 date");
    }

    if (meta.series === undefined && meta.seriesOrder !== undefined) {
      add(["seriesOrder"], "seriesOrder 需要配合 series 一起填写");
    }

    if (meta.column === "prompts") {
      const required = ["promptModels", "promptScenes", "promptVersion"] as const;
      for (const key of required) {
        if (meta[key] === undefined) add([key], "提示词库条目必须填写该字段");
      }
    }

    if (meta.column === "tools") {
      const required = ["toolUrl", "toolPlatforms", "toolPricing"] as const;
      for (const key of required) {
        if (meta[key] === undefined) add([key], "常用工具条目必须填写该字段");
      }
    }
  });

export type PostMeta = z.infer<typeof postMetaSchema>;
