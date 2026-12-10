import type { Metadata } from "next";
import { ArticleRoute } from "@/components/content-pages/article-route";
import { getColumnSlugs } from "@/lib/content/load";
import { articleMetadata } from "@/lib/content/meta";

export const dynamicParams = false;

export function generateStaticParams() {
  return getColumnSlugs("insights").map((series) => ({ series }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ series: string }>;
}): Promise<Metadata> {
  const { series } = await params;
  return articleMetadata("insights", series);
}

export default async function Page({
  params,
}: {
  params: Promise<{ series: string }>;
}) {
  const { series } = await params;
  return <ArticleRoute column="insights" slug={series} />;
}
