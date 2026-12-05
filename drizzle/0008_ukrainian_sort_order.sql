ALTER TABLE "cash_accounts" ALTER COLUMN "name" SET DATA TYPE text COLLATE "uk-x-icu";--> statement-breakpoint
ALTER TABLE "counterparties" ALTER COLUMN "name" SET DATA TYPE text COLLATE "uk-x-icu";--> statement-breakpoint
ALTER TABLE "counterparties" ALTER COLUMN "full_name" SET DATA TYPE text COLLATE "uk-x-icu";--> statement-breakpoint
ALTER TABLE "counterparties" ALTER COLUMN "comment" SET DATA TYPE text COLLATE "uk-x-icu";--> statement-breakpoint
ALTER TABLE "currencies" ALTER COLUMN "name" SET DATA TYPE text COLLATE "uk-x-icu";--> statement-breakpoint
ALTER TABLE "currencies" ALTER COLUMN "short_name" SET DATA TYPE text COLLATE "uk-x-icu";--> statement-breakpoint
ALTER TABLE "employees" ALTER COLUMN "name" SET DATA TYPE text COLLATE "uk-x-icu";--> statement-breakpoint
ALTER TABLE "price_categories" ALTER COLUMN "name" SET DATA TYPE text COLLATE "uk-x-icu";--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "name" SET DATA TYPE text COLLATE "uk-x-icu";--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "full_name" SET DATA TYPE text COLLATE "uk-x-icu";--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "comment" SET DATA TYPE text COLLATE "uk-x-icu";--> statement-breakpoint
ALTER TABLE "units" ALTER COLUMN "name" SET DATA TYPE text COLLATE "uk-x-icu";--> statement-breakpoint
ALTER TABLE "warehouses" ALTER COLUMN "name" SET DATA TYPE text COLLATE "uk-x-icu";--> statement-breakpoint
ALTER TABLE "warehouses" ALTER COLUMN "comment" SET DATA TYPE text COLLATE "uk-x-icu";