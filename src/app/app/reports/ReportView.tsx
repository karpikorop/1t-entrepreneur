"use client";

import { ActionIcon, Button, Checkbox, Group, Popover, Stack, Text, Title, Tooltip } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { ChevronsDownUp, ChevronsUpDown, Columns3, Printer } from "lucide-react";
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
import { type OpenedRows, type ReportSort, ReportTable, type RowSelection } from "./ReportTable";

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
  if (!sort) {
    return rows;
  }

  const column = columns.find((item) => item.key === sort.key);
  const direction = sort.desc ? -1 : 1;

  return [...rows].sort((a, b) => {
    if (!column) {
      return direction * (a.sortKey ?? a.label).localeCompare(b.sortKey ?? b.label, "uk");
    }

    const left = reportValue(column, a.values);
    const right = reportValue(column, b.values);
    /** Rows without a value go last in both directions. */
    if (!left || !right) {
      return left ? -1 : right ? 1 : 0;
    }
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
  const [shownColumns, setShownColumns] = useState<string[] | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [shownData, setShownData] = useState(data);

  /** New filters give a new table, so the rows opened in the old one are dropped. */
  if (data !== shownData) {
    setShownData(data);
    setOpened({});
    setSelected(new Set());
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
    if (!data) {
      return [];
    }

    const text = search.trim().toLocaleLowerCase("uk");
    const found = text ? data.rows.filter((row) => row.label.toLocaleLowerCase("uk").includes(text)) : data.rows;
    return sorted(found, data.columns, sort);
  }, [data, search, sort]);
  const totals = useMemo(() => (data ? reportTotals(data.columns, rows) : {}), [data, rows]);

  const { pickable } = reportConfigs[reportKey];
  /** The table without the columns that the user hid. */
  const shown = useMemo(() => {
    if (!data || !shownColumns) {
      return data;
    }

    const columns = data.columns.filter((column) => shownColumns.includes(column.key));
    return { ...data, columns, hasTotals: data.hasTotals && columns.some((column) => column.total) };
  }, [data, shownColumns]);
  /** The chosen rows go to print. With no chosen row, all rows go. */
  const chosenRows = useMemo(() => rows.filter((row) => selected.has(row.id)), [rows, selected]);
  const printRows = chosenRows.length > 0 ? chosenRows : rows;
  const printTotals = useMemo(() => (data ? reportTotals(data.columns, printRows) : {}), [data, printRows]);

  const selection: RowSelection = {
    ids: selected,
    state: chosenRows.length === 0 ? "none" : chosenRows.length === rows.length ? "all" : "some",
    onToggle: (rowId) =>
      setSelected((current) => {
        const next = new Set(current);
        if (!next.delete(rowId)) {
          next.add(rowId);
        }
        return next;
      }),
    onToggleAll: () => setSelected(chosenRows.length === rows.length ? new Set() : new Set(rows.map((row) => row.id))),
  };

  const navigate = (patch: Partial<ReportParams>) =>
    startTransition(() => router.push(reportHref(reportKey, { ...params, ...patch }), { scroll: false }));

  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const open = async (rowIds: string[]) => {
    setOpened((current) => ({ ...current, ...Object.fromEntries(rowIds.map((id) => [id, "loading" as const])) }));
    const loaded = await loadReportRowsAction(reportKey, params, rowIds).catch(() => null);

    if (!loaded) {
      notifications.show({ color: "red", message: t("loadFailed") });
    }
    setOpened((current) => {
      const next = { ...current };

      for (const id of rowIds) {
        /** A row that the user closed while it was loading stays closed. */
        if (next[id] !== "loading") {
          continue;
        }

        if (loaded?.[id]) {
          next[id] = loaded[id];
        } else {
          delete next[id];
        }
      }
      return next;
    });
  };

  const toggle = (row: ReportRow) => {
    if (opened[row.id] === undefined) {
      void open([row.id]);
    } else {
      setOpened((current) => withoutRow(current, row.id));
    }
  };

  /** Opens the rows of the shown page that are still closed. */
  const openAll = () => {
    const closed = pageRows.filter((row) => row.expandable && opened[row.id] === undefined);
    if (closed.length > 0) {
      void open(closed.map((row) => row.id));
    }
  };

  const hint = reportConfigs[reportKey].controls.includes("product") ? t("chooseProduct") : t("chooseCounterparty");

  return (
    <>
      <Stack className={classes.screen}>
        <Group justify="space-between">
          <Title order={2}>{title}</Title>
          <Group gap="xs">
            {data?.rows.some((row) => row.expandable) && (
              <ActionIcon.Group>
                <Tooltip label={t("expandAll")}>
                  <ActionIcon variant="default" size="lg" aria-label={t("expandAll")} onClick={openAll}>
                    <ChevronsUpDown size={16} />
                  </ActionIcon>
                </Tooltip>
                <Tooltip label={t("collapseAll")}>
                  <ActionIcon variant="default" size="lg" aria-label={t("collapseAll")} onClick={() => setOpened({})}>
                    <ChevronsDownUp size={16} />
                  </ActionIcon>
                </Tooltip>
              </ActionIcon.Group>
            )}
            {pickable && data && (
              <Popover position="bottom-end" shadow="md">
                <Popover.Target>
                  <Button variant="default" leftSection={<Columns3 size={16} />}>
                    {t("filters.columns")}
                  </Button>
                </Popover.Target>
                <Popover.Dropdown>
                  <Checkbox.Group
                    value={shownColumns ?? data.columns.map((column) => column.key)}
                    onChange={setShownColumns}
                  >
                    <Stack gap="xs">
                      {data.columns.map((column) => (
                        <Checkbox key={column.key} size="sm" value={column.key} label={column.title} />
                      ))}
                    </Stack>
                  </Checkbox.Group>
                </Popover.Dropdown>
              </Popover>
            )}
            <Button
              variant="default"
              leftSection={<Printer size={16} />}
              disabled={!data}
              onClick={() => window.print()}
            >
              {chosenRows.length > 0 ? t("filters.printSelected", { count: chosenRows.length }) : t("filters.print")}
            </Button>
          </Group>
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
        {shown ? (
          <ReportTable
            data={shown}
            selection={pickable ? selection : undefined}
            rows={pageRows}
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
      {printing && shown && (
        <PrintSheet info={print} data={shown} rows={printRows} totals={printTotals} opened={opened} />
      )}
    </>
  );
}
