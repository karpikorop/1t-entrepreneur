"use client";

import { Button, Group, Stack, Text, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { Printer } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { PAGE_SIZE } from "@/lib/list-params";
import {
  type ReportColumn,
  type ReportData,
  reportConfigs,
  reportHref,
  type ReportKey,
  type ReportParams,
  type ReportRow,
  reportTotals,
  reportValue,
} from "@/lib/report";
import type { FilterOption } from "@/server/document-list";
import { loadReportRowsAction } from "./actions";
import { type PrintInfo, PrintSheet } from "./PrintSheet";
import classes from "./Report.module.css";
import { ReportFilters } from "./ReportFilters";
import { type OpenedRows, type ReportSort, ReportTable } from "./ReportTable";

interface ReportViewProps {
  reportKey: ReportKey;
  title: string;
  params: ReportParams;
  today: string;
  /** `null` until the user chooses the filter that the report needs. */
  data: ReportData | null;
  print: PrintInfo;
  warehouses: FilterOption[];
  counterparties: FilterOption[];
  products: FilterOption[];
}

function withoutRow(opened: OpenedRows, rowId: string): OpenedRows {
  return Object.fromEntries(Object.entries(opened).filter(([id]) => id !== rowId));
}

function sorted(rows: ReportRow[], columns: ReportColumn[], sort: ReportSort | null): ReportRow[] {
  if (!sort) return rows;

  const column = columns.find((item) => item.key === sort.key);
  const direction = sort.desc ? -1 : 1;

  return [...rows].sort((a, b) => {
    if (!column) {
      return direction * (a.sortKey ?? a.label).localeCompare(b.sortKey ?? b.label, "uk");
    }

    const left = reportValue(column, a.values);
    const right = reportValue(column, b.values);
    /** Rows without a value go last in both directions. */
    if (!left || !right) return left ? -1 : right ? 1 : 0;
    return direction * left.comparedTo(right);
  });
}

/** Filters, the table and the printed sheet of one report. */
export function ReportView({ reportKey, title, params, today, data, print, ...lists }: ReportViewProps) {
  const t = useTranslations("reports");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<ReportSort | null>(null);
  const [page, setPage] = useState(1);
  const [opened, setOpened] = useState<OpenedRows>({});
  const [printing, setPrinting] = useState(false);
  const [shownData, setShownData] = useState(data);

  /** New filters give a new table, so the rows opened in the old one are dropped. */
  if (data !== shownData) {
    setShownData(data);
    setOpened({});
    setPage(1);
  }

  /** The sheet is built only for printing, because a long report makes it large. */
  useEffect(() => {
    const show = () => flushSync(() => setPrinting(true));
    const hide = () => setPrinting(false);

    window.addEventListener("beforeprint", show);
    window.addEventListener("afterprint", hide);
    return () => {
      window.removeEventListener("beforeprint", show);
      window.removeEventListener("afterprint", hide);
    };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];

    const text = search.trim().toLocaleLowerCase("uk");
    const found = text ? data.rows.filter((row) => row.label.toLocaleLowerCase("uk").includes(text)) : data.rows;
    return sorted(found, data.columns, sort);
  }, [data, search, sort]);
  const totals = useMemo(() => (data ? reportTotals(data.columns, rows) : {}), [data, rows]);

  const navigate = (patch: Partial<ReportParams>) =>
    startTransition(() => router.push(reportHref(reportKey, { ...params, ...patch }), { scroll: false }));

  const toggle = async (row: ReportRow) => {
    if (opened[row.id] !== undefined) {
      setOpened((current) => withoutRow(current, row.id));
      return;
    }

    setOpened((current) => ({ ...current, [row.id]: "loading" }));
    const loaded = await loadReportRowsAction(reportKey, params, row.id).catch(() => null);

    if (!loaded) {
      notifications.show({ color: "red", message: t("loadFailed") });
    }
    setOpened((current) => (loaded ? { ...current, [row.id]: loaded } : withoutRow(current, row.id)));
  };

  const hint = reportConfigs[reportKey].controls.includes("product") ? t("chooseProduct") : t("chooseCounterparty");

  return (
    <>
      <Stack className={classes.screen}>
        <Group justify="space-between">
          <Title order={2}>{title}</Title>
          <Button variant="default" leftSection={<Printer size={16} />} disabled={!data} onClick={() => window.print()}>
            {t("filters.print")}
          </Button>
        </Group>
        <ReportFilters
          reportKey={reportKey}
          params={params}
          today={today}
          search={search}
          onSearch={(text) => {
            setSearch(text);
            setPage(1);
          }}
          onChange={navigate}
          {...lists}
        />
        {data ? (
          <ReportTable
            data={data}
            rows={rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)}
            totalRows={rows.length}
            totals={totals}
            opened={opened}
            sort={sort}
            page={page}
            fetching={pending}
            onSort={(key) => {
              setSort((current) =>
                current?.key === key ? (current.desc ? null : { key, desc: true }) : { key, desc: false },
              );
              setPage(1);
            }}
            onToggle={toggle}
            onPageChange={setPage}
          />
        ) : (
          <Text c="dimmed">{hint}</Text>
        )}
      </Stack>
      {printing && data && <PrintSheet info={print} data={data} rows={rows} totals={totals} opened={opened} />}
    </>
  );
}
