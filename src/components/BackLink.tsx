"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { documentSections, sectionOfHref } from "@/lib/document-sections";

/** Goes back to the list the document was opened from, with its filters. Without one, to all documents. */
export function BackLink({ back }: { back: string | null }) {
  const t = useTranslations("documents.sections");
  const href = back ?? documentSections.all.href;

  return (
    <Link
      href={href}
      className="group -ml-1 inline-flex w-fit items-center gap-1.5 rounded-md px-1 py-0.5 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
      {t(sectionOfHref(href).key)}
    </Link>
  );
}
