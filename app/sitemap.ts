import type { MetadataRoute } from "next";
import { COLUMNS } from "@/lib/content/columns";
import { getContentIndex, getNodeHref } from "@/lib/content/load";
import { SITE_URL } from "@/lib/site";

/**
 * 站点地图（验收 L-03）。
 *
 * 条目 = 首页 1 + 栏目页 5 + 非 draft 的文章/系列总览/章节；
 * 不含 `/admin`、`/api`、`/search` 与草稿（草稿在内容加载层已被过滤）。
 * lastModified 取 `updated ?? date`。
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const { articles, series, chapters } = getContentIndex();
  const nodes = [...articles, ...series, ...chapters];

  const timestamps = nodes.map((node) =>
    (node.meta.updated ?? node.meta.date).getTime(),
  );
  const latest =
    timestamps.length > 0 ? new Date(Math.max(...timestamps)) : undefined;

  return [
    {
      url: `${SITE_URL}/`,
      lastModified: latest,
      changeFrequency: "daily",
      priority: 1,
    },
    ...COLUMNS.map((column) => ({
      url: `${SITE_URL}/${column.id}`,
      lastModified: latest,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...nodes.map((node) => ({
      url: `${SITE_URL}${getNodeHref(node)}`,
      lastModified: node.meta.updated ?? node.meta.date,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
