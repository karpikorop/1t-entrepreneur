import { z } from "zod";
import type { DocumentType } from "@/db/schema";
import { isCalendarDate, monthOf } from "@/lib/dates";
import type { DocumentSection } from "@/lib/document-sections";
import type { DocumentFilter } from "@/server/document-list";

export type SearchParams = Record<string, string | string[] | undefined>;

const ALL_TIME = "all";

const statusValue = z.enum(["posted", "draft"]);
const pageValue = z.coerce.number().int().min(1);

function parsed<T>(schema: z.ZodType<T>, value: string | undefined): T | null {
  const result = schema.safeParse(value);
  return result.success ? result.data : null;
}

function parseTypes(value: string | undefined, section: DocumentSection): DocumentType[] {
  const chosen = section.types.filter((type) => value?.split(",").includes(type));
  return chosen.length > 0 ? chosen : [...section.types];
}

function parsePeriod(params: { period?: string; from?: string; to?: string }, today: string): DocumentFilter["period"] {
  if (params.period === ALL_TIME) return null;

  const { from, to } = params;
  if (!from || !to || !isCalendarDate(from) || !isCalendarDate(to)) return monthOf(today);
  return from <= to ? { from, to } : { from: to, to: from };
}

/**
 * Reads the list filter from the URL. A wrong value falls back to its default, and a filter the section
 * does not have is ignored. `today` is "YYYY-MM-DD" in the organization's time zone.
 */
export function parseDocumentFilter(params: SearchParams, section: DocumentSection, today: string): DocumentFilter {
  const value = (key: string) => {
    const raw = params[key];
    return (Array.isArray(raw) ? raw[0] : raw)?.trim() || undefined;
  };

  return {
    types: section.key === "all" ? parseTypes(value("types"), section) : [...section.types],
    period: parsePeriod({ period: value("period"), from: value("from"), to: value("to") }, today),
    counterpartyId: section.counterpartyRole ? parsed(z.uuid(), value("counterparty")) : null,
    warehouseId: section.hasWarehouse ? parsed(z.uuid(), value("warehouse")) : null,
    status: parsed(statusValue, value("status")),
    showDeleted: value("deleted") === "1",
    query: value("q") ?? null,
    page: parsed(pageValue, value("page")) ?? 1,
  };
}

/** The list URL of a filter. Defaults are left out, so the URL stays short. */
export function documentListHref(section: DocumentSection, filter: DocumentFilter): string {
  const params = new URLSearchParams();

  if (section.key === "all" && filter.types.length < section.types.length) params.set("types", filter.types.join(","));
  if (filter.period) {
    params.set("from", filter.period.from);
    params.set("to", filter.period.to);
  } else {
    params.set("period", ALL_TIME);
  }
  if (filter.counterpartyId) params.set("counterparty", filter.counterpartyId);
  if (filter.warehouseId) params.set("warehouse", filter.warehouseId);
  if (filter.status) params.set("status", filter.status);
  if (filter.showDeleted) params.set("deleted", "1");
  if (filter.query) params.set("q", filter.query);
  if (filter.page > 1) params.set("page", String(filter.page));

  const query = params.toString();
  return query ? `${section.href}?${query}` : section.href;
}
