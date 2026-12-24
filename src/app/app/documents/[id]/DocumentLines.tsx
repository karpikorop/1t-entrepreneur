"use client";

import { useTranslations } from "next-intl";
import { Amount } from "@/components/Amount";
import { DataGrid } from "@/components/grid/DataGrid";
import type { GridColumn } from "@/components/grid/types";
import { Panel } from "@/components/Panel";
import { TruncatedText } from "@/components/TruncatedText";
import { formatPrice, formatQuantity, sum } from "@/lib/money";
import type { DocumentViewLine } from "@/server/document-view";

/** The totals stand in the last row of the table. The number in them is `null` when the lines cannot be added up. */
interface TotalsRow {
  id: "total";
  quantity: string | null;
  amount: string;
  cost: string | null;
}

type LineRow = DocumentViewLine | TotalsRow;

const isTotals = (row: LineRow): row is TotalsRow => !("lineNo" in row);

const sumValues = (values: string[]): string => sum(values).toString();

const getRowId = (row: LineRow): string => row.id;

export function DocumentLines({ lines }: { lines: DocumentViewLine[] }) {
  const t = useTranslations("document.lines");
  const hasCost = lines.some((line) => line.cost !== null);
  const hasOneUnit = new Set(lines.map((line) => line.unitName)).size === 1;

  const totals: TotalsRow = {
    id: "total",
    quantity: hasOneUnit ? sumValues(lines.map((line) => line.quantity)) : null,
    amount: sumValues(lines.map((line) => line.amount)),
    cost: hasCost ? sumValues(lines.flatMap((line) => line.cost ?? [])) : null,
  };

  const columns: GridColumn<LineRow>[] = [
    {
      key: "lineNo",
      title: t("no"),
      width: 60,
      card: "hidden",
      render: (row) => !isTotals(row) && <span className="text-muted-foreground tabular-nums">{row.lineNo}</span>,
    },
    {
      key: "productName",
      title: t("product"),
      minWidth: 220,
      grow: true,
      card: "title",
      render: (row) => <TruncatedText text={isTotals(row) ? t("total") : row.productName} />,
    },
    {
      key: "unitName",
      title: t("unit"),
      width: 70,
      card: "hidden",
      render: (row) => !isTotals(row) && row.unitName,
    },
    {
      key: "quantity",
      title: t("quantity"),
      width: 120,
      align: "right",
      card: "subtitle",
      render: (row) => row.quantity && <Amount value={row.quantity} kind="quantity" />,
      renderCard: (row) => {
        if (isTotals(row)) {
          return row.quantity && `${t("quantity")}: ${formatQuantity(row.quantity)}`;
        }
        return `${formatQuantity(row.quantity)} ${row.unitName} × ${formatPrice(row.price)}`;
      },
    },
    {
      key: "price",
      title: t("price"),
      width: 120,
      align: "right",
      card: "hidden",
      render: (row) => !isTotals(row) && <Amount value={row.price} kind="price" />,
    },
    {
      key: "amount",
      title: t("amount"),
      width: 140,
      align: "right",
      card: "aside",
      render: (row) => <Amount value={row.amount} className="font-medium" />,
    },
  ];

  if (hasCost) {
    columns.push({
      key: "cost",
      title: t("cost"),
      width: 140,
      align: "right",
      card: "subtitle",
      render: (row) => row.cost && <Amount value={row.cost} className="text-muted-foreground" />,
      renderCard: (row) =>
        row.cost && (
          <>
            {t("cost")}: <Amount value={row.cost} />
          </>
        ),
    });
  }

  return (
    <Panel title={t("title")} note={t("count", { count: lines.length })}>
      <DataGrid<LineRow>
        rows={lines}
        getRowId={getRowId}
        columns={columns}
        pinnedBottom={[totals]}
        rowTone={(row) => (isTotals(row) ? "strong" : undefined)}
      />
    </Panel>
  );
}
