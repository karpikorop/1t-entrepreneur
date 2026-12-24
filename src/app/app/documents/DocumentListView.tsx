"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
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
  /** The last choice of the user, also while the server still reads the page for it. */
  const [chosenFilter, setChosenFilter] = useOptimistic(filter);
  const section = documentSections[sectionKey];
  const listHref = documentListHref(section, filter);

  const navigate = (next: DocumentFilter) =>
    startTransition(() => {
      setChosenFilter(next);
      router.push(documentListHref(section, next), { scroll: false });
    });

  return (
    <>
      <DocumentFilters
        section={section}
        filter={chosenFilter}
        today={today}
        onChange={(patch) => navigate({ ...chosenFilter, ...patch, page: 1 })}
        {...options}
      />
      <DocumentsTable
        section={section}
        rows={rows}
        total={total}
        page={filter.page}
        fetching={pending}
        listHref={listHref}
        onPageChange={(page) => navigate({ ...chosenFilter, page })}
        onShowAllTime={filter.period ? () => navigate({ ...chosenFilter, period: null, page: 1 }) : undefined}
      />
    </>
  );
}
