import { and, asc, count, desc, eq, gte, ilike, inArray, isNull, lt, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Tx } from "@/db";
import {
  cashAccounts,
  counterparties,
  documents,
  warehouses,
  type DocumentStatus,
  type DocumentType,
} from "@/db/schema";
import { dayRange } from "@/lib/dates";
import type { RowsPage, RowsRequest } from "@/lib/table-query";
import { containing } from "./search";

export interface DocumentFilter {
  types: DocumentType[];
  /** Calendar days "YYYY-MM-DD" in the organization's time zone; `null` means all time. */
  period: { from: string; to: string } | null;
  counterpartyId: string | null;
  /** Matches the target warehouse of a transfer too. */
  warehouseId: string | null;
  /** `null` shows posted documents and drafts. */
  status: "posted" | "draft" | null;
  /** Adds deleted documents to the chosen status. */
  showDeleted: boolean;
  query: string | null;
}

export interface DocumentListRow {
  id: string;
  type: DocumentType;
  number: string;
  date: string | null;
  status: DocumentStatus;
  total: string;
  comment: string | null;
  counterpartyName: string | null;
  warehouseName: string | null;
  targetWarehouseName: string | null;
  cashAccountName: string | null;
}

const targetWarehouses = alias(warehouses, "target_warehouses");

function filterCondition(filter: DocumentFilter, timeZone: string) {
  const statuses: DocumentStatus[] = filter.status ? [filter.status] : ["posted", "draft"];
  if (filter.showDeleted) statuses.push("deleted");

  const range = filter.period && dayRange(filter.period.from, filter.period.to, timeZone);
  const pattern = filter.query && containing(filter.query);

  return and(
    inArray(documents.type, filter.types),
    inArray(documents.status, statuses),
    range
      ? or(isNull(documents.date), and(gte(documents.date, range.start), lt(documents.date, range.end)))
      : undefined,
    filter.counterpartyId ? eq(documents.counterpartyId, filter.counterpartyId) : undefined,
    filter.warehouseId
      ? or(eq(documents.warehouseId, filter.warehouseId), eq(documents.targetWarehouseId, filter.warehouseId))
      : undefined,
    pattern
      ? or(
          ilike(documents.number, pattern),
          ilike(documents.externalNumber, pattern),
          ilike(documents.comment, pattern),
        )
      : undefined,
  );
}

/** Documents, newest first, with names instead of ids. Drafts without a date come first. */
export async function searchDocuments(
  tx: Tx,
  filter: DocumentFilter,
  { startRow, endRow }: RowsRequest,
  timeZone: string,
): Promise<RowsPage<DocumentListRow>> {
  const where = filterCondition(filter, timeZone);

  const rows = await tx
    .select({
      id: documents.id,
      type: documents.type,
      number: documents.number,
      date: documents.date,
      status: documents.status,
      total: documents.total,
      comment: documents.comment,
      counterpartyName: counterparties.name,
      warehouseName: warehouses.name,
      targetWarehouseName: targetWarehouses.name,
      cashAccountName: cashAccounts.name,
    })
    .from(documents)
    .leftJoin(counterparties, eq(counterparties.id, documents.counterpartyId))
    .leftJoin(warehouses, eq(warehouses.id, documents.warehouseId))
    .leftJoin(targetWarehouses, eq(targetWarehouses.id, documents.targetWarehouseId))
    .leftJoin(cashAccounts, eq(cashAccounts.id, documents.cashAccountId))
    .where(where)
    .orderBy(desc(documents.date), desc(documents.seq))
    .limit(endRow - startRow)
    .offset(startRow);

  const [{ total }] = await tx.select({ total: count() }).from(documents).where(where);
  return { rows: rows.map((row) => ({ ...row, date: row.date?.toISOString() ?? null })), total };
}

export interface FilterOption {
  id: string;
  name: string;
}

export interface CounterpartyOption extends FilterOption {
  isCustomer: boolean;
  isSupplier: boolean;
}

/** Counterparties and warehouses for the list filters, archived ones too, because old documents use them. */
export async function documentFilterOptions(
  tx: Tx,
): Promise<{ counterparties: CounterpartyOption[]; warehouses: FilterOption[] }> {
  const counterpartyRows = await tx
    .select({
      id: counterparties.id,
      name: counterparties.name,
      isCustomer: counterparties.isCustomer,
      isSupplier: counterparties.isSupplier,
    })
    .from(counterparties)
    .orderBy(asc(counterparties.name));
  const warehouseRows = await tx
    .select({ id: warehouses.id, name: warehouses.name })
    .from(warehouses)
    .orderBy(asc(warehouses.name));

  return { counterparties: counterpartyRows, warehouses: warehouseRows };
}
