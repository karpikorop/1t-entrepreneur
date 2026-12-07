"use client";

import { Stack, Text } from "@mantine/core";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { sheetClasses } from "@/components/print/Sheet";
import { usePrinting } from "@/components/print/usePrinting";
import { PAGE_SIZE } from "@/lib/list-params";
import {
  buildReportHref,
  calculateReportTotals,
  type ReportData,
  reportConfigs,
  type ReportKey,
  type ReportParams,
} from "@/lib/report";
import type { FilterOption } from "@/server/document-list";
import { type PrintInfo, PrintSheet } from "./PrintSheet";
import { ReportFilters } from "./ReportFilters";
import { ReportTable } from "./ReportTable";
import { ReportToolbar } from "./ReportToolbar";
import { filterRows, hideColumns, type ReportSort, sortRows } from "./rows";
import { useOpenedRows } from "./useOpenedRows";
import { useRowSelection } from "./useRowSelection";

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

/** The next sort after a click on a column: ascending, then descending, then none. */
function getNextSort(current: ReportSort | null, key: string): ReportSort | null {
  if (current?.key !== key) {
    return { key, desc: false };
  }
  return current.desc ? null : { key, desc: true };
}

/** Filters, the table and the printed sheet of one report. */
export function ReportView({ reportKey, title, params, today, data, print, ...lists }: ReportViewProps) {
  const t = useTranslations("reports");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const { controls, columnsPickable, rowsPickable } = reportConfigs[reportKey];

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<ReportSort | null>(null);
  const [page, setPage] = useState(1);
  const [hiddenColumns, setHiddenColumns] = useState<string[]>([]);
  const printing = usePrinting();
  const { opened, toggle, openAll, closeAll } = useOpenedRows(reportKey, params);

  /** All rows of the report after the search, in the chosen order. */
  const rows = useMemo(
    () => (data ? sortRows(filterRows(data.rows, search), data.columns, sort) : []),
    [data, search, sort],
  );
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const { selection, chosenRows, clear: clearSelection } = useRowSelection(rows);

  /** The chosen rows go to print. With no chosen row, all rows go. */
  const printRows = chosenRows.length > 0 ? chosenRows : rows;
  const totals = useMemo(() => (data ? calculateReportTotals(data.columns, rows) : {}), [data, rows]);
  const printTotals = useMemo(() => (data ? calculateReportTotals(data.columns, printRows) : {}), [data, printRows]);
  const shownData = useMemo(() => data && hideColumns(data, hiddenColumns), [data, hiddenColumns]);

  /** New filters give a new table, so what the user did with the rows of the old one is dropped. */
  const [previousData, setPreviousData] = useState(data);
  if (data !== previousData) {
    setPreviousData(data);
    closeAll();
    clearSelection();
    setPage(1);
  }

  const navigate = (patch: Partial<ReportParams>) =>
    startTransition(() => router.push(buildReportHref(reportKey, { ...params, ...patch }), { scroll: false }));

  return (
    <>
      <Stack className={sheetClasses.screen}>
        <ReportToolbar
          title={title}
          printable={data !== null}
          chosenCount={chosenRows.length}
          expandable={data?.rows.some((row) => row.expandable) ?? false}
          onOpenAll={() => openAll(pageRows)}
          onCloseAll={closeAll}
          columns={
            columnsPickable && data
              ? { columns: data.columns, hiddenKeys: hiddenColumns, onChange: setHiddenColumns }
              : undefined
          }
        />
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
        {shownData ? (
          <ReportTable
            data={shownData}
            rows={pageRows}
            totalRows={rows.length}
            totals={totals}
            opened={opened}
            selection={rowsPickable ? selection : undefined}
            sort={sort}
            page={page}
            fetching={pending}
            onSort={(key) => {
              setSort((current) => getNextSort(current, key));
              setPage(1);
            }}
            onToggle={toggle}
            onPageChange={setPage}
          />
        ) : (
          <Text c="dimmed">{controls.includes("product") ? t("chooseProduct") : t("chooseCounterparty")}</Text>
        )}
      </Stack>
      {printing && shownData && (
        <PrintSheet info={print} data={shownData} rows={printRows} totals={printTotals} opened={opened} />
      )}
    </>
  );
}
