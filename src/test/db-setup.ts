import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import type { TestProject } from "vitest/node";

/**
 * Creates an empty test database before every run and applies all migrations to it as the owner.
 * The tests connect as `app_user` from `DATABASE_URL`, so Row Level Security applies to them.
 */
export default async function setupTestDatabase(project: TestProject): Promise<void> {
  const { DATABASE_URL } = project.config.env;
  if (!DATABASE_URL) {
    throw new Error("The db test project needs DATABASE_URL in its env");
  }

  const appUrl = new URL(DATABASE_URL);
  const database = appUrl.pathname.slice(1);

  const ownerUrl = new URL(appUrl);
  ownerUrl.username = "postgres";
  ownerUrl.password = "postgres";

  const serverUrl = new URL(ownerUrl);
  serverUrl.pathname = "/postgres";

  const server = postgres(serverUrl.href, { max: 1, onnotice: () => {} });
  try {
    await server.unsafe(`drop database if exists ${database} with (force)`);
    await server.unsafe(`create database ${database}`);
    await server.unsafe(`
      do $$
      begin
        if not exists (select from pg_roles where rolname = '${appUrl.username}') then
          create role ${appUrl.username} login password '${appUrl.password}';
        end if;
      end
      $$`);
  } finally {
    await server.end();
  }

  const owner = postgres(ownerUrl.href, { max: 1, onnotice: () => {} });
  try {
    await migrate(drizzle(owner), { migrationsFolder: "drizzle" });
  } finally {
    await owner.end();
  }
}
