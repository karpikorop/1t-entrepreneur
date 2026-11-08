"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { documentSections, type SectionKey } from "@/lib/document-sections";
import type { DocumentFilter, DocumentListRow, FilterOption } from "@/server/document-list";
import { DocumentFilters } from "./DocumentFilters";
import { DocumentsTable } from "./DocumentsTable";
import { documentListHref } from "./filters";

interface DocumentListViewProps {
  sectionKey: SectionKey;
  filter: DocumentFilter;
  today: string;
  rows: DocumentListRow[];
  total: number;
  counterparties: FilterOption[];
  warehouses: FilterOption[];
}

/** Filters and table share one navigation, so the table shows loading while the server reads the new page. */
export function DocumentListView({ sectionKey, filter, today, rows, total, ...options }: DocumentListViewProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const section = documentSections[sectionKey];
  const listHref = documentListHref(section, filter);

  const navigate = (next: DocumentFilter) =>
    startTransition(() => router.push(documentListHref(section, next), { scroll: false }));

  return (
    <>
      <DocumentFilters
        section={section}
        filter={filter}
        today={today}
        onChange={(patch) => navigate({ ...filter, ...patch, page: 1 })}
        {...options}
      />
      <DocumentsTable
        section={section}
        rows={rows}
        total={total}
        page={filter.page}
        fetching={pending}
        listHref={listHref}
        onPageChange={(page) => navigate({ ...filter, page })}
        onShowAllTime={filter.period ? () => navigate({ ...filter, period: null, page: 1 }) : undefined}
      />
    </>
  );
}
