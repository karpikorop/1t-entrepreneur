"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { type CatalogColumn, CatalogTable } from "@/components/CatalogTable/CatalogTable";
import { useConfirm } from "@/components/ConfirmProvider";
import { PageHeader } from "@/components/PageHeader";
import { SearchInput } from "@/components/SearchInput";
import { useTimeZone } from "@/components/TimeZoneProvider";
import { Button } from "@/components/ui/button";
import { LabeledCheckbox } from "@/components/LabeledCheckbox";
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
  if (priceCategoryId) {
    return { field: "price", priceCategoryId, value };
  }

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
  const confirm = useConfirm();

  const columns: CatalogColumn<ProductRow>[] = [
    { accessor: "name", title: t("products.name"), kind: "text", required: true, value: (row) => row.name },
    {
      accessor: "unitId",
      title: t("products.unit"),
      kind: "select",
      options: units.map((unit) => ({ value: unit.id, label: unit.name })),
      width: 100,
      required: true,
      value: (row) => row.unitId,
    },
    ...categories.map((category): CatalogColumn<ProductRow> => ({
      accessor: priceAccessor(category.id),
      title: category.name,
      kind: "number",
      format: "price",
      width: 140,
      required: true,
      value: (row) => row.prices[category.id] ?? null,
    })),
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
      if (result.ok) {
        toast.success(t(archived ? "products.deleted" : "products.restored"));
      } else {
        toast.error(t("saveFailed"));
      }
    } catch {
      toast.error(t("saveFailed"));
    }
  };

  const confirmDelete = (row: ProductRow) =>
    confirm({
      title: t("products.deleteTitle"),
      text: t("products.deleteText", { name: row.name }),
      confirmLabel: t("actions.delete"),
      cancelLabel: t("cancel"),
      destructive: true,
      onConfirm: () => void setArchived(row, true),
    });

  return (
    <div className="page-fill">
      <PageHeader title={t("products.title")} note={total}>
        <Button onClick={() => setForm({ mode: "create" })}>
          <Plus />
          {t("products.create")}
        </Button>
      </PageHeader>

      <CatalogTable
        storeColumnsKey="catalog-products"
        rows={rows}
        total={total}
        page={page}
        pageSize={pageSize}
        state={state}
        columns={columns}
        search={
          <SearchInput
            label={t("search")}
            placeholder={t("products.searchPlaceholder")}
            query={query}
            onSearch={(next) => setParams({ q: next })}
          />
        }
        options={
          <LabeledCheckbox
            label={t("showArchived")}
            checked={showArchived}
            onChange={(checked) => setParams({ archived: checked ? "1" : null })}
          />
        }
        fetching={pending}
        onCellSave={async (row, accessor, value) => (await changeProductAction(row.id, cellChange(accessor, value))).ok}
        isArchived={(row) => row.archived}
        onCopy={(product) => setForm({ mode: "copy", product })}
        onEdit={(product) => setForm({ mode: "edit", product })}
        onDelete={confirmDelete}
        onRestore={(row) => setArchived(row, false)}
      />

      {form && <ProductFormModal {...form} units={units} categories={categories} onClose={() => setForm(null)} />}
    </div>
  );
}
