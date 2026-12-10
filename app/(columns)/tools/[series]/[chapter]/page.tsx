import type { Metadata } from "next";
import { ChapterRoute } from "@/components/content-pages/article-route";
import { getColumnChapterParams } from "@/lib/content/load";
import { chapterMetadata } from "@/lib/content/meta";

export const dynamicParams = false;

export function generateStaticParams() {
  return getColumnChapterParams("tools");
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ series: string; chapter: string }>;
}): Promise<Metadata> {
  const { series, chapter } = await params;
  return chapterMetadata("tools", series, chapter);
}

export default async function Page({
  params,
}: {
  params: Promise<{ series: string; chapter: string }>;
}) {
  const { series, chapter } = await params;
  return <ChapterRoute column="tools" series={series} chapter={chapter} />;
}
