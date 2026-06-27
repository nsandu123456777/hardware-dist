-- AlterTable
ALTER TABLE "deals" ADD COLUMN "product_quantity" DECIMAL(15,2);
ALTER TABLE "deals" ADD COLUMN "product_variable_values" JSONB;
ALTER TABLE "deals" ADD COLUMN "product_calculation" JSONB;
