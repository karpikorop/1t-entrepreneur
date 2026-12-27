import type { NextRequest } from "next/server";
import { withOrganization } from "@/db";
import { localDate } from "@/lib/dates";
import { requireOrganization } from "@/lib/session";
import { readRowsRequest } from "@/lib/table-query";
import { isCatalogKey, listCatalog, listProducts } from "@/server/catalogs";
import { getTimeZone } from "@/server/settings";

/** The rows of a catalog table. */
export async function GET(request: NextRequest, { params }: RouteContext<"/app/catalogs/[catalog]/rows">) {
  const { organizationId } = await requireOrganization();
  const { catalog } = await params;
  const { searchParams } = request.nextUrl;

  const rowsRequest = readRowsRequest(searchParams);
  if (!rowsRequest) {
    return new Response(null, { status: 400 });
  }

  const filter = {
    query: searchParams.get("q"),
    showArchived: searchParams.has("archived"),
    request: rowsRequest,
  };

  if (catalog === "products") {
    return Response.json(
      await withOrganization(organizationId, async (tx) =>
        listProducts(tx, { ...filter, date: localDate(new Date(), await getTimeZone(tx)) }),
      ),
    );
  }
  if (isCatalogKey(catalog)) {
    return Response.json(await withOrganization(organizationId, (tx) => listCatalog(tx, catalog, filter)));
  }
  return new Response(null, { status: 404 });
}
