"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Amount } from "@/components/Amount";
import { DocumentStatusBadge } from "@/components/DocumentStatusBadge";
import { DocumentTypeIcon } from "@/components/DocumentTypeIcon";
import { useTimeZone } from "@/components/TimeZoneProvider";
import { formatDateTime } from "@/lib/dates";
import { documentHref } from "@/lib/document-sections";
import type { DocumentRef } from "@/server/document-view";

interface RelatedDocumentsProps {
  base: DocumentRef | null;
  dependents: DocumentRef[];
  back: string | null;
}

/** The base of this document and the documents created on its base. */
export function RelatedDocuments({ base, dependents, back }: RelatedDocumentsProps) {
  const t = useTranslations("document.related");
  const td = useTranslations("documents");
  const timeZone = useTimeZone();
  const groups = [
    { key: "base", label: t("base"), rows: base ? [base] : [] },
    { key: "dependent", label: t("dependent"), rows: dependents },
  ].filter((group) => group.rows.length > 0);

  if (groups.length === 0) {
    return <p className="py-4 text-sm text-muted-foreground md:px-5">{t("empty")}</p>;
  }

  return (
    <div className="flex flex-col gap-3 pt-3 md:p-3">
      {groups.map((group) => (
        <div key={group.key}>
          <h3 className="pb-1 text-xs font-medium text-muted-foreground md:px-2">{group.label}</h3>
          <ul className="flex flex-col">
            {group.rows.map((row) => (
              <li key={row.id}>
                <Link
                  href={documentHref(row.id, back)}
                  className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50 md:mx-0 md:py-2"
                >
                  <DocumentTypeIcon type={row.type} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5 md:flex-row md:items-center md:gap-3">
                    <span className="truncate font-medium md:flex-1">
                      {td(`types.${row.type}`)} № {row.number}
                    </span>
                    <span className="text-[0.8125rem] text-muted-foreground tabular-nums">
                      {row.date ? formatDateTime(row.date, timeZone) : td("noDate")}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1 md:flex-row-reverse md:items-center md:gap-4">
                    <Amount value={row.total} className="min-w-24 text-right font-medium" />
                    <DocumentStatusBadge type={row.type} status={row.status} />
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground/60 max-md:hidden" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
