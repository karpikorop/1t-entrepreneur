"use client";

import { useTranslations } from "next-intl";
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
    <div className={classes.sheet}>
      <div>{info.firm}</div>
      <div className={classes.sheetTitle}>
        <b>{info.title}</b>
        {info.subtitles.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </div>
      {info.details.map((line) => (
        <div key={line}>{line}</div>
      ))}
      {data.caption && <div>{data.caption}</div>}

      <table className={classes.sheetTable}>
        <thead>
          <tr>
            <th>{data.labelTitle}</th>
            {data.columns.map((column) => (
              <th key={column.key}>{column.title}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.before.map((row) => renderRow(row, classes.sheetStrong))}
          {rows.flatMap((row) => {
            const below = opened[row.id];
            return [
              renderRow(row),
              ...(Array.isArray(below)
                ? below.map((child) => renderRow({ ...child, id: `${row.id}-${child.id}` }, classes.sheetChild))
                : []),
            ];
          })}
          {data.hasTotals && renderRow({ id: "totals", label: t("total"), values: totals }, classes.sheetStrong)}
          {data.after.map((row) => renderRow(row, classes.sheetStrong))}
        </tbody>
      </table>

      {data.note && <div>{data.note}</div>}

      <div className={classes.signs}>
        {info.signers.map((signer) => (
          <div key={signer} className={classes.sign}>
            <span>{signer}</span>
            <div className={classes.signLine} />
            <span className={classes.signHint}>{t("print.signature")}</span>
          </div>
        ))}
      </div>
      <div className={classes.generated}>{t("print.generated", { date: formatDateTime(new Date(), timeZone) })}</div>
    </div>
  );
}
