"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { CatalogFormModal } from "@/components/CatalogTable/CatalogFormModal";
import { CatalogTable } from "@/components/CatalogTable/CatalogTable";
import type { CatalogColumn, CatalogField } from "@/components/CatalogTable/types";
import { useCatalogList } from "@/components/CatalogTable/use-catalog-list";
import { useConfirm } from "@/components/ConfirmProvider";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import type { CatalogKey, CatalogRecord } from "@/server/catalogs";
import { archiveCatalogAction, deleteCatalogAction, saveCatalogAction } from "./actions";
import { catalogSchemas, type CatalogValues } from "./schemas";
import { useCatalogAction } from "./use-catalog-action";

interface CatalogSectionProps {
  title: string;
  /** What stands between the title and the table, for example tabs. */
  tabs?: ReactNode;
  catalog: CatalogKey;
  /** The table columns and the form inputs. The first field is the name of the record. */
  fields: CatalogField[];
  /** The values that a new record starts with. */
  defaults?: CatalogValues;
  /** `true`: delete moves a record to the archive. `false`: delete removes it. */
  hasArchive: boolean;
  searchPlaceholder: string;
}

const defaultSort = { accessor: "name", direction: "asc" } as const;

/** A catalog page: the title, the create button, search, the table, and the form to create or change a record. */
export function CatalogSection({
  title,
  tabs,
  catalog,
  fields,
  defaults,
  hasArchive,
  searchPlaceholder,
}: CatalogSectionProps) {
  const t = useTranslations("catalogs");
  const [form, setForm] = useState<{ catalog: CatalogKey; record?: CatalogRecord } | null>(null);
  const list = useCatalogList<CatalogRecord>(catalog);
  const run = useCatalogAction(list.reload);
  const confirm = useConfirm();

  const columns: CatalogColumn<CatalogRecord>[] = fields
    .filter((field) => field.inTable !== false)
    .map(({ tooltipFrom, ...field }) => ({
      ...field,
      value: (row) => row.values[field.accessor] || null,
      tooltip: tooltipFrom ? (row) => row.values[tooltipFrom] || null : undefined,
    }));
  const formFields = fields.filter((field) => field.inForm !== false);

  const newValues = Object.fromEntries(
    formFields.map((field) => [
      field.accessor,
      defaults?.[field.accessor] ?? (field.kind === "boolean" ? "false" : ""),
    ]),
  );

  const confirmDelete = (row: CatalogRecord) =>
    confirm({
      title: t("deleteTitle"),
      text: t(hasArchive ? "archiveText" : "deleteText", { name: row.values[fields[0].accessor] }),
      confirmLabel: t("actions.delete"),
      cancelLabel: t("cancel"),
      destructive: true,
      onConfirm: () =>
        void run(
          hasArchive ? archiveCatalogAction(catalog, row.id, true) : deleteCatalogAction(catalog, row.id),
          t("deleted"),
        ),
    });

  return (
    <div className="page-fill">
      <PageHeader title={title} note={list.total}>
        <Button onClick={() => setForm({ catalog })}>
          <Plus />
          {t("create")}
        </Button>
      </PageHeader>

      {tabs}

      <CatalogTable
        key={catalog}
        storeColumnsKey={`catalog-${catalog}`}
        list={list}
        defaultSort={defaultSort}
        columns={columns}
        searchPlaceholder={searchPlaceholder}
        hasArchive={hasArchive}
        isArchived={(row) => row.archived}
        onEdit={(record) => setForm({ catalog, record })}
        onDelete={confirmDelete}
        onRestore={(row) => void run(archiveCatalogAction(catalog, row.id, false), t("restored"))}
      />

      {form?.catalog === catalog && (
        <CatalogFormModal
          title={t(form.record ? "editTitle" : "newTitle")}
          fields={formFields}
          initialValues={form.record?.values ?? newValues}
          schema={catalogSchemas[catalog]}
          isEdit={Boolean(form.record)}
          onSubmit={(values) =>
            run(saveCatalogAction(catalog, values, form.record?.id), t(form.record ? "saved" : "created"))
          }
          onClose={() => setForm(null)}
        />
      )}
    </div>
  );
}
