"use server";

import { z } from "zod";
import { withOrganization } from "@/db";
import { type ReportKey, reportKeys, type ReportParams, type ReportRow } from "@/lib/report";
import { requireOrganization } from "@/lib/session";
import { getTimeZone } from "@/server/settings";
import { buildReportChildren } from "./build";
import { reportParamsSchema } from "./params";

const input = z.object({ key: z.enum(reportKeys), params: reportParamsSchema, rowId: z.string().min(1).max(64) });

/** The rows below one row of a report. `null` when the request is wrong. */
export async function loadReportRowsAction(
  key: ReportKey,
  params: ReportParams,
  rowId: string,
): Promise<ReportRow[] | null> {
  const { organizationId } = await requireOrganization();

  const parsed = input.safeParse({ key, params, rowId });
  if (!parsed.success) {
    return null;
  }

  return withOrganization(organizationId, async (tx) =>
    buildReportChildren(tx, parsed.data.key, parsed.data.params, parsed.data.rowId, {
      timeZone: await getTimeZone(tx),
    }),
  );
}
