-- CreateTable: AutomotiveDepartment
-- Standard dealership departments (system-defined, not user-editable)
CREATE TABLE "automotive_departments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "is_system" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "automotive_departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable: AutomotivePosition
-- Standard dealership job positions (system-defined, not user-editable)
CREATE TABLE "automotive_positions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "department_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "level" INTEGER NOT NULL DEFAULT 0,
    "is_system" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "automotive_positions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "automotive_departments_code_key" ON "automotive_departments"("code");

-- CreateIndex
CREATE UNIQUE INDEX "automotive_positions_code_key" ON "automotive_positions"("code");

-- CreateIndex
CREATE INDEX "automotive_positions_department_id_idx" ON "automotive_positions"("department_id");

-- CreateIndex
CREATE INDEX "automotive_positions_level_idx" ON "automotive_positions"("level");

-- AddForeignKey
ALTER TABLE "automotive_positions" ADD CONSTRAINT "automotive_positions_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "automotive_departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================================
-- SEED DATA: Standard Dealership Departments and Positions
-- ============================================================

-- Insert Departments
INSERT INTO "automotive_departments" ("id", "code", "name", "description", "order", "is_system") VALUES
    ('d0000000-0000-0000-0000-000000000001', 'SALES_NEW', 'New Vehicle Sales', 'New vehicle sales department', 1, true),
    ('d0000000-0000-0000-0000-000000000002', 'SALES_USED', 'Pre-Owned Sales', 'Used/pre-owned vehicle sales department', 2, true),
    ('d0000000-0000-0000-0000-000000000003', 'FI', 'Finance & Insurance', 'F&I department handling financing and insurance products', 3, true),
    ('d0000000-0000-0000-0000-000000000004', 'SERVICE', 'Service', 'Vehicle service and repair department', 4, true),
    ('d0000000-0000-0000-0000-000000000005', 'PARTS', 'Parts', 'Parts sales and inventory department', 5, true),
    ('d0000000-0000-0000-0000-000000000006', 'BDC', 'Business Development', 'Business Development Center - lead handling and appointment setting', 6, true),
    ('d0000000-0000-0000-0000-000000000007', 'ADMIN', 'Administration', 'Administrative and back-office functions', 7, true);

-- Insert Positions for SALES_NEW
INSERT INTO "automotive_positions" ("id", "department_id", "code", "name", "description", "level", "order", "is_system") VALUES
    ('p0000000-0000-0000-0001-000000000001', 'd0000000-0000-0000-0000-000000000001', 'SALES_CONSULTANT_NEW', 'Sales Consultant (New)', 'New vehicle sales consultant', 0, 1, true),
    ('p0000000-0000-0000-0001-000000000002', 'd0000000-0000-0000-0000-000000000001', 'SENIOR_SALES_NEW', 'Senior Sales Consultant (New)', 'Experienced new vehicle sales consultant', 1, 2, true),
    ('p0000000-0000-0000-0001-000000000003', 'd0000000-0000-0000-0000-000000000001', 'SALES_MANAGER_NEW', 'Sales Manager (New)', 'New vehicle sales manager', 2, 3, true);

-- Insert Positions for SALES_USED
INSERT INTO "automotive_positions" ("id", "department_id", "code", "name", "description", "level", "order", "is_system") VALUES
    ('p0000000-0000-0000-0002-000000000001', 'd0000000-0000-0000-0000-000000000002', 'SALES_CONSULTANT_USED', 'Sales Consultant (Pre-Owned)', 'Pre-owned vehicle sales consultant', 0, 1, true),
    ('p0000000-0000-0000-0002-000000000002', 'd0000000-0000-0000-0000-000000000002', 'SENIOR_SALES_USED', 'Senior Sales Consultant (Pre-Owned)', 'Experienced pre-owned vehicle sales consultant', 1, 2, true),
    ('p0000000-0000-0000-0002-000000000003', 'd0000000-0000-0000-0000-000000000002', 'SALES_MANAGER_USED', 'Sales Manager (Pre-Owned)', 'Pre-owned vehicle sales manager', 2, 3, true);

-- Insert Positions for FI
INSERT INTO "automotive_positions" ("id", "department_id", "code", "name", "description", "level", "order", "is_system") VALUES
    ('p0000000-0000-0000-0003-000000000001', 'd0000000-0000-0000-0000-000000000003', 'FI_SPECIALIST', 'F&I Specialist', 'Finance and insurance specialist', 0, 1, true),
    ('p0000000-0000-0000-0003-000000000002', 'd0000000-0000-0000-0000-000000000003', 'FI_MANAGER', 'F&I Manager', 'Finance and insurance manager', 2, 2, true),
    ('p0000000-0000-0000-0003-000000000003', 'd0000000-0000-0000-0000-000000000003', 'FI_DIRECTOR', 'F&I Director', 'Finance and insurance director', 3, 3, true);

-- Insert Positions for SERVICE
INSERT INTO "automotive_positions" ("id", "department_id", "code", "name", "description", "level", "order", "is_system") VALUES
    ('p0000000-0000-0000-0004-000000000001', 'd0000000-0000-0000-0000-000000000004', 'SERVICE_ADVISOR', 'Service Advisor', 'Customer-facing service advisor', 0, 1, true),
    ('p0000000-0000-0000-0004-000000000002', 'd0000000-0000-0000-0000-000000000004', 'SENIOR_SERVICE_ADVISOR', 'Senior Service Advisor', 'Experienced service advisor', 1, 2, true),
    ('p0000000-0000-0000-0004-000000000003', 'd0000000-0000-0000-0000-000000000004', 'SERVICE_MANAGER', 'Service Manager', 'Service department manager', 2, 3, true),
    ('p0000000-0000-0000-0004-000000000004', 'd0000000-0000-0000-0000-000000000004', 'TECHNICIAN', 'Technician', 'Vehicle technician/mechanic', 0, 4, true),
    ('p0000000-0000-0000-0004-000000000005', 'd0000000-0000-0000-0000-000000000004', 'MASTER_TECHNICIAN', 'Master Technician', 'Certified master technician', 1, 5, true),
    ('p0000000-0000-0000-0004-000000000006', 'd0000000-0000-0000-0000-000000000004', 'WORKSHOP_FOREMAN', 'Workshop Foreman', 'Workshop supervisor', 2, 6, true);

-- Insert Positions for PARTS
INSERT INTO "automotive_positions" ("id", "department_id", "code", "name", "description", "level", "order", "is_system") VALUES
    ('p0000000-0000-0000-0005-000000000001', 'd0000000-0000-0000-0000-000000000005', 'PARTS_ADVISOR', 'Parts Advisor', 'Parts counter sales advisor', 0, 1, true),
    ('p0000000-0000-0000-0005-000000000002', 'd0000000-0000-0000-0000-000000000005', 'PARTS_SPECIALIST', 'Parts Specialist', 'Specialized parts advisor', 1, 2, true),
    ('p0000000-0000-0000-0005-000000000003', 'd0000000-0000-0000-0000-000000000005', 'PARTS_MANAGER', 'Parts Manager', 'Parts department manager', 2, 3, true);

-- Insert Positions for BDC
INSERT INTO "automotive_positions" ("id", "department_id", "code", "name", "description", "level", "order", "is_system") VALUES
    ('p0000000-0000-0000-0006-000000000001', 'd0000000-0000-0000-0000-000000000006', 'BDC_AGENT', 'BDC Agent', 'Business development center agent', 0, 1, true),
    ('p0000000-0000-0000-0006-000000000002', 'd0000000-0000-0000-0000-000000000006', 'BDC_SUPERVISOR', 'BDC Supervisor', 'BDC team supervisor', 1, 2, true),
    ('p0000000-0000-0000-0006-000000000003', 'd0000000-0000-0000-0000-000000000006', 'BDC_MANAGER', 'BDC Manager', 'BDC department manager', 2, 3, true);

-- Insert Positions for ADMIN
INSERT INTO "automotive_positions" ("id", "department_id", "code", "name", "description", "level", "order", "is_system") VALUES
    ('p0000000-0000-0000-0007-000000000001', 'd0000000-0000-0000-0000-000000000007', 'RECEPTIONIST', 'Receptionist', 'Front desk receptionist', 0, 1, true),
    ('p0000000-0000-0000-0007-000000000002', 'd0000000-0000-0000-0000-000000000007', 'ADMIN_ASSISTANT', 'Administrative Assistant', 'Administrative support staff', 0, 2, true),
    ('p0000000-0000-0000-0007-000000000003', 'd0000000-0000-0000-0000-000000000007', 'OFFICE_MANAGER', 'Office Manager', 'Office/administrative manager', 2, 3, true),
    ('p0000000-0000-0000-0007-000000000004', 'd0000000-0000-0000-0000-000000000007', 'GENERAL_MANAGER', 'General Manager', 'Dealership general manager', 3, 4, true),
    ('p0000000-0000-0000-0007-000000000005', 'd0000000-0000-0000-0000-000000000007', 'DEALER_PRINCIPAL', 'Dealer Principal', 'Dealership owner/principal', 3, 5, true);

-- ============================================================
-- MIGRATE EXISTING BranchStaff DATA
-- ============================================================

-- Add position_id column (nullable initially for migration)
ALTER TABLE "branch_staff" ADD COLUMN "position_id" UUID;

-- Map existing branchRole text to position IDs where possible
-- Default unmapped staff to ADMIN_ASSISTANT
UPDATE "branch_staff" SET "position_id" =
    CASE
        WHEN LOWER("branch_role") LIKE '%sales manager%' AND LOWER("branch_role") LIKE '%new%' THEN 'p0000000-0000-0000-0001-000000000003'::uuid
        WHEN LOWER("branch_role") LIKE '%sales manager%' AND LOWER("branch_role") LIKE '%used%' THEN 'p0000000-0000-0000-0002-000000000003'::uuid
        WHEN LOWER("branch_role") LIKE '%sales manager%' AND LOWER("branch_role") LIKE '%pre%' THEN 'p0000000-0000-0000-0002-000000000003'::uuid
        WHEN LOWER("branch_role") LIKE '%sales manager%' THEN 'p0000000-0000-0000-0001-000000000003'::uuid
        WHEN LOWER("branch_role") LIKE '%sales consultant%' AND LOWER("branch_role") LIKE '%new%' THEN 'p0000000-0000-0000-0001-000000000001'::uuid
        WHEN LOWER("branch_role") LIKE '%sales consultant%' AND LOWER("branch_role") LIKE '%used%' THEN 'p0000000-0000-0000-0002-000000000001'::uuid
        WHEN LOWER("branch_role") LIKE '%sales consultant%' AND LOWER("branch_role") LIKE '%pre%' THEN 'p0000000-0000-0000-0002-000000000001'::uuid
        WHEN LOWER("branch_role") LIKE '%sales consultant%' THEN 'p0000000-0000-0000-0001-000000000001'::uuid
        WHEN LOWER("branch_role") LIKE '%sales rep%' THEN 'p0000000-0000-0000-0001-000000000001'::uuid
        WHEN LOWER("branch_role") LIKE '%service manager%' THEN 'p0000000-0000-0000-0004-000000000003'::uuid
        WHEN LOWER("branch_role") LIKE '%service advisor%' THEN 'p0000000-0000-0000-0004-000000000001'::uuid
        WHEN LOWER("branch_role") LIKE '%technician%' THEN 'p0000000-0000-0000-0004-000000000004'::uuid
        WHEN LOWER("branch_role") LIKE '%mechanic%' THEN 'p0000000-0000-0000-0004-000000000004'::uuid
        WHEN LOWER("branch_role") LIKE '%parts manager%' THEN 'p0000000-0000-0000-0005-000000000003'::uuid
        WHEN LOWER("branch_role") LIKE '%parts advisor%' THEN 'p0000000-0000-0000-0005-000000000001'::uuid
        WHEN LOWER("branch_role") LIKE '%parts%' THEN 'p0000000-0000-0000-0005-000000000001'::uuid
        WHEN LOWER("branch_role") LIKE '%f&i%' OR LOWER("branch_role") LIKE '%fi %' OR LOWER("branch_role") LIKE '%finance%' THEN 'p0000000-0000-0000-0003-000000000002'::uuid
        WHEN LOWER("branch_role") LIKE '%bdc%' THEN 'p0000000-0000-0000-0006-000000000001'::uuid
        WHEN LOWER("branch_role") LIKE '%general manager%' OR LOWER("branch_role") = 'gm' THEN 'p0000000-0000-0000-0007-000000000004'::uuid
        WHEN LOWER("branch_role") LIKE '%dealer principal%' OR LOWER("branch_role") = 'dp' THEN 'p0000000-0000-0000-0007-000000000005'::uuid
        WHEN LOWER("branch_role") LIKE '%receptionist%' THEN 'p0000000-0000-0000-0007-000000000001'::uuid
        WHEN LOWER("branch_role") LIKE '%admin%' THEN 'p0000000-0000-0000-0007-000000000002'::uuid
        ELSE 'p0000000-0000-0000-0007-000000000002'::uuid -- Default to Admin Assistant
    END
WHERE "position_id" IS NULL;

-- For any remaining NULL (shouldn't be any), set to Admin Assistant
UPDATE "branch_staff" SET "position_id" = 'p0000000-0000-0000-0007-000000000002'::uuid WHERE "position_id" IS NULL;

-- Make position_id NOT NULL
ALTER TABLE "branch_staff" ALTER COLUMN "position_id" SET NOT NULL;

-- Add foreign key constraint
ALTER TABLE "branch_staff" ADD CONSTRAINT "branch_staff_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "automotive_positions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Add index for position_id
CREATE INDEX "branch_staff_position_id_idx" ON "branch_staff"("position_id");

-- Drop the old branch_role column (keeping data migrated)
ALTER TABLE "branch_staff" DROP COLUMN "branch_role";
