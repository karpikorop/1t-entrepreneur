"use client";

import { Anchor, Badge, Box, Group, SegmentedControl, Stack, Text } from "@mantine/core";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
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

type Register = keyof DocumentMovementRows;

const registers: Register[] = ["stock", "batches", "debts", "cash"];

/** What the document wrote to each ledger. Only one ledger is shown at a time; ledgers without movements are not offered. */
export function DocumentMovements({ movements, back }: DocumentMovementsProps) {
  const t = useTranslations("document.movements");
  const td = useTranslations("documents");
  const timeZone = useTimeZone();
  const [picked, setPicked] = useState<Register | null>(null);
  const { stock, batches, debts, cash } = movements;

  const available = registers.filter((register) => movements[register].length > 0);
  const active = picked && available.includes(picked) ? picked : available[0];

  if (!active) {
    return (
      <Text size="sm" c="dimmed" p="md">
        {t("empty")}
      </Text>
    );
  }

  const documentLink = (document: DocumentRef, withDate = false) => (
    <Anchor component={Link} href={documentHref(document.id, back)} inherit>
      {td(`shortTypes.${document.type}`)} № {document.number}
      {withDate && document.date && ` · ${formatDate(document.date, timeZone)}`}
    </Anchor>
  );
  const signed = (value: string) => <Amount value={value} signed />;
  const tableProps = {
    withTableBorder: false,
    borderRadius: 0,
    defaultColumnProps: { resizable: false },
    styles: { header: { backgroundColor: "var(--mantine-color-default-hover)" } },
  };

  return (
    <Stack gap="sm" pt="md">
      <Box px="md">
        <SegmentedControl
          value={active}
          onChange={(value) => setPicked(available.find((register) => register === value) ?? null)}
          data={available.map((register) => ({
            value: register,
            label: (
              <Group gap={6} wrap="nowrap">
                {t(register)}
                <Badge size="xs" variant="light" color="gray" circle>
                  {movements[register].length}
                </Badge>
              </Group>
            ),
          }))}
        />
      </Box>

      {active === "stock" && (
        <DataTable
          {...tableProps}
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
      )}
      {active === "batches" && (
        <DataTable
          {...tableProps}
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
      )}
      {active === "debts" && (
        <DataTable
          {...tableProps}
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
      )}
      {active === "cash" && (
        <DataTable
          {...tableProps}
          records={cash}
          columns={[
            { accessor: "cashAccountName", title: t("cashAccount") },
            { accessor: "amount", title: t("amount"), textAlign: "right", render: (row) => signed(row.amount) },
          ]}
        />
      )}
    </Stack>
  );
}
