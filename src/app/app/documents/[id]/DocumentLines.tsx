"use client";

import { Divider, Group, Paper, Text, Title } from "@mantine/core";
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
    <Paper style={{ overflow: "hidden" }}>
      <Group gap="xs" align="baseline" px="lg" py="md">
        <Title order={4}>{t("title")}</Title>
        <Text size="sm" c="dimmed">
          {t("count", { count: lines.length })}
        </Text>
      </Group>
      <Divider />
      <DataTable
        withTableBorder={false}
        withColumnBorders
        borderRadius={0}
        styles={{ header: { backgroundColor: "var(--mantine-color-default-hover)" } }}
        defaultColumnProps={{ resizable: false }}
        records={lines}
        idAccessor="id"
        columns={[
          { accessor: "lineNo", title: t("no"), width: 50 },
          { accessor: "productName", title: t("product"), footer: t("total") },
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
            render: (line) => <Amount value={line.amount} fw={500} />,
            footer: <Amount value={total(lines.map((line) => line.amount))} fw={600} />,
          },
          {
            accessor: "cost",
            title: t("cost"),
            textAlign: "right",
            hidden: !hasCost,
            render: (line) => line.cost && <Amount value={line.cost} c="dimmed" />,
            footer: <Amount value={total(lines.flatMap((line) => line.cost ?? []))} c="dimmed" />,
          },
        ]}
      />
    </Paper>
  );
}
