/**
 * 内容字段的枚举词表。
 * 单独成文件是为了让管理区编辑器（客户端组件）也能引用，
 * 而不必把整个 zod schema 打进浏览器包。
 */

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

export const TOOL_PRICING_LABEL: Record<(typeof TOOL_PRICING)[number], string> = {
  free: "免费",
  freemium: "免费增值",
  paid: "付费",
};
