import type { Metadata } from "next";
import { COLUMN_MAP, type Column } from "./columns";
import { getChapterNode, getNode, getNodeHref } from "./load";

/**
 * 页面 metadata 统一出口。
 * canonical 用相对路径，由根布局的 metadataBase（SITE_URL）补全为绝对地址，
 * 保证与 sitemap、robots 中的域名一致（验收 L-09）。
 */
export function columnMetadata(column: Column): Metadata {
  const info = COLUMN_MAP[column];
  return {
    title: info.name,
    description: info.description,
    alternates: { canonical: `/${column}` },
  };
}

export function articleMetadata(column: Column, slug: string): Metadata {
  const node = getNode(column, slug);
  if (!node) return {};
  return {
    title: node.meta.title,
    description: node.meta.summary,
    alternates: { canonical: getNodeHref(node) },
  };
}

export function chapterMetadata(
  column: Column,
  series: string,
  chapter: string,
): Metadata {
  const node = getChapterNode(column, series, chapter);
  if (!node) return {};
  return {
    title: node.meta.title,
    description: node.meta.summary,
    alternates: { canonical: getNodeHref(node) },
  };
}
