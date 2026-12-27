"use client";

import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/PageHeader";
import { useServerRows } from "@/components/grid/use-server-rows";
import { formConfig, isFormDocumentType } from "@/lib/document-form";
import { documentSections, type SectionKey } from "@/lib/document-sections";
import { useListNavigation } from "@/lib/use-list-navigation";
import type { DocumentFilter, DocumentListRow, FilterOption } from "@/server/document-list";
import { CreateDocumentButton } from "./CreateDocumentButton";
import { DocumentFilters } from "./DocumentFilters";
import { DocumentsTable } from "./DocumentsTable";
import { documentListHref, documentRowsHref } from "./filters";

interface DocumentListViewProps {
  sectionKey: SectionKey;
  filter: DocumentFilter;
  today: string;
  counterparties: FilterOption[];
  warehouses: FilterOption[];
}

export function DocumentListView({ sectionKey, filter, today, ...options }: DocumentListViewProps) {
  const t = useTranslations("documents");
  const tl = useTranslations("documentList");
  const section = documentSections[sectionKey];
  const buildHref = (next: DocumentFilter) => documentListHref(section, next);

  /** The rows load for the last choice of the user at once, while the URL still changes. */
  const { chosen, change } = useListNavigation(filter, buildHref);
  const list = useServerRows<DocumentListRow>(documentRowsHref(section, chosen));

  return (
    <div className="page-fill">
      <PageHeader
        title={t(`sections.${section.key}`)}
        note={list.total === null ? undefined : tl("count", { count: list.total })}
      >
        <CreateDocumentButton
          types={section.types.filter(isFormDocumentType).filter((type) => !formConfig(type).basedOnly)}
          back={buildHref(chosen)}
        />
      </PageHeader>
      <DocumentFilters section={section} filter={chosen} today={today} onChange={change} {...options} />
      <DocumentsTable
        section={section}
        list={list}
        listHref={buildHref(chosen)}
        onShowAllTime={chosen.period ? () => change({ period: null }) : undefined}
      />
    </div>
  );
}
