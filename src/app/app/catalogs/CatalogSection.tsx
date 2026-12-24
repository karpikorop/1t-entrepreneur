"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { CatalogFormModal } from "@/components/CatalogTable/CatalogFormModal";
import { type CatalogColumn, type CatalogField, CatalogTable } from "@/components/CatalogTable/CatalogTable";
import { useConfirm } from "@/components/ConfirmProvider";
import { PageHeader } from "@/components/PageHeader";
import { SearchInput } from "@/components/SearchInput";
import { Button } from "@/components/ui/button";
import { LabeledCheckbox } from "@/components/LabeledCheckbox";
import type { TableState } from "@/lib/table-params";
import { useListNavigation } from "@/lib/use-list-navigation";
import type { CatalogKey, CatalogRecord } from "@/server/catalogs";
import { archiveCatalogAction, type CatalogActionResult, deleteCatalogAction, saveCatalogAction } from "./actions";
import { catalogSchemas, type CatalogValues } from "./schemas";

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
  rows: CatalogRecord[];
  total: number;
  page: number;
  pageSize: number;
  state: TableState;
  query: string | null;
  showArchived: boolean;
}

/** A catalog page: the title, the create button, search, the table, and the form to create or change a record. */
export function CatalogSection({
  title,
  tabs,
  catalog,
  fields,
  defaults,
  hasArchive,
  searchPlaceholder,
  rows,
  total,
  page,
  pageSize,
  state,
  query,
  showArchived,
}: CatalogSectionProps) {
  const t = useTranslations("catalogs");
  const [form, setForm] = useState<{ catalog: CatalogKey; record?: CatalogRecord } | null>(null);
  const { pending, setParams } = useListNavigation();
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

  /** Shows the outcome of an action. Returns `true` when the action is done. */
  const run = async (action: Promise<CatalogActionResult>, done: string): Promise<boolean> => {
    try {
      const result = await action;
      if (result.ok) {
        toast.success(done);
      } else {
        toast.error(result.error ? t(`errors.${result.error}`) : t("saveFailed"));
      }
      return result.ok;
    } catch {
      toast.error(t("saveFailed"));
      return false;
    }
  };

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
        page={page}
        pageSize={pageSize}
        state={state}
        columns={columns}
        search={
          <SearchInput
            label={t("search")}
            placeholder={searchPlaceholder}
            query={query}
            onSearch={(next) => setParams({ q: next })}
          />
        }
        options={
          hasArchive && (
            <LabeledCheckbox
              label={t("showArchived")}
              checked={showArchived}
              onChange={(checked) => setParams({ archived: checked ? "1" : null })}
            />
          )
        }
        fetching={pending}
        isArchived={(row) => row.archived}
        onEdit={(record) => setForm({ catalog, record })}
        onDelete={confirmDelete}
        onRestore={(row) => run(archiveCatalogAction(catalog, row.id, false), t("restored"))}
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
