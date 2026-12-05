ALTER TABLE "units" ADD COLUMN "is_default" boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE "units" SET "is_default" = true WHERE "name" = 'шт';--> statement-breakpoint
CREATE UNIQUE INDEX "units_default_unique" ON "units" USING btree ("organization_id") WHERE "units"."is_default";
