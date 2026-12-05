"use client";

import { Anchor, Stack, Text, Title } from "@mantine/core";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Amount } from "@/components/Amount";
import { DataTable } from "@/components/DataTable";
import { useTimeZone } from "@/components/TimeZoneProvider";
import { formatDate } from "@/lib/dates";
import { documentHref } from "@/lib/document-sections";
import type { DocumentMovementRows, DocumentRef } from "@/server/document-view";

interface DocumentMovementsProps {
  movements: DocumentMovementRows;
  back: string | null;
}

function Register({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack gap="xs">
      <Title order={4}>{title}</Title>
      {children}
    </Stack>
  );
}

/** What the document wrote to each ledger. Ledgers without movements are not shown. */
export function DocumentMovements({ movements, back }: DocumentMovementsProps) {
  const t = useTranslations("document.movements");
  const td = useTranslations("documents");
  const timeZone = useTimeZone();
  const { stock, batches, debts, cash } = movements;

  const documentLink = (document: DocumentRef, withDate = false) => (
    <Anchor component={Link} href={documentHref(document.id, back)} inherit>
      {td(`shortTypes.${document.type}`)} № {document.number}
      {withDate && document.date && ` · ${formatDate(document.date, timeZone)}`}
    </Anchor>
  );
  const signed = (value: string) => <Amount value={value} signed />;

  if (stock.length + batches.length + debts.length + cash.length === 0) {
    return <Text c="dimmed">{t("empty")}</Text>;
  }

  return (
    <Stack gap="lg">
      {stock.length > 0 && (
        <Register title={t("stock")}>
          <DataTable
            withColumnBorders
            storeColumnsKey="movements-stock"
            records={stock}
            columns={[
              { accessor: "warehouseName", title: t("warehouse") },
              { accessor: "productName", title: t("product") },
              {
                accessor: "quantity",
                title: t("quantity"),
                textAlign: "right",
                render: (row) => <Amount value={row.quantity} kind="quantity" signed />,
              },
            ]}
          />
        </Register>
      )}
      {batches.length > 0 && (
        <Register title={t("batches")}>
          <DataTable
            withColumnBorders
            storeColumnsKey="movements-batches"
            records={batches}
            columns={[
              { accessor: "productName", title: t("product") },
              { accessor: "batch.id", title: t("batch"), render: (row) => documentLink(row.batch, true) },
              {
                accessor: "quantity",
                title: t("quantity"),
                textAlign: "right",
                render: (row) => <Amount value={row.quantity} kind="quantity" signed />,
              },
              { accessor: "cost", title: t("cost"), textAlign: "right", render: (row) => signed(row.cost) },
              {
                accessor: "revenue",
                title: t("revenue"),
                textAlign: "right",
                render: (row) => <Amount value={row.revenue} />,
              },
            ]}
          />
        </Register>
      )}
      {debts.length > 0 && (
        <Register title={t("debts")}>
          <DataTable
            withColumnBorders
            storeColumnsKey="movements-debts"
            records={debts}
            columns={[
              { accessor: "counterpartyName", title: t("counterparty") },
              {
                accessor: "debtDocument.id",
                title: t("debtDocument"),
                render: (row) => row.debtDocument && documentLink(row.debtDocument),
              },
              { accessor: "amount", title: t("amount"), textAlign: "right", render: (row) => signed(row.amount) },
            ]}
          />
        </Register>
      )}
      {cash.length > 0 && (
        <Register title={t("cash")}>
          <DataTable
            withColumnBorders
            storeColumnsKey="movements-cash"
            records={cash}
            columns={[
              { accessor: "cashAccountName", title: t("cashAccount") },
              { accessor: "amount", title: t("amount"), textAlign: "right", render: (row) => signed(row.amount) },
            ]}
          />
        </Register>
      )}
    </Stack>
  );
}
