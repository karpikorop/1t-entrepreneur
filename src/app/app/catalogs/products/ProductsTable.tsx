"use client";

import { Button, Checkbox, Group, Stack, Text } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { type CatalogColumn, CatalogTable } from "@/components/CatalogTable/CatalogTable";
import { SearchInput } from "@/components/SearchInput";
import { useTimeZone } from "@/components/TimeZoneProvider";
import { formatDateTime } from "@/lib/dates";
import { priceAccessor, priceCategoryOf } from "@/lib/product-list";
import type { TableState } from "@/lib/table-params";
import { useListNavigation } from "@/lib/use-list-navigation";
import type { ProductRow } from "@/server/catalogs";
import { changeProductAction } from "./actions";
import { ProductFormModal, type ProductFormState } from "./ProductFormModal";
import type { ProductChange } from "./schemas";

interface ProductsTableProps {
  rows: ProductRow[];
  total: number;
  categories: { id: string; name: string }[];
  units: { id: string; name: string; isDefault: boolean }[];
  query: string | null;
  showArchived: boolean;
  page: number;
  pageSize: number;
  state: TableState;
}

/** The change of a product that a new cell value means. */
function cellChange(accessor: string, value: string): ProductChange {
  const priceCategoryId = priceCategoryOf(accessor);
  if (priceCategoryId) return { field: "price", priceCategoryId, value };

  if (accessor === "name" || accessor === "comment" || accessor === "unitId") {
    return { field: accessor, value };
  }
  throw new Error(`Column "${accessor}" is not editable`);
}

export function ProductsTable({
  rows,
  total,
  categories,
  units,
  query,
  showArchived,
  page,
  pageSize,
  state,
}: ProductsTableProps) {
  const t = useTranslations("catalogs");
  const [form, setForm] = useState<ProductFormState | null>(null);
  const { pending, setParams } = useListNavigation();
  const timeZone = useTimeZone();

  const columns: CatalogColumn<ProductRow>[] = [
    { accessor: "name", title: t("products.name"), kind: "text", required: true, value: (row) => row.name },
    {
      accessor: "unitId",
      title: t("products.unit"),
      kind: "select",
      options: units.map((unit) => ({ value: unit.id, label: unit.name })),
      width: 100,
      centered: true,
      required: true,
      value: (row) => row.unitId,
    },
    ...categories.map(
      (category): CatalogColumn<ProductRow> => ({
        accessor: priceAccessor(category.id),
        title: category.name,
        kind: "number",
        format: "price",
        width: 140,
        required: true,
        value: (row) => row.prices[category.id] ?? null,
      }),
    ),
    { accessor: "comment", title: t("products.comment"), kind: "text", width: 260, value: (row) => row.comment },
    {
      accessor: "createdAt",
      title: t("products.createdAt"),
      kind: "date",
      width: 160,
      value: (row) => formatDateTime(row.createdAt, timeZone),
    },
    {
      accessor: "updatedAt",
      title: t("products.updatedAt"),
      kind: "date",
      width: 160,
      value: (row) => formatDateTime(row.updatedAt, timeZone),
    },
  ];

  const setArchived = async (row: ProductRow, archived: boolean) => {
    try {
      const result = await changeProductAction(row.id, { field: "archived", value: archived });
      notifications.show(
        result.ok
          ? { color: "green", message: t(archived ? "products.deleted" : "products.restored") }
          : { color: "red", message: t("saveFailed") },
      );
    } catch {
      notifications.show({ color: "red", message: t("saveFailed") });
    }
  };

  const confirmDelete = (row: ProductRow) =>
    modals.openConfirmModal({
      title: t("products.deleteTitle"),
      children: <Text size="sm">{t("products.deleteText", { name: row.name })}</Text>,
      labels: { confirm: t("actions.delete"), cancel: t("cancel") },
      confirmProps: { color: "red" },
      onConfirm: () => setArchived(row, true),
    });

  return (
    <Stack>
      <Group align="flex-end">
        <SearchInput
          label={t("search")}
          placeholder={t("products.searchPlaceholder")}
          query={query}
          onSearch={(next) => setParams({ q: next })}
        />
        <Checkbox
          label={t("showArchived")}
          checked={showArchived}
          onChange={(event) => setParams({ archived: event.currentTarget.checked ? "1" : null })}
          mb={8}
        />
        <Button ml="auto" onClick={() => setForm({ mode: "create" })}>
          {t("products.create")}
        </Button>
      </Group>

      <CatalogTable
        storeColumnsKey="catalog-products"
        rows={rows}
        total={total}
        page={page}
        pageSize={pageSize}
        state={state}
        columns={columns}
        fetching={pending}
        onCellSave={async (row, accessor, value) =>
          (await changeProductAction(row.id, cellChange(accessor, value))).ok
        }
        isArchived={(row) => row.archived}
        onCopy={(product) => setForm({ mode: "copy", product })}
        onEdit={(product) => setForm({ mode: "edit", product })}
        onDelete={confirmDelete}
        onRestore={(row) => setArchived(row, false)}
      />

      {form && <ProductFormModal {...form} units={units} categories={categories} onClose={() => setForm(null)} />}
    </Stack>
  );
}
