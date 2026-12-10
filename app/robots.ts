import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * robots（验收 L-04）：允许全站抓取，只挡管理区与 API，并声明完整 sitemap 地址。
 * `/search` 不在这里屏蔽——它靠页面级 noindex，robots 屏蔽反而会让爬虫读不到 noindex。
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/admin/", "/api/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
