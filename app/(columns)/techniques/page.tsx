import type { Metadata } from "next";
import { ColumnPage } from "@/components/content-pages/column-page";
import { columnMetadata } from "@/lib/content/meta";

export function generateMetadata(): Metadata {
  return columnMetadata("techniques");
}

export default function TechniquesPage() {
  return <ColumnPage column="techniques" />;
}
