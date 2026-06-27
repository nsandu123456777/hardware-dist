-- Migration: Add Parts Module
-- Created: 2026-01-24
-- Description: Adds support for automotive parts inventory management

-- CreateEnum PartClassification
DO $$ BEGIN
    CREATE TYPE "PartClassification" AS ENUM ('GENUINE_OEM', 'KEY_VALUE', 'AFTERMARKET');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum PartStatus
DO $$ BEGIN
    CREATE TYPE "PartStatus" AS ENUM ('ACTIVE', 'DISCONTINUED', 'OBSOLETE');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum PartTransactionType
DO $$ BEGIN
    CREATE TYPE "PartTransactionType" AS ENUM ('SALE', 'RO_ISSUE', 'RECEIPT', 'RETURN', 'ADJUSTMENT', 'TRANSFER_IN', 'TRANSFER_OUT', 'CORE_RETURN');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum PurchaseOrderStatus
DO $$ BEGIN
    CREATE TYPE "PurchaseOrderStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'CONFIRMED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum PartTransferStatus
DO $$ BEGIN
    CREATE TYPE "PartTransferStatus" AS ENUM ('REQUESTED', 'APPROVED', 'REJECTED', 'PICKED', 'IN_TRANSIT', 'RECEIVED', 'CANCELLED');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable suppliers
CREATE TABLE IF NOT EXISTS "suppliers" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "contact_person" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "website" TEXT,
    "address" TEXT,
    "city" TEXT,
    "province" TEXT,
    "postal_code" TEXT,
    "country" TEXT DEFAULT 'ZA',
    "account_number" TEXT,
    "payment_terms" TEXT,
    "credit_limit" DECIMAL(12,2),
    "tax_number" TEXT,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable parts
CREATE TABLE IF NOT EXISTS "parts" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "compatible_models" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "part_name" TEXT NOT NULL,
    "part_number" TEXT NOT NULL,
    "oem_part_number" TEXT,
    "barcode" TEXT,
    "part_type" TEXT NOT NULL,
    "part_classification" "PartClassification" NOT NULL DEFAULT 'GENUINE_OEM',
    "description" TEXT,
    "year_from" INTEGER,
    "year_to" INTEGER,
    "engine_type" TEXT,
    "variants" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "fitment_notes" TEXT,
    "cost_price" DECIMAL(12,2),
    "retail_price" DECIMAL(12,2) NOT NULL,
    "trade_price" DECIMAL(12,2),
    "wholesale_price" DECIMAL(12,2),
    "core_charge" DECIMAL(12,2),
    "is_core_part" BOOLEAN NOT NULL DEFAULT false,
    "quantity_on_hand" INTEGER NOT NULL DEFAULT 0,
    "quantity_reserved" INTEGER NOT NULL DEFAULT 0,
    "quantity_on_order" INTEGER NOT NULL DEFAULT 0,
    "min_stock_level" INTEGER NOT NULL DEFAULT 0,
    "max_stock_level" INTEGER,
    "reorder_quantity" INTEGER,
    "auto_reorder" BOOLEAN NOT NULL DEFAULT false,
    "bin_location" TEXT,
    "weight" DECIMAL(8,3),
    "length" DECIMAL(8,2),
    "width" DECIMAL(8,2),
    "height" DECIMAL(8,2),
    "unit_of_measure" TEXT NOT NULL DEFAULT 'Each',
    "primary_supplier_id" TEXT,
    "supplier_part_number" TEXT,
    "lead_time_days" INTEGER,
    "min_order_quantity" INTEGER,
    "last_cost_update" TIMESTAMP(3),
    "supersedes_part_id" TEXT,
    "superseded_by_part_id" TEXT,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "PartStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "parts_pkey" PRIMARY KEY ("id")
);

-- CreateTable part_transactions
CREATE TABLE IF NOT EXISTS "part_transactions" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "part_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "transaction_type" "PartTransactionType" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_cost" DECIMAL(12,2),
    "total_cost" DECIMAL(12,2),
    "reference_type" TEXT,
    "reference_id" TEXT,
    "balance_after" INTEGER NOT NULL,
    "notes" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "part_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable purchase_orders
CREATE TABLE IF NOT EXISTS "purchase_orders" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "supplier_id" TEXT NOT NULL,
    "po_number" TEXT NOT NULL,
    "status" "PurchaseOrderStatus" NOT NULL DEFAULT 'DRAFT',
    "total_amount" DECIMAL(12,2) NOT NULL,
    "notes" TEXT,
    "ordered_at" TIMESTAMP(3),
    "expected_at" TIMESTAMP(3),
    "received_at" TIMESTAMP(3),
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable purchase_order_items
CREATE TABLE IF NOT EXISTS "purchase_order_items" (
    "id" TEXT NOT NULL,
    "purchase_order_id" TEXT NOT NULL,
    "part_id" TEXT NOT NULL,
    "quantity_ordered" INTEGER NOT NULL,
    "quantity_received" INTEGER NOT NULL DEFAULT 0,
    "unit_cost" DECIMAL(12,2) NOT NULL,
    "total_cost" DECIMAL(12,2) NOT NULL,
    "notes" TEXT,

    CONSTRAINT "purchase_order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable part_transfers
CREATE TABLE IF NOT EXISTS "part_transfers" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "from_branch_id" TEXT NOT NULL,
    "to_branch_id" TEXT NOT NULL,
    "transfer_number" TEXT NOT NULL,
    "status" "PartTransferStatus" NOT NULL DEFAULT 'REQUESTED',
    "reason" TEXT,
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approved_at" TIMESTAMP(3),
    "shipped_at" TIMESTAMP(3),
    "received_at" TIMESTAMP(3),
    "approved_by" TEXT,
    "received_by" TEXT,
    "notes" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "part_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable part_transfer_items
CREATE TABLE IF NOT EXISTS "part_transfer_items" (
    "id" TEXT NOT NULL,
    "part_transfer_id" TEXT NOT NULL,
    "part_id" TEXT NOT NULL,
    "quantity_requested" INTEGER NOT NULL,
    "quantity_shipped" INTEGER NOT NULL DEFAULT 0,
    "quantity_received" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,

    CONSTRAINT "part_transfer_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable part_invoices
CREATE TABLE IF NOT EXISTS "part_invoices" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "invoice_number" TEXT NOT NULL,
    "customer_id" TEXT,
    "customer_name" TEXT,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "tax_amount" DECIMAL(12,2) NOT NULL,
    "total" DECIMAL(12,2) NOT NULL,
    "payment_method" TEXT,
    "paid_at" TIMESTAMP(3),
    "notes" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "part_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable part_invoice_items
CREATE TABLE IF NOT EXISTS "part_invoice_items" (
    "id" TEXT NOT NULL,
    "part_invoice_id" TEXT NOT NULL,
    "part_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price" DECIMAL(12,2) NOT NULL,
    "total_price" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "part_invoice_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable stock_counts
CREATE TABLE IF NOT EXISTS "stock_counts" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "count_number" TEXT NOT NULL,
    "count_type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    "part_types" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "bin_locations" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "items_counted" INTEGER NOT NULL DEFAULT 0,
    "variances_found" INTEGER NOT NULL DEFAULT 0,
    "variance_value" DECIMAL(12,2),
    "completed_at" TIMESTAMP(3),
    "completed_by" TEXT,
    "approved_at" TIMESTAMP(3),
    "approved_by" TEXT,
    "notes" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_counts_pkey" PRIMARY KEY ("id")
);

-- CreateTable stock_count_items
CREATE TABLE IF NOT EXISTS "stock_count_items" (
    "id" TEXT NOT NULL,
    "stock_count_id" TEXT NOT NULL,
    "part_id" TEXT NOT NULL,
    "system_quantity" INTEGER NOT NULL,
    "counted_quantity" INTEGER,
    "variance" INTEGER,
    "reason" TEXT,
    "counted_by" TEXT,
    "counted_at" TIMESTAMP(3),

    CONSTRAINT "stock_count_items_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey suppliers
DO $$ BEGIN
    ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey parts
DO $$ BEGIN
    ALTER TABLE "parts" ADD CONSTRAINT "parts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "parts" ADD CONSTRAINT "parts_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "parts" ADD CONSTRAINT "parts_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "parts" ADD CONSTRAINT "parts_primary_supplier_id_fkey" FOREIGN KEY ("primary_supplier_id") REFERENCES "suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "parts" ADD CONSTRAINT "parts_supersedes_part_id_fkey" FOREIGN KEY ("supersedes_part_id") REFERENCES "parts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey part_transactions
DO $$ BEGIN
    ALTER TABLE "part_transactions" ADD CONSTRAINT "part_transactions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "part_transactions" ADD CONSTRAINT "part_transactions_part_id_fkey" FOREIGN KEY ("part_id") REFERENCES "parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "part_transactions" ADD CONSTRAINT "part_transactions_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "part_transactions" ADD CONSTRAINT "part_transactions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey purchase_orders
DO $$ BEGIN
    ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey purchase_order_items
DO $$ BEGIN
    ALTER TABLE "purchase_order_items" ADD CONSTRAINT "purchase_order_items_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "purchase_order_items" ADD CONSTRAINT "purchase_order_items_part_id_fkey" FOREIGN KEY ("part_id") REFERENCES "parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey part_transfers
DO $$ BEGIN
    ALTER TABLE "part_transfers" ADD CONSTRAINT "part_transfers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "part_transfers" ADD CONSTRAINT "part_transfers_from_branch_id_fkey" FOREIGN KEY ("from_branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "part_transfers" ADD CONSTRAINT "part_transfers_to_branch_id_fkey" FOREIGN KEY ("to_branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "part_transfers" ADD CONSTRAINT "part_transfers_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "part_transfers" ADD CONSTRAINT "part_transfers_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "part_transfers" ADD CONSTRAINT "part_transfers_received_by_fkey" FOREIGN KEY ("received_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey part_transfer_items
DO $$ BEGIN
    ALTER TABLE "part_transfer_items" ADD CONSTRAINT "part_transfer_items_part_transfer_id_fkey" FOREIGN KEY ("part_transfer_id") REFERENCES "part_transfers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "part_transfer_items" ADD CONSTRAINT "part_transfer_items_part_id_fkey" FOREIGN KEY ("part_id") REFERENCES "parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey part_invoices
DO $$ BEGIN
    ALTER TABLE "part_invoices" ADD CONSTRAINT "part_invoices_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "part_invoices" ADD CONSTRAINT "part_invoices_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "part_invoices" ADD CONSTRAINT "part_invoices_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "part_invoices" ADD CONSTRAINT "part_invoices_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey part_invoice_items
DO $$ BEGIN
    ALTER TABLE "part_invoice_items" ADD CONSTRAINT "part_invoice_items_part_invoice_id_fkey" FOREIGN KEY ("part_invoice_id") REFERENCES "part_invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "part_invoice_items" ADD CONSTRAINT "part_invoice_items_part_id_fkey" FOREIGN KEY ("part_id") REFERENCES "parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey stock_counts
DO $$ BEGIN
    ALTER TABLE "stock_counts" ADD CONSTRAINT "stock_counts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "stock_counts" ADD CONSTRAINT "stock_counts_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "stock_counts" ADD CONSTRAINT "stock_counts_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "stock_counts" ADD CONSTRAINT "stock_counts_completed_by_fkey" FOREIGN KEY ("completed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "stock_counts" ADD CONSTRAINT "stock_counts_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey stock_count_items
DO $$ BEGIN
    ALTER TABLE "stock_count_items" ADD CONSTRAINT "stock_count_items_stock_count_id_fkey" FOREIGN KEY ("stock_count_id") REFERENCES "stock_counts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "stock_count_items" ADD CONSTRAINT "stock_count_items_part_id_fkey" FOREIGN KEY ("part_id") REFERENCES "parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "stock_count_items" ADD CONSTRAINT "stock_count_items_counted_by_fkey" FOREIGN KEY ("counted_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateIndex suppliers
CREATE UNIQUE INDEX IF NOT EXISTS "suppliers_tenant_id_code_key" ON "suppliers"("tenant_id", "code") WHERE "code" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "suppliers_tenant_id_idx" ON "suppliers"("tenant_id");
CREATE INDEX IF NOT EXISTS "suppliers_tenant_id_name_idx" ON "suppliers"("tenant_id", "name");

-- CreateIndex parts
CREATE UNIQUE INDEX IF NOT EXISTS "parts_tenant_id_part_number_key" ON "parts"("tenant_id", "part_number");
CREATE INDEX IF NOT EXISTS "parts_tenant_id_branch_id_idx" ON "parts"("tenant_id", "branch_id");
CREATE INDEX IF NOT EXISTS "parts_brand_idx" ON "parts"("brand");
CREATE INDEX IF NOT EXISTS "parts_part_type_idx" ON "parts"("part_type");
CREATE INDEX IF NOT EXISTS "parts_bin_location_idx" ON "parts"("bin_location");
CREATE INDEX IF NOT EXISTS "parts_status_idx" ON "parts"("status");

-- CreateIndex part_transactions
CREATE INDEX IF NOT EXISTS "part_transactions_tenant_id_part_id_idx" ON "part_transactions"("tenant_id", "part_id");
CREATE INDEX IF NOT EXISTS "part_transactions_transaction_type_idx" ON "part_transactions"("transaction_type");
CREATE INDEX IF NOT EXISTS "part_transactions_created_at_idx" ON "part_transactions"("created_at");

-- CreateIndex purchase_orders
CREATE UNIQUE INDEX IF NOT EXISTS "purchase_orders_tenant_id_po_number_key" ON "purchase_orders"("tenant_id", "po_number");
CREATE INDEX IF NOT EXISTS "purchase_orders_tenant_id_branch_id_idx" ON "purchase_orders"("tenant_id", "branch_id");
CREATE INDEX IF NOT EXISTS "purchase_orders_status_idx" ON "purchase_orders"("status");

-- CreateIndex purchase_order_items
CREATE INDEX IF NOT EXISTS "purchase_order_items_purchase_order_id_idx" ON "purchase_order_items"("purchase_order_id");
CREATE INDEX IF NOT EXISTS "purchase_order_items_part_id_idx" ON "purchase_order_items"("part_id");

-- CreateIndex part_transfers
CREATE UNIQUE INDEX IF NOT EXISTS "part_transfers_tenant_id_transfer_number_key" ON "part_transfers"("tenant_id", "transfer_number");
CREATE INDEX IF NOT EXISTS "part_transfers_tenant_id_idx" ON "part_transfers"("tenant_id");
CREATE INDEX IF NOT EXISTS "part_transfers_status_idx" ON "part_transfers"("status");

-- CreateIndex part_transfer_items
CREATE INDEX IF NOT EXISTS "part_transfer_items_part_transfer_id_idx" ON "part_transfer_items"("part_transfer_id");
CREATE INDEX IF NOT EXISTS "part_transfer_items_part_id_idx" ON "part_transfer_items"("part_id");

-- CreateIndex part_invoices
CREATE UNIQUE INDEX IF NOT EXISTS "part_invoices_tenant_id_invoice_number_key" ON "part_invoices"("tenant_id", "invoice_number");
CREATE INDEX IF NOT EXISTS "part_invoices_tenant_id_branch_id_idx" ON "part_invoices"("tenant_id", "branch_id");

-- CreateIndex part_invoice_items
CREATE INDEX IF NOT EXISTS "part_invoice_items_part_invoice_id_idx" ON "part_invoice_items"("part_invoice_id");
CREATE INDEX IF NOT EXISTS "part_invoice_items_part_id_idx" ON "part_invoice_items"("part_id");

-- CreateIndex stock_counts
CREATE UNIQUE INDEX IF NOT EXISTS "stock_counts_tenant_id_count_number_key" ON "stock_counts"("tenant_id", "count_number");
CREATE INDEX IF NOT EXISTS "stock_counts_tenant_id_branch_id_idx" ON "stock_counts"("tenant_id", "branch_id");

-- CreateIndex stock_count_items
CREATE INDEX IF NOT EXISTS "stock_count_items_stock_count_id_idx" ON "stock_count_items"("stock_count_id");
CREATE INDEX IF NOT EXISTS "stock_count_items_part_id_idx" ON "stock_count_items"("part_id");
