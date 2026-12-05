import { sql } from "drizzle-orm";
import {
  customType,
  foreignKey,
  numeric,
  pgPolicy,
  text,
  timestamp,
  type AnyPgColumn,
  type PgColumn,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { organization } from "./auth";

/** The organization of the current transaction, set by `withOrganization()`. */
export const currentOrganizationId = sql`current_setting('app.organization_id', true)`;

/** Filled from the current transaction, so inserts do not pass it. */
export const organizationIdColumn = () =>
  text()
    .notNull()
    .default(currentOrganizationId)
    .references(() => organization.id, { onDelete: "cascade" });

export const createdAtColumn = () => timestamp({ withTimezone: true }).notNull().defaultNow();

export const baseColumns = () => ({
  id: uuid().primaryKey().defaultRandom(),
  organizationId: organizationIdColumn(),
  createdAt: createdAtColumn(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/** Text that sorts by the Ukrainian alphabet. Plain `text` puts "І", "Ї", "Є" before "А". */
export const ukrainianText = customType<{ data: string }>({ dataType: () => 'text COLLATE "uk-x-icu"' });

export const archivedAtColumn = () => timestamp({ withTimezone: true });

export const money = () => numeric({ precision: 15, scale: 2 });
export const price = () => numeric({ precision: 15, scale: 4 });
export const quantity = () => numeric({ precision: 13, scale: 3 });

/** Row Level Security: a row is visible and writable only inside its own organization. */
export const organizationPolicy = (tableName: string) =>
  pgPolicy(`${tableName}_organization_isolation`, {
    as: "permissive",
    for: "all",
    to: "public",
    using: sql`organization_id = ${currentOrganizationId}`,
    withCheck: sql`organization_id = ${currentOrganizationId}`,
  });

/** Target for composite foreign keys, so rows can only reference rows of the same organization. */
export const organizationKey = (tableName: string, table: { organizationId: PgColumn; id: PgColumn }) =>
  unique(`${tableName}_organization_id_id_unique`).on(table.organizationId, table.id);

interface OrganizationRow {
  organizationId: AnyPgColumn;
  id: AnyPgColumn;
}

/** Composite foreign key `(organization_id, column)` → `target(organization_id, id)`. */
export const organizationReference = (
  name: string,
  organizationId: PgColumn,
  column: PgColumn,
  target: OrganizationRow,
) =>
  foreignKey({
    name,
    columns: [organizationId, column],
    foreignColumns: [target.organizationId, target.id],
  });
