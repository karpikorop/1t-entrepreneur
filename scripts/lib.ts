import { eq } from "drizzle-orm";
import { db } from "@/db";
import { organization } from "@/db/schema";
import { PostingError } from "@/server/posting/errors";

export interface ScriptArgs {
  org: string;
  reset: boolean;
}

/** Reads `--org <name>` and `--reset` from the command line. */
export function readArgs(): ScriptArgs {
  const args = process.argv.slice(2);
  const index = args.indexOf("--org");
  const org = index >= 0 ? args[index + 1] : undefined;
  if (!org) throw new Error('Usage: --org "<organization name>"');
  return { org, reset: args.includes("--reset") };
}

/** Finds an organization by its name, because slugs are random. */
export async function findOrganizationId(name: string): Promise<string> {
  const rows = await db.select({ id: organization.id }).from(organization).where(eq(organization.name, name));
  if (rows.length === 0) throw new Error(`Organization "${name}" not found`);
  if (rows.length > 1) throw new Error(`More than one organization is named "${name}"`);
  return rows[0].id;
}

/** Runs a script and closes the database connection, so the process can exit. */
export async function runScript(main: () => Promise<void>): Promise<void> {
  try {
    await main();
  } catch (error) {
    if (error instanceof PostingError) console.error(error.code, JSON.stringify(error.details));
    else console.error(error);
    process.exitCode = 1;
  } finally {
    await db.$client.end();
  }
}
