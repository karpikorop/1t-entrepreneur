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
