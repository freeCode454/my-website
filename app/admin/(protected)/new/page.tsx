import type { Metadata } from "next";
import { ContentEditor } from "@/components/admin/content-editor";
import { isColumn } from "@/lib/content/columns";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "新建文章",
  robots: { index: false, follow: false },
};

/** 新建独立文章（验收 F-21）；系列/章节不在首版范围 */
export default async function AdminNewPage({
  searchParams,
}: {
  searchParams: Promise<{ column?: string }>;
}) {
  const { column } = await searchParams;
  const defaultColumn =
    typeof column === "string" && isColumn(column) ? column : "pitfalls";

  return <ContentEditor mode="new" defaultColumn={defaultColumn} />;
}
