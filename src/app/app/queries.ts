import { eq } from "drizzle-orm";
import { cache } from "react";
import { db, withOrganization } from "@/db";
import { organization } from "@/db/schema";
import { getTimeZone } from "@/server/settings";

export async function getOrganizationName(organizationId: string): Promise<string | null> {
  const row = await db.query.organization.findFirst({
    where: eq(organization.id, organizationId),
    columns: { name: true },
  });
  return row?.name ?? null;
}

/** Read once per request: the layout and the page both need it. */
export const getOrganizationTimeZone = cache((organizationId: string) => withOrganization(organizationId, getTimeZone));
