"use client";

import { Anchor } from "@mantine/core";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { documentSections, sectionOfHref } from "@/lib/document-sections";

/** Goes back to the list the document was opened from, with its filters. Without one, to all documents. */
export function BackLink({ back }: { back: string | null }) {
  const t = useTranslations("documents.sections");
  const href = back ?? documentSections.all.href;

  return (
    <Anchor component={Link} href={href} size="sm" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
      <ArrowLeft size={16} />
      {t(sectionOfHref(href).key)}
    </Anchor>
  );
}
