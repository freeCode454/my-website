import type { Metadata } from "next";
import { COLUMN_MAP, type Column } from "./columns";
import { getChapterNode, getNode } from "./load";

export function columnMetadata(column: Column): Metadata {
  const info = COLUMN_MAP[column];
  return {
    title: info.name,
    description: info.description,
  };
}

export function articleMetadata(column: Column, slug: string): Metadata {
  const node = getNode(column, slug);
  if (!node) return {};
  return {
    title: node.meta.title,
    description: node.meta.summary,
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
  };
}
