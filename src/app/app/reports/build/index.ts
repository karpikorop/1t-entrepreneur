import type { Tx } from "@/db";
import type { ReportData, ReportKey, ReportParams, ReportRow } from "@/lib/report";
import { cashReport } from "./cash";
import { counterpartyReport } from "./counterparty";
import { debtsReport } from "./debts";
import { salesReport } from "./sales";
import type { ChildrenContext, ReportBuilder, ReportContext } from "./shared";
import { stockReport } from "./stock";
import { stockMovementReport } from "./stock-movement";

const builders: Record<ReportKey, ReportBuilder> = {
  stock: stockReport,
  stockMovement: stockMovementReport,
  sales: salesReport,
  debts: debtsReport,
  counterparty: counterpartyReport,
  cash: cashReport,
};

/** The table of a report. `null` when a filter that the report needs is not chosen yet. */
export const buildReport = (
  tx: Tx,
  key: ReportKey,
  params: ReportParams,
  context: ReportContext,
): Promise<ReportData | null> => builders[key].build(tx, params, context);

/** The rows below one row of a report. A report whose rows do not expand gives no rows. */
export const buildReportChildren = async (
  tx: Tx,
  key: ReportKey,
  params: ReportParams,
  rowId: string,
  context: ChildrenContext,
): Promise<ReportRow[]> => (await builders[key].buildChildren?.(tx, params, rowId, context)) ?? [];
