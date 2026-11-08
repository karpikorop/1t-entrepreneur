import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db, withOrganization } from "@/db";
import { organization } from "@/db/schema";
import { getSettings } from "@/server/settings";

export async function getOrganizationName(organizationId: string): Promise<string | null> {
  const row = await db.query.organization.findFirst({
    where: eq(organization.id, organizationId),
    columns: { name: true },
  });
  return row?.name ?? null;
}

/** Read once per request: the layout and the page both need it. `null` until the organization is set up. */
export const getOrganizationSettings = cache((organizationId: string) => withOrganization(organizationId, getSettings));

/** Pages with dates need the time zone. Without settings the user goes to the home page, which asks to set them up. */
export async function requireTimeZone(organizationId: string): Promise<string> {
  const settings = await getOrganizationSettings(organizationId);
  return settings?.timeZone ?? redirect("/app");
}
