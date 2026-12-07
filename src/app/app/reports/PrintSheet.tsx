"use client";

import { useTranslations } from "next-intl";
import { Sheet, sheetClasses, SheetSigns, SheetTitle } from "@/components/print/Sheet";
import { useTimeZone } from "@/components/TimeZoneProvider";
import { formatDateTime } from "@/lib/dates";
import { formatReportValue, type ReportData, type ReportRow } from "@/lib/report";
import classes from "./Report.module.css";
import type { OpenedRows } from "./useOpenedRows";

/** The texts around the printed table. */
export interface PrintInfo {
  firm: string;
  title: string;
  /** Centered lines under the title: whose report it is and its period. */
  subtitles: string[];
  /** Lines above the table: the currency and the chosen filters. */
  details: string[];
  /** One signature line for each text. */
  signers: string[];
}

interface PrintSheetProps {
  info: PrintInfo;
  data: ReportData;
  /** All rows of the report in the order of the screen, not only the shown page. */
  rows: ReportRow[];
  totals: Record<string, string>;
  opened: OpenedRows;
}

/** The report as a strict sheet of paper. It shows only in print. */
export function PrintSheet({ info, data, rows, totals, opened }: PrintSheetProps) {
  const t = useTranslations("reports");
  const timeZone = useTimeZone();

  const renderRow = (row: ReportRow, className?: string) => (
    <tr key={row.id} className={className}>
      <td>{row.label}</td>
      {data.columns.map((column) => (
        <td key={column.key} className={column.kind === "text" ? undefined : classes.number}>
          {formatReportValue(column, row.values)}
        </td>
      ))}
    </tr>
  );

  return (
    <Sheet>
      <div>{info.firm}</div>
      <SheetTitle title={info.title} subtitles={info.subtitles} />
      {info.details.map((line) => (
        <div key={line}>{line}</div>
      ))}
      {data.caption && <div>{data.caption}</div>}

      <table className={sheetClasses.sheetTable}>
        <thead>
          <tr>
            <th>{data.labelTitle}</th>
            {data.columns.map((column) => (
              <th key={column.key}>{column.title}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.before.map((row) => renderRow(row, sheetClasses.sheetStrong))}
          {rows.flatMap((row) => {
            const below = opened[row.id];
            return [
              renderRow(row),
              ...(Array.isArray(below)
                ? below.map((child) => renderRow({ ...child, id: `${row.id}-${child.id}` }, classes.sheetChild))
                : []),
            ];
          })}
          {data.hasTotals && renderRow({ id: "totals", label: t("total"), values: totals }, sheetClasses.sheetStrong)}
          {data.after.map((row) => renderRow(row, sheetClasses.sheetStrong))}
        </tbody>
      </table>

      {data.note && <div>{data.note}</div>}

      <SheetSigns signers={info.signers} />
      <div className={classes.generated}>{t("print.generated", { date: formatDateTime(new Date(), timeZone) })}</div>
    </Sheet>
  );
}
