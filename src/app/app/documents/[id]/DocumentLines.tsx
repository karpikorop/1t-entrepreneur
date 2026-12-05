"use client";

import { useTranslations } from "next-intl";
import { Amount } from "@/components/Amount";
import { DataTable } from "@/components/DataTable";
import { sum } from "@/lib/money";
import type { DocumentViewLine } from "@/server/document-view";

export function DocumentLines({ lines }: { lines: DocumentViewLine[] }) {
  const t = useTranslations("document.lines");
  const hasCost = lines.some((line) => line.cost !== null);
  const hasOneUnit = new Set(lines.map((line) => line.unitName)).size === 1;
  const total = (values: string[]) => sum(values).toString();

  return (
    <DataTable
      withColumnBorders
      storeColumnsKey="document-lines"
      records={lines}
      idAccessor="id"
      columns={[
        { accessor: "lineNo", title: t("no"), width: 50, footer: t("total") },
        { accessor: "productName", title: t("product") },
        { accessor: "unitName", title: t("unit") },
        {
          accessor: "quantity",
          title: t("quantity"),
          textAlign: "right",
          render: (line) => <Amount value={line.quantity} kind="quantity" />,
          footer: hasOneUnit && <Amount value={total(lines.map((line) => line.quantity))} kind="quantity" />,
        },
        {
          accessor: "price",
          title: t("price"),
          textAlign: "right",
          render: (line) => <Amount value={line.price} kind="price" />,
        },
        {
          accessor: "amount",
          title: t("amount"),
          textAlign: "right",
          render: (line) => <Amount value={line.amount} />,
          footer: <Amount value={total(lines.map((line) => line.amount))} fw={600} />,
        },
        {
          accessor: "cost",
          title: t("cost"),
          textAlign: "right",
          hidden: !hasCost,
          render: (line) => line.cost && <Amount value={line.cost} />,
          footer: <Amount value={total(lines.flatMap((line) => line.cost ?? []))} />,
        },
      ]}
    />
  );
}
