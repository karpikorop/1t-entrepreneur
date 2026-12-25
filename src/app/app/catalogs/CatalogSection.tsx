"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { CatalogFormModal } from "@/components/CatalogTable/CatalogFormModal";
import { CatalogTable } from "@/components/CatalogTable/CatalogTable";
import type { CatalogColumn, CatalogField } from "@/components/CatalogTable/types";
import { useConfirm } from "@/components/ConfirmProvider";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import type { CatalogFilter } from "@/lib/table-params";
import type { CatalogKey, CatalogRecord } from "@/server/catalogs";
import { archiveCatalogAction, deleteCatalogAction, saveCatalogAction } from "./actions";
import { catalogSchemas, type CatalogValues } from "./schemas";
import { useCatalogAction } from "./use-catalog-action";

interface CatalogSectionProps {
  title: string;
  /** What stands between the title and the table, for example tabs. */
  tabs?: ReactNode;
  catalog: CatalogKey;
  /** The URL of the page without the choices of the user. */
  path: string;
  /** The table columns and the form inputs. The first field is the name of the record. */
  fields: CatalogField[];
  /** The values that a new record starts with. */
  defaults?: CatalogValues;
  /** `true`: delete moves a record to the archive. `false`: delete removes it. */
  hasArchive: boolean;
  searchPlaceholder: string;
  rows: CatalogRecord[];
  total: number;
  filter: CatalogFilter;
}

const defaultSort = { accessor: "name", desc: false };

/** A catalog page: the title, the create button, search, the table, and the form to create or change a record. */
export function CatalogSection({
  title,
  tabs,
  catalog,
  path,
  fields,
  defaults,
  hasArchive,
  searchPlaceholder,
  rows,
  total,
  filter,
}: CatalogSectionProps) {
  const t = useTranslations("catalogs");
  const [form, setForm] = useState<{ catalog: CatalogKey; record?: CatalogRecord } | null>(null);
  const run = useCatalogAction();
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
      <PageHeader title={title} note={total}>
        <Button onClick={() => setForm({ catalog })}>
          <Plus />
          {t("create")}
        </Button>
      </PageHeader>

      {tabs}

      <CatalogTable
        key={catalog}
        storeColumnsKey={`catalog-${catalog}`}
        rows={rows}
        total={total}
        path={path}
        filter={filter}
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
