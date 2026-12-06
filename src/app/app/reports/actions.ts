"use server";

import { z } from "zod";
import { withOrganization } from "@/db";
import { PAGE_SIZE } from "@/lib/list-params";
import { type ReportKey, reportKeys, type ReportParams, type ReportRow } from "@/lib/report";
import { requireOrganization } from "@/lib/session";
import { getTimeZone } from "@/server/settings";
import { buildReportChildren } from "./build";
import { reportParamsSchema } from "./params";

const input = z.object({
  key: z.enum(reportKeys),
  params: reportParamsSchema,
  rowIds: z.array(z.string().min(1).max(64)).min(1).max(PAGE_SIZE),
});

/** The rows below the given rows of a report, by row id. `null` when the request is wrong. */
export async function loadReportRowsAction(
  key: ReportKey,
  params: ReportParams,
  rowIds: string[],
): Promise<Record<string, ReportRow[]> | null> {
  const { organizationId } = await requireOrganization();

  const parsed = input.safeParse({ key, params, rowIds });
  if (!parsed.success) {
    return null;
  }

  return withOrganization(organizationId, async (tx) => {
    const context = { timeZone: await getTimeZone(tx) };
    const loaded: Record<string, ReportRow[]> = {};

    for (const rowId of parsed.data.rowIds) {
      loaded[rowId] = await buildReportChildren(tx, parsed.data.key, parsed.data.params, rowId, context);
    }
    return loaded;
  });
}
