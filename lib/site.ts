export const SITE = {
  name: "知新录",
  subtitle: "个人学习知识库",
  author: "山禾",
  tagline: "写给自己，也写给偶然路过的你。",
  description:
    "知新录：个人学习知识库，收录踩坑记录、工具与技巧、提示词库、常用工具与学习心得。",
  license: "CC BY-NC-SA 4.0",
} as const;

/**
 * 站点绝对地址，用于 metadataBase、canonical、sitemap 与 robots。
 * 生产环境必须配置 SITE_URL（真实域名、无尾斜杠）；未配置时退回本地地址，
 * 保证本地构建与验证不会失败。
 */
export const SITE_URL = (
  process.env.SITE_URL ?? "http://localhost:3000"
).replace(/\/+$/, "");
