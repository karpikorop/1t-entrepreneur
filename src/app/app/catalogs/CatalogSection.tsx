"use client";

import { ActionIcon, Checkbox, Group, Stack, Text, Tooltip } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CatalogFormModal } from "@/components/CatalogTable/CatalogFormModal";
import { type CatalogColumn, type CatalogField, CatalogTable } from "@/components/CatalogTable/CatalogTable";
import { SearchInput } from "@/components/SearchInput";
import type { TableState } from "@/lib/table-params";
import { useListNavigation } from "@/lib/use-list-navigation";
import type { CatalogKey, CatalogRecord } from "@/server/catalogs";
import { archiveCatalogAction, type CatalogActionResult, deleteCatalogAction, saveCatalogAction } from "./actions";
import { catalogSchemas, type CatalogValues } from "./schemas";

interface CatalogSectionProps {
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

/** A catalog page: search, the create button, the table, and the form to create or change a record. */
export function CatalogSection({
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
  const [form, setForm] = useState<{ record?: CatalogRecord } | null>(null);
  const { pending, setParams } = useListNavigation();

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
      notifications.show(
        result.ok
          ? { color: "green", message: done }
          : { color: "red", message: result.error ? t(`errors.${result.error}`) : t("saveFailed") },
      );
      return result.ok;
    } catch {
      notifications.show({ color: "red", message: t("saveFailed") });
      return false;
    }
  };

  const confirmDelete = (row: CatalogRecord) =>
    modals.openConfirmModal({
      title: t("deleteTitle"),
      children: (
        <Text size="sm">{t(hasArchive ? "archiveText" : "deleteText", { name: row.values[fields[0].accessor] })}</Text>
      ),
      labels: { confirm: t("actions.delete"), cancel: t("cancel") },
      confirmProps: { color: "red" },
      onConfirm: () =>
        run(
          hasArchive ? archiveCatalogAction(catalog, row.id, true) : deleteCatalogAction(catalog, row.id),
          t("deleted"),
        ),
    });

  return (
    <Stack>
      <Group align="flex-end">
        <SearchInput
          label={t("search")}
          placeholder={searchPlaceholder}
          query={query}
          onSearch={(next) => setParams({ q: next })}
        />
        {hasArchive && (
          <Checkbox
            label={t("showArchived")}
            checked={showArchived}
            onChange={(event) => setParams({ archived: event.currentTarget.checked ? "1" : null })}
            mb={8}
          />
        )}
        <Tooltip label={t("create")}>
          <ActionIcon size="lg" ml="auto" aria-label={t("create")} onClick={() => setForm({})}>
            <Plus size={18} />
          </ActionIcon>
        </Tooltip>
      </Group>

      <CatalogTable
        storeColumnsKey={`catalog-${catalog}`}
        rows={rows}
        total={total}
        page={page}
        pageSize={pageSize}
        state={state}
        columns={columns}
        fetching={pending}
        isArchived={(row) => row.archived}
        onEdit={(record) => setForm({ record })}
        onDelete={confirmDelete}
        onRestore={(row) => run(archiveCatalogAction(catalog, row.id, false), t("restored"))}
      />

      {form && (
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
    </Stack>
  );
}
