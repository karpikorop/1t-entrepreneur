"use client";

import { useTranslations } from "next-intl";
import type { CatalogField } from "@/components/CatalogTable/CatalogTable";
import type { TableState } from "@/lib/table-params";
import type { CatalogRecord } from "@/server/catalogs";
import { CatalogSection } from "../CatalogSection";

interface CounterpartiesTableProps {
  rows: CatalogRecord[];
  total: number;
  priceCategories: { id: string; name: string; hidden: boolean }[];
  query: string | null;
  showArchived: boolean;
  page: number;
  pageSize: number;
  state: TableState;
}

export function CounterpartiesTable({ priceCategories, ...list }: CounterpartiesTableProps) {
  const t = useTranslations("catalogs.counterparties");
  const tp = useTranslations("placeholder");

  const categoryOptions = priceCategories.map((category) => ({
    value: category.id,
    label: category.name,
    hidden: category.hidden,
  }));

  const fields: CatalogField[] = [
    {
      accessor: "name",
      title: t("name"),
      kind: "text",
      required: true,
      tooltipFrom: "fullName",
      placeholder: tp("counterpartyName"),
    },
    {
      accessor: "fullName",
      title: t("fullName"),
      kind: "text",
      inTable: false,
      placeholder: tp("productFullName"),
    },
    {
      accessor: "kind",
      title: t("kind"),
      kind: "select",
      required: true,
      width: 120,
      centered: true,
      options: [
        { value: "organization", label: t("organization") },
        { value: "person", label: t("person") },
      ],
    },
    {
      accessor: "role",
      title: t("role"),
      kind: "select",
      width: 230,
      centered: true,
      inForm: false,
      options: [
        { value: "customer", label: t("customer"), color: "blue" },
        { value: "supplier", label: t("supplier"), color: "green" },
        { value: "both", label: t("both"), color: "violet" },
      ],
    },
    { accessor: "isCustomer", title: t("customer"), kind: "boolean", inTable: false },
    { accessor: "isSupplier", title: t("supplier"), kind: "boolean", inTable: false },
    { accessor: "phone", title: t("phone"), kind: "text", width: 170, centered: true, placeholder: tp("phone") },
    { accessor: "address", title: t("address"), kind: "text", width: 260, centered: true, placeholder: tp("address") },
    { accessor: "edrpou", title: t("edrpou"), kind: "text", inTable: false },
    { accessor: "ipn", title: t("ipn"), kind: "text", inTable: false },
    { accessor: "bankDetails", title: t("bankDetails"), kind: "text", inTable: false, placeholder: tp("bankDetails") },
    {
      accessor: "customerPriceCategoryId",
      title: t("customerPriceCategory"),
      kind: "select",
      width: 160,
      centered: true,
      options: categoryOptions,
    },
    {
      accessor: "supplierPriceCategoryId",
      title: t("supplierPriceCategory"),
      kind: "select",
      width: 160,
      centered: true,
      options: categoryOptions,
    },
    {
      accessor: "creditDays",
      title: t("creditDays"),
      kind: "number",
      width: 150,
      centered: true,
      placeholder: tp("creditDays"),
    },
    { accessor: "comment", title: t("comment"), kind: "text", width: 260, centered: true, placeholder: tp("comment") },
  ];

  return (
    <CatalogSection
      catalog="counterparties"
      fields={fields}
      defaults={{ kind: "organization", isCustomer: "true", isSupplier: "true" }}
      hasArchive
      searchPlaceholder={t("searchPlaceholder")}
      {...list}
    />
  );
}
