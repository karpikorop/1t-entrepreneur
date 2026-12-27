"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CatalogTable } from "@/components/CatalogTable/CatalogTable";
import type { CatalogColumn } from "@/components/CatalogTable/types";
import { useCatalogList } from "@/components/CatalogTable/use-catalog-list";
import { useConfirm } from "@/components/ConfirmProvider";
import { PageHeader } from "@/components/PageHeader";
import { useTimeZone } from "@/components/TimeZoneProvider";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/dates";
import { buildOptions } from "@/lib/options";
import { priceAccessor, priceCategoryOf } from "@/lib/product-list";
import type { ProductRow } from "@/server/catalogs";
import { useCatalogAction } from "../use-catalog-action";
import { changeProductAction } from "./actions";
import { ProductFormModal, type ProductFormState } from "./ProductFormModal";
import type { ProductChange } from "./schemas";

interface ProductsTableProps {
  categories: { id: string; name: string }[];
  units: { id: string; name: string; isDefault: boolean }[];
}

const defaultSort = { accessor: "createdAt", direction: "desc" } as const;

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

export function ProductsTable({ categories, units }: ProductsTableProps) {
  const t = useTranslations("catalogs");
  const [form, setForm] = useState<ProductFormState | null>(null);
  const list = useCatalogList<ProductRow>("products");
  const run = useCatalogAction(list.reload);
  const timeZone = useTimeZone();
  const confirm = useConfirm();

  const columns: CatalogColumn<ProductRow>[] = [
    { accessor: "name", title: t("products.name"), kind: "text", required: true, value: (row) => row.name },
    {
      accessor: "unitId",
      title: t("products.unit"),
      kind: "select",
      options: buildOptions(units),
      width: 100,
      required: true,
      value: (row) => row.unitId,
    },
    ...categories.map((category): CatalogColumn<ProductRow> => ({
      accessor: priceAccessor(category.id),
      title: category.name,
      kind: "number",
      format: "price",
      width: 160,
      required: true,
      value: (row) => row.prices[category.id] ?? null,
    })),
    { accessor: "comment", title: t("products.comment"), kind: "text", width: 260, value: (row) => row.comment },
    {
      accessor: "createdAt",
      title: t("products.createdAt"),
      kind: "date",
      width: 160,
      value: (row) => formatDateTime(new Date(row.createdAt), timeZone),
    },
    {
      accessor: "updatedAt",
      title: t("products.updatedAt"),
      kind: "date",
      width: 160,
      value: (row) => formatDateTime(new Date(row.updatedAt), timeZone),
    },
  ];

  const setArchived = (row: ProductRow, archived: boolean) =>
    run(
      changeProductAction(row.id, { field: "archived", value: archived }),
      t(archived ? "products.deleted" : "products.restored"),
    );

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
      <PageHeader title={t("products.title")} note={list.total}>
        <Button onClick={() => setForm({ mode: "create" })}>
          <Plus />
          {t("products.create")}
        </Button>
      </PageHeader>

      <CatalogTable
        storeColumnsKey="catalog-products"
        list={list}
        defaultSort={defaultSort}
        columns={columns}
        searchPlaceholder={t("products.searchPlaceholder")}
        hasArchive
        onCellSave={async (row, accessor, value) => {
          const { ok } = await changeProductAction(row.id, cellChange(accessor, value));
          if (ok) {
            await list.reload();
          }
          return ok;
        }}
        isArchived={(row) => row.archived}
        onCopy={(product) => setForm({ mode: "copy", product })}
        onEdit={(product) => setForm({ mode: "edit", product })}
        onDelete={confirmDelete}
        onRestore={(row) => void setArchived(row, false)}
      />

      {form && (
        <ProductFormModal
          {...form}
          units={units}
          categories={categories}
          onSaved={() => void list.reload()}
          onClose={() => setForm(null)}
        />
      )}
    </div>
  );
}
