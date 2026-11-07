import { eq } from "drizzle-orm";
import { db } from "@/db";
import { organization } from "@/db/schema";

export async function getOrganizationName(organizationId: string): Promise<string | null> {
  const row = await db.query.organization.findFirst({
    where: eq(organization.id, organizationId),
    columns: { name: true },
  });
  return row?.name ?? null;
}
