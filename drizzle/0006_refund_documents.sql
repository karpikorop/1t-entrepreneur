ALTER TYPE "public"."document_type" ADD VALUE 'customer_refund' BEFORE 'transfer';--> statement-breakpoint
ALTER TYPE "public"."document_type" ADD VALUE 'supplier_refund' BEFORE 'transfer';--> statement-breakpoint
ALTER TABLE "documents" DROP CONSTRAINT "documents_counterparty_check";--> statement-breakpoint
ALTER TABLE "documents" DROP CONSTRAINT "documents_warehouse_check";--> statement-breakpoint
ALTER TABLE "documents" DROP CONSTRAINT "documents_cash_account_check";--> statement-breakpoint
ALTER TABLE "documents" DROP CONSTRAINT "documents_base_document_check";--> statement-breakpoint
ALTER TABLE "documents" DROP CONSTRAINT "documents_total_check";--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_counterparty_check" CHECK (("documents"."counterparty_id" IS NOT NULL) = type::text IN ('sale', 'purchase', 'customer_return', 'supplier_return', 'customer_payment', 'supplier_payment', 'customer_refund', 'supplier_refund', 'opening_debt'));--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_warehouse_check" CHECK (("documents"."warehouse_id" IS NOT NULL) = type::text IN ('sale', 'purchase', 'customer_return', 'supplier_return', 'transfer', 'write_off', 'surplus', 'opening_stock'));--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_cash_account_check" CHECK (("documents"."cash_account_id" IS NOT NULL) = type::text IN ('customer_payment', 'supplier_payment', 'customer_refund', 'supplier_refund', 'cash_adjustment'));--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_base_document_check" CHECK ("documents"."base_document_id" IS NOT NULL OR NOT type::text IN ('customer_return', 'supplier_return'));--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_total_check" CHECK (CASE WHEN type::text IN ('customer_payment', 'supplier_payment', 'customer_refund', 'supplier_refund') THEN "documents"."total" > 0
        WHEN type::text IN ('cash_adjustment', 'opening_debt') THEN "documents"."total" <> 0
        ELSE "documents"."total" >= 0 END);