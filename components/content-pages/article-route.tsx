import { notFound } from "next/navigation";
import { ArticleView } from "@/components/article/article-view";
import type { Column } from "@/lib/content/columns";
import {
  getChapterNode,
  getNode,
  getSeriesNode,
} from "@/lib/content/load";

/** /<column>/<slug>：独立文章或系列首页 */
export async function ArticleRoute({
  column,
  slug,
}: {
  column: Column;
  slug: string;
}) {
  const node = getNode(column, slug);
  if (!node) notFound();
  return <ArticleView node={node} />;
}

/** /<column>/<series>/<chapter>：系列章节 */
export async function ChapterRoute({
  column,
  series,
  chapter,
}: {
  column: Column;
  series: string;
  chapter: string;
}) {
  const seriesNode = getSeriesNode(column, series);
  const node = getChapterNode(column, series, chapter);
  if (!seriesNode || !node) notFound();
  return <ArticleView node={node} series={seriesNode} />;
}
