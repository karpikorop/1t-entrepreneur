import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres, { type Sql } from "postgres";
import { env } from "@/env";
import * as schema from "./schema";

/** Keeps one pool across dev hot reloads, so each reload does not open new connections. */
const globalForDb = globalThis as typeof globalThis & { postgresClient?: Sql };

/** `prepare: false` is needed for PgBouncer in transaction mode, which Neon uses for pooled connections. */
const client = globalForDb.postgresClient ?? postgres(env.DATABASE_URL, { max: 5, idle_timeout: 20, prepare: false });

if (process.env.NODE_ENV !== "production") globalForDb.postgresClient = client;

export const db = drizzle(client, { schema, casing: "snake_case" });
export type Db = typeof db;

export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * Runs `fn` in a transaction where business tables show only this organization's rows.
 * The setting is local to the transaction, so a pooled connection never keeps it.
 */
export function withOrganization<T>(organizationId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.organization_id', ${organizationId}, true)`);
    return fn(tx);
  });
}
