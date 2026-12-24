"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Amount } from "@/components/Amount";
import { DataGrid } from "@/components/grid/DataGrid";
import type { GridColumn } from "@/components/grid/types";
import { TextLink } from "@/components/TextLink";
import { useTimeZone } from "@/components/TimeZoneProvider";
import { Segmented } from "@/components/Segmented";
import { TruncatedText } from "@/components/TruncatedText";
import { formatDate } from "@/lib/dates";
import { documentHref } from "@/lib/document-sections";
import type { DocumentMovementRows, DocumentRef } from "@/server/document-view";

interface DocumentMovementsProps {
  movements: DocumentMovementRows;
  back: string | null;
}

type Register = keyof DocumentMovementRows;
type MovementRow<Key extends Register> = DocumentMovementRows[Key][number];

const registers: Register[] = ["stock", "batches", "debts", "cash"];

const getRowId = (row: { id: string }): string => row.id;

const renderName = (name: string) => <TruncatedText text={name} />;

/** What the document wrote to each ledger. Only one ledger is shown at a time; ledgers without movements are not offered. */
export function DocumentMovements({ movements, back }: DocumentMovementsProps) {
  const t = useTranslations("document.movements");
  const td = useTranslations("documents");
  const timeZone = useTimeZone();
  const [picked, setPicked] = useState<Register | null>(null);

  const available = registers.filter((register) => movements[register].length > 0);
  const active = picked && available.includes(picked) ? picked : available[0];

  if (!active) {
    return <p className="py-4 text-sm text-muted-foreground md:px-5">{t("empty")}</p>;
  }

  const renderDocumentLink = (document: DocumentRef, withDate = false) => {
    const name = `${td(`shortTypes.${document.type}`)} № ${document.number}`;
    const date = withDate && document.date && formatDate(document.date, timeZone);

    return (
      <TextLink href={documentHref(document.id, back)} className="min-w-0">
        <TruncatedText text={date ? `${name} · ${date}` : name} />
      </TextLink>
    );
  };
  const renderQuantity = (row: { quantity: string }) => <Amount value={row.quantity} kind="quantity" signed />;
  const renderAmount = (row: { amount: string }) => <Amount value={row.amount} signed />;

  const stockColumns: GridColumn<MovementRow<"stock">>[] = [
    {
      key: "warehouseName",
      title: t("warehouse"),
      width: 220,
      card: "subtitle",
      render: (row) => renderName(row.warehouseName),
    },
    {
      key: "productName",
      title: t("product"),
      minWidth: 220,
      grow: true,
      card: "title",
      render: (row) => renderName(row.productName),
    },
    { key: "quantity", title: t("quantity"), width: 140, align: "right", card: "aside", render: renderQuantity },
  ];

  const batchColumns: GridColumn<MovementRow<"batches">>[] = [
    {
      key: "productName",
      title: t("product"),
      minWidth: 200,
      grow: true,
      card: "title",
      render: (row) => renderName(row.productName),
    },
    {
      key: "batch",
      title: t("batch"),
      width: 240,
      card: "subtitle",
      render: (row) => renderDocumentLink(row.batch, true),
    },
    { key: "quantity", title: t("quantity"), width: 120, align: "right", card: "aside", render: renderQuantity },
    {
      key: "cost",
      title: t("cost"),
      width: 130,
      align: "right",
      render: (row) => <Amount value={row.cost} signed />,
    },
    {
      key: "revenue",
      title: t("revenue"),
      width: 130,
      align: "right",
      render: (row) => <Amount value={row.revenue} />,
    },
  ];

  const debtColumns: GridColumn<MovementRow<"debts">>[] = [
    {
      key: "counterpartyName",
      title: t("counterparty"),
      minWidth: 200,
      grow: true,
      card: "title",
      render: (row) => renderName(row.counterpartyName),
    },
    {
      key: "debtDocument",
      title: t("debtDocument"),
      width: 260,
      card: "subtitle",
      render: (row) => row.debtDocument && renderDocumentLink(row.debtDocument),
    },
    { key: "amount", title: t("amount"), width: 150, align: "right", card: "aside", render: renderAmount },
  ];

  const cashColumns: GridColumn<MovementRow<"cash">>[] = [
    {
      key: "cashAccountName",
      title: t("cashAccount"),
      minWidth: 200,
      grow: true,
      card: "title",
      render: (row) => renderName(row.cashAccountName),
    },
    { key: "amount", title: t("amount"), width: 150, align: "right", card: "aside", render: renderAmount },
  ];

  return (
    <div className="flex flex-col gap-3 pt-3">
      <div className="md:px-5">
        <Segmented
          size="sm"
          value={active}
          onChange={setPicked}
          options={available.map((register) => ({
            value: register,
            label: (
              <>
                {t(register)}
                <span className="text-xs text-muted-foreground tabular-nums">{movements[register].length}</span>
              </>
            ),
          }))}
        />
      </div>

      <div className="md:border-t">
        {active === "stock" && <DataGrid rows={movements.stock} getRowId={getRowId} columns={stockColumns} />}
        {active === "batches" && <DataGrid rows={movements.batches} getRowId={getRowId} columns={batchColumns} />}
        {active === "debts" && <DataGrid rows={movements.debts} getRowId={getRowId} columns={debtColumns} />}
        {active === "cash" && <DataGrid rows={movements.cash} getRowId={getRowId} columns={cashColumns} />}
      </div>
    </div>
  );
}
