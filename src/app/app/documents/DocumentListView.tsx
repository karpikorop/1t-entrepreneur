"use client";

import { documentSections, type SectionKey } from "@/lib/document-sections";
import { useListNavigation } from "@/lib/use-list-navigation";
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

export function DocumentListView({ sectionKey, filter, today, rows, total, ...options }: DocumentListViewProps) {
  const section = documentSections[sectionKey];
  const buildHref = (next: DocumentFilter) => documentListHref(section, next);
  const { chosen, pending, change } = useListNavigation(filter, buildHref);
  const changeFilter = (patch: Partial<DocumentFilter>) => change({ ...patch, page: 1 });

  return (
    <>
      <DocumentFilters section={section} filter={chosen} today={today} onChange={changeFilter} {...options} />
      <DocumentsTable
        section={section}
        rows={rows}
        total={total}
        page={filter.page}
        fetching={pending}
        listHref={buildHref(filter)}
        onPageChange={(page) => change({ page })}
        onShowAllTime={filter.period ? () => changeFilter({ period: null }) : undefined}
      />
    </>
  );
}
