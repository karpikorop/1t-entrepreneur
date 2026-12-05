ALTER TABLE "units" ADD COLUMN "is_default" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Forced RLS hides every row from a migration, because no organization is set. The owner sees all rows only without FORCE.
ALTER TABLE "units" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
UPDATE "units" SET "is_default" = true WHERE "name" = 'шт';--> statement-breakpoint
ALTER TABLE "units" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE UNIQUE INDEX "units_default_unique" ON "units" USING btree ("organization_id") WHERE "units"."is_default";
