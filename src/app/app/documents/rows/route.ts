import type { NextRequest } from "next/server";
import { withOrganization } from "@/db";
import { localDate } from "@/lib/dates";
import { documentSections, isSectionKey } from "@/lib/document-sections";
import { requireOrganization } from "@/lib/session";
import { readRowsRequest } from "@/lib/table-query";
import { searchDocuments } from "@/server/document-list";
import { getTimeZone } from "@/server/settings";
import { parseDocumentFilter } from "../filters";

/** The rows of a document list. The filters are the same parameters as in the URL of the list. */
export async function GET(request: NextRequest) {
  const { organizationId } = await requireOrganization();
  const { searchParams } = request.nextUrl;

  const section = searchParams.get("section") ?? "";
  const rowsRequest = readRowsRequest(searchParams);
  if (!isSectionKey(section) || !rowsRequest) {
    return new Response(null, { status: 400 });
  }

  const page = await withOrganization(organizationId, async (tx) => {
    const timeZone = await getTimeZone(tx);
    const filter = parseDocumentFilter(
      Object.fromEntries(searchParams),
      documentSections[section],
      localDate(new Date(), timeZone),
    );
    return searchDocuments(tx, filter, rowsRequest, timeZone);
  });

  return Response.json(page);
}
