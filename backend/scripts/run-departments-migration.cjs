/**
 * Migration script: Add AutomotiveDepartments and AutomotivePositions
 *
 * This creates the standardized dealership department and position structure
 * and migrates existing BranchStaff.branchRole to the new positionId FK.
 */

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// Generate deterministic UUIDs for departments
const DEPT_IDS = {
  SALES_NEW: '10000000-0001-4000-8000-000000000001',
  SALES_USED: '10000000-0001-4000-8000-000000000002',
  FI: '10000000-0001-4000-8000-000000000003',
  SERVICE: '10000000-0001-4000-8000-000000000004',
  PARTS: '10000000-0001-4000-8000-000000000005',
  BDC: '10000000-0001-4000-8000-000000000006',
  ADMIN: '10000000-0001-4000-8000-000000000007',
};

// Generate deterministic UUIDs for positions
const POS_IDS = {
  // SALES_NEW
  SALES_CONSULTANT_NEW: '20000000-0001-4000-8000-000000000001',
  SENIOR_SALES_NEW: '20000000-0001-4000-8000-000000000002',
  SALES_MANAGER_NEW: '20000000-0001-4000-8000-000000000003',
  // SALES_USED
  SALES_CONSULTANT_USED: '20000000-0002-4000-8000-000000000001',
  SENIOR_SALES_USED: '20000000-0002-4000-8000-000000000002',
  SALES_MANAGER_USED: '20000000-0002-4000-8000-000000000003',
  // FI
  FI_SPECIALIST: '20000000-0003-4000-8000-000000000001',
  FI_MANAGER: '20000000-0003-4000-8000-000000000002',
  FI_DIRECTOR: '20000000-0003-4000-8000-000000000003',
  // SERVICE
  SERVICE_ADVISOR: '20000000-0004-4000-8000-000000000001',
  SENIOR_SERVICE_ADVISOR: '20000000-0004-4000-8000-000000000002',
  SERVICE_MANAGER: '20000000-0004-4000-8000-000000000003',
  TECHNICIAN: '20000000-0004-4000-8000-000000000004',
  MASTER_TECHNICIAN: '20000000-0004-4000-8000-000000000005',
  WORKSHOP_FOREMAN: '20000000-0004-4000-8000-000000000006',
  // PARTS
  PARTS_ADVISOR: '20000000-0005-4000-8000-000000000001',
  PARTS_SPECIALIST: '20000000-0005-4000-8000-000000000002',
  PARTS_MANAGER: '20000000-0005-4000-8000-000000000003',
  // BDC
  BDC_AGENT: '20000000-0006-4000-8000-000000000001',
  BDC_SUPERVISOR: '20000000-0006-4000-8000-000000000002',
  BDC_MANAGER: '20000000-0006-4000-8000-000000000003',
  // ADMIN
  RECEPTIONIST: '20000000-0007-4000-8000-000000000001',
  ADMIN_ASSISTANT: '20000000-0007-4000-8000-000000000002',
  OFFICE_MANAGER: '20000000-0007-4000-8000-000000000003',
  GENERAL_MANAGER: '20000000-0007-4000-8000-000000000004',
  DEALER_PRINCIPAL: '20000000-0007-4000-8000-000000000005',
};

async function main() {
  console.log('Starting automotive departments and positions migration...');

  // Step 1: Create departments table
  console.log('Creating automotive_departments table...');
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "automotive_departments" (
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
  `);

  // Add unique constraint if not exists
  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'automotive_departments_code_key') THEN
        ALTER TABLE "automotive_departments" ADD CONSTRAINT "automotive_departments_code_key" UNIQUE ("code");
      END IF;
    END $$;
  `);

  // Step 2: Create positions table
  console.log('Creating automotive_positions table...');
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "automotive_positions" (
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
  `);

  // Add constraints if not exist
  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'automotive_positions_code_key') THEN
        ALTER TABLE "automotive_positions" ADD CONSTRAINT "automotive_positions_code_key" UNIQUE ("code");
      END IF;
    END $$;
  `);

  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'automotive_positions_department_id_idx') THEN
        CREATE INDEX "automotive_positions_department_id_idx" ON "automotive_positions"("department_id");
      END IF;
    END $$;
  `);

  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'automotive_positions_level_idx') THEN
        CREATE INDEX "automotive_positions_level_idx" ON "automotive_positions"("level");
      END IF;
    END $$;
  `);

  // Add FK if not exists
  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'automotive_positions_department_id_fkey') THEN
        ALTER TABLE "automotive_positions" ADD CONSTRAINT "automotive_positions_department_id_fkey"
        FOREIGN KEY ("department_id") REFERENCES "automotive_departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
      END IF;
    END $$;
  `);

  // Step 3: Delete existing data and re-seed (to ensure consistent IDs)
  console.log('Clearing and re-seeding departments and positions...');

  // Drop FK temporarily to allow clean reset
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "automotive_positions" DROP CONSTRAINT IF EXISTS "automotive_positions_department_id_fkey";
  `);

  await prisma.$executeRawUnsafe(`TRUNCATE TABLE "automotive_positions" CASCADE;`);
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE "automotive_departments" CASCADE;`);

  // Re-add FK
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "automotive_positions" ADD CONSTRAINT "automotive_positions_department_id_fkey"
    FOREIGN KEY ("department_id") REFERENCES "automotive_departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  `);

  // Seed departments
  console.log('Seeding departments...');
  const departments = [
    { id: DEPT_IDS.SALES_NEW, code: 'SALES_NEW', name: 'New Vehicle Sales', description: 'New vehicle sales department', order: 1 },
    { id: DEPT_IDS.SALES_USED, code: 'SALES_USED', name: 'Pre-Owned Sales', description: 'Used/pre-owned vehicle sales department', order: 2 },
    { id: DEPT_IDS.FI, code: 'FI', name: 'Finance & Insurance', description: 'F&I department handling financing and insurance products', order: 3 },
    { id: DEPT_IDS.SERVICE, code: 'SERVICE', name: 'Service', description: 'Vehicle service and repair department', order: 4 },
    { id: DEPT_IDS.PARTS, code: 'PARTS', name: 'Parts', description: 'Parts sales and inventory department', order: 5 },
    { id: DEPT_IDS.BDC, code: 'BDC', name: 'Business Development', description: 'Business Development Center - lead handling and appointment setting', order: 6 },
    { id: DEPT_IDS.ADMIN, code: 'ADMIN', name: 'Administration', description: 'Administrative and back-office functions', order: 7 },
  ];

  for (const dept of departments) {
    await prisma.$executeRawUnsafe(`
      INSERT INTO "automotive_departments" ("id", "code", "name", "description", "order", "is_system")
      VALUES ('${dept.id}', '${dept.code}', '${dept.name}', '${dept.description}', ${dept.order}, true);
    `);
  }

  // Step 4: Seed positions
  console.log('Seeding positions...');
  const positions = [
    // SALES_NEW
    { id: POS_IDS.SALES_CONSULTANT_NEW, deptId: DEPT_IDS.SALES_NEW, code: 'SALES_CONSULTANT_NEW', name: 'Sales Consultant (New)', description: 'New vehicle sales consultant', level: 0, order: 1 },
    { id: POS_IDS.SENIOR_SALES_NEW, deptId: DEPT_IDS.SALES_NEW, code: 'SENIOR_SALES_NEW', name: 'Senior Sales Consultant (New)', description: 'Experienced new vehicle sales consultant', level: 1, order: 2 },
    { id: POS_IDS.SALES_MANAGER_NEW, deptId: DEPT_IDS.SALES_NEW, code: 'SALES_MANAGER_NEW', name: 'Sales Manager (New)', description: 'New vehicle sales manager', level: 2, order: 3 },
    // SALES_USED
    { id: POS_IDS.SALES_CONSULTANT_USED, deptId: DEPT_IDS.SALES_USED, code: 'SALES_CONSULTANT_USED', name: 'Sales Consultant (Pre-Owned)', description: 'Pre-owned vehicle sales consultant', level: 0, order: 1 },
    { id: POS_IDS.SENIOR_SALES_USED, deptId: DEPT_IDS.SALES_USED, code: 'SENIOR_SALES_USED', name: 'Senior Sales Consultant (Pre-Owned)', description: 'Experienced pre-owned vehicle sales consultant', level: 1, order: 2 },
    { id: POS_IDS.SALES_MANAGER_USED, deptId: DEPT_IDS.SALES_USED, code: 'SALES_MANAGER_USED', name: 'Sales Manager (Pre-Owned)', description: 'Pre-owned vehicle sales manager', level: 2, order: 3 },
    // FI
    { id: POS_IDS.FI_SPECIALIST, deptId: DEPT_IDS.FI, code: 'FI_SPECIALIST', name: 'F&I Specialist', description: 'Finance and insurance specialist', level: 0, order: 1 },
    { id: POS_IDS.FI_MANAGER, deptId: DEPT_IDS.FI, code: 'FI_MANAGER', name: 'F&I Manager', description: 'Finance and insurance manager', level: 2, order: 2 },
    { id: POS_IDS.FI_DIRECTOR, deptId: DEPT_IDS.FI, code: 'FI_DIRECTOR', name: 'F&I Director', description: 'Finance and insurance director', level: 3, order: 3 },
    // SERVICE
    { id: POS_IDS.SERVICE_ADVISOR, deptId: DEPT_IDS.SERVICE, code: 'SERVICE_ADVISOR', name: 'Service Advisor', description: 'Customer-facing service advisor', level: 0, order: 1 },
    { id: POS_IDS.SENIOR_SERVICE_ADVISOR, deptId: DEPT_IDS.SERVICE, code: 'SENIOR_SERVICE_ADVISOR', name: 'Senior Service Advisor', description: 'Experienced service advisor', level: 1, order: 2 },
    { id: POS_IDS.SERVICE_MANAGER, deptId: DEPT_IDS.SERVICE, code: 'SERVICE_MANAGER', name: 'Service Manager', description: 'Service department manager', level: 2, order: 3 },
    { id: POS_IDS.TECHNICIAN, deptId: DEPT_IDS.SERVICE, code: 'TECHNICIAN', name: 'Technician', description: 'Vehicle technician/mechanic', level: 0, order: 4 },
    { id: POS_IDS.MASTER_TECHNICIAN, deptId: DEPT_IDS.SERVICE, code: 'MASTER_TECHNICIAN', name: 'Master Technician', description: 'Certified master technician', level: 1, order: 5 },
    { id: POS_IDS.WORKSHOP_FOREMAN, deptId: DEPT_IDS.SERVICE, code: 'WORKSHOP_FOREMAN', name: 'Workshop Foreman', description: 'Workshop supervisor', level: 2, order: 6 },
    // PARTS
    { id: POS_IDS.PARTS_ADVISOR, deptId: DEPT_IDS.PARTS, code: 'PARTS_ADVISOR', name: 'Parts Advisor', description: 'Parts counter sales advisor', level: 0, order: 1 },
    { id: POS_IDS.PARTS_SPECIALIST, deptId: DEPT_IDS.PARTS, code: 'PARTS_SPECIALIST', name: 'Parts Specialist', description: 'Specialized parts advisor', level: 1, order: 2 },
    { id: POS_IDS.PARTS_MANAGER, deptId: DEPT_IDS.PARTS, code: 'PARTS_MANAGER', name: 'Parts Manager', description: 'Parts department manager', level: 2, order: 3 },
    // BDC
    { id: POS_IDS.BDC_AGENT, deptId: DEPT_IDS.BDC, code: 'BDC_AGENT', name: 'BDC Agent', description: 'Business development center agent', level: 0, order: 1 },
    { id: POS_IDS.BDC_SUPERVISOR, deptId: DEPT_IDS.BDC, code: 'BDC_SUPERVISOR', name: 'BDC Supervisor', description: 'BDC team supervisor', level: 1, order: 2 },
    { id: POS_IDS.BDC_MANAGER, deptId: DEPT_IDS.BDC, code: 'BDC_MANAGER', name: 'BDC Manager', description: 'BDC department manager', level: 2, order: 3 },
    // ADMIN
    { id: POS_IDS.RECEPTIONIST, deptId: DEPT_IDS.ADMIN, code: 'RECEPTIONIST', name: 'Receptionist', description: 'Front desk receptionist', level: 0, order: 1 },
    { id: POS_IDS.ADMIN_ASSISTANT, deptId: DEPT_IDS.ADMIN, code: 'ADMIN_ASSISTANT', name: 'Administrative Assistant', description: 'Administrative support staff', level: 0, order: 2 },
    { id: POS_IDS.OFFICE_MANAGER, deptId: DEPT_IDS.ADMIN, code: 'OFFICE_MANAGER', name: 'Office Manager', description: 'Office/administrative manager', level: 2, order: 3 },
    { id: POS_IDS.GENERAL_MANAGER, deptId: DEPT_IDS.ADMIN, code: 'GENERAL_MANAGER', name: 'General Manager', description: 'Dealership general manager', level: 3, order: 4 },
    { id: POS_IDS.DEALER_PRINCIPAL, deptId: DEPT_IDS.ADMIN, code: 'DEALER_PRINCIPAL', name: 'Dealer Principal', description: 'Dealership owner/principal', level: 3, order: 5 },
  ];

  for (const pos of positions) {
    await prisma.$executeRawUnsafe(`
      INSERT INTO "automotive_positions" ("id", "department_id", "code", "name", "description", "level", "order", "is_system")
      VALUES ('${pos.id}', '${pos.deptId}', '${pos.code}', '${pos.name}', '${pos.description}', ${pos.level}, ${pos.order}, true);
    `);
  }

  // Step 5: Add position_id column to branch_staff
  console.log('Adding position_id to branch_staff...');

  // Check if column exists
  const columnExists = await prisma.$queryRaw`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_name = 'branch_staff' AND column_name = 'position_id'
    ) as exists;
  `;

  if (!columnExists[0].exists) {
    await prisma.$executeRawUnsafe(`ALTER TABLE "branch_staff" ADD COLUMN "position_id" UUID;`);
  }

  // Step 6: Migrate existing branchRole data
  console.log('Migrating existing branchRole data...');

  // Check if branch_role column exists
  const branchRoleExists = await prisma.$queryRaw`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_name = 'branch_staff' AND column_name = 'branch_role'
    ) as exists;
  `;

  if (branchRoleExists[0].exists) {
    await prisma.$executeRawUnsafe(`
      UPDATE "branch_staff" SET "position_id" =
        CASE
          WHEN LOWER("branch_role") LIKE '%sales manager%' AND LOWER("branch_role") LIKE '%new%' THEN '${POS_IDS.SALES_MANAGER_NEW}'::uuid
          WHEN LOWER("branch_role") LIKE '%sales manager%' AND LOWER("branch_role") LIKE '%used%' THEN '${POS_IDS.SALES_MANAGER_USED}'::uuid
          WHEN LOWER("branch_role") LIKE '%sales manager%' AND LOWER("branch_role") LIKE '%pre%' THEN '${POS_IDS.SALES_MANAGER_USED}'::uuid
          WHEN LOWER("branch_role") LIKE '%sales manager%' THEN '${POS_IDS.SALES_MANAGER_NEW}'::uuid
          WHEN LOWER("branch_role") LIKE '%sales consultant%' THEN '${POS_IDS.SALES_CONSULTANT_NEW}'::uuid
          WHEN LOWER("branch_role") LIKE '%sales rep%' THEN '${POS_IDS.SALES_CONSULTANT_NEW}'::uuid
          WHEN LOWER("branch_role") LIKE '%service manager%' THEN '${POS_IDS.SERVICE_MANAGER}'::uuid
          WHEN LOWER("branch_role") LIKE '%service advisor%' THEN '${POS_IDS.SERVICE_ADVISOR}'::uuid
          WHEN LOWER("branch_role") LIKE '%technician%' THEN '${POS_IDS.TECHNICIAN}'::uuid
          WHEN LOWER("branch_role") LIKE '%mechanic%' THEN '${POS_IDS.TECHNICIAN}'::uuid
          WHEN LOWER("branch_role") LIKE '%parts manager%' THEN '${POS_IDS.PARTS_MANAGER}'::uuid
          WHEN LOWER("branch_role") LIKE '%parts advisor%' THEN '${POS_IDS.PARTS_ADVISOR}'::uuid
          WHEN LOWER("branch_role") LIKE '%parts%' THEN '${POS_IDS.PARTS_ADVISOR}'::uuid
          WHEN LOWER("branch_role") LIKE '%f&i%' OR LOWER("branch_role") LIKE '%fi %' OR LOWER("branch_role") LIKE '%finance%' THEN '${POS_IDS.FI_MANAGER}'::uuid
          WHEN LOWER("branch_role") LIKE '%bdc%' THEN '${POS_IDS.BDC_AGENT}'::uuid
          WHEN LOWER("branch_role") LIKE '%general manager%' OR LOWER("branch_role") = 'gm' THEN '${POS_IDS.GENERAL_MANAGER}'::uuid
          WHEN LOWER("branch_role") LIKE '%dealer principal%' OR LOWER("branch_role") = 'dp' THEN '${POS_IDS.DEALER_PRINCIPAL}'::uuid
          WHEN LOWER("branch_role") LIKE '%receptionist%' THEN '${POS_IDS.RECEPTIONIST}'::uuid
          WHEN LOWER("branch_role") LIKE '%admin%' THEN '${POS_IDS.ADMIN_ASSISTANT}'::uuid
          ELSE '${POS_IDS.ADMIN_ASSISTANT}'::uuid
        END
      WHERE "position_id" IS NULL;
    `);
  }

  // Set remaining NULLs to Admin Assistant
  await prisma.$executeRawUnsafe(`
    UPDATE "branch_staff" SET "position_id" = '${POS_IDS.ADMIN_ASSISTANT}'::uuid
    WHERE "position_id" IS NULL;
  `);

  // Make position_id NOT NULL
  console.log('Making position_id NOT NULL...');
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "branch_staff" ALTER COLUMN "position_id" SET NOT NULL;
  `);

  // Add FK constraint
  console.log('Adding foreign key constraint...');
  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'branch_staff_position_id_fkey') THEN
        ALTER TABLE "branch_staff" ADD CONSTRAINT "branch_staff_position_id_fkey"
        FOREIGN KEY ("position_id") REFERENCES "automotive_positions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
      END IF;
    END $$;
  `);

  // Add index
  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'branch_staff_position_id_idx') THEN
        CREATE INDEX "branch_staff_position_id_idx" ON "branch_staff"("position_id");
      END IF;
    END $$;
  `);

  // Drop old column
  if (branchRoleExists[0].exists) {
    console.log('Dropping old branch_role column...');
    await prisma.$executeRawUnsafe(`ALTER TABLE "branch_staff" DROP COLUMN "branch_role";`);
  }

  console.log('Migration completed successfully!');

  // Verify
  const deptCount = await prisma.$queryRaw`SELECT COUNT(*) as count FROM "automotive_departments";`;
  const posCount = await prisma.$queryRaw`SELECT COUNT(*) as count FROM "automotive_positions";`;
  const staffCount = await prisma.$queryRaw`SELECT COUNT(*) as count FROM "branch_staff" WHERE "position_id" IS NOT NULL;`;

  console.log(`Departments: ${deptCount[0].count}`);
  console.log(`Positions: ${posCount[0].count}`);
  console.log(`Staff with position_id: ${staffCount[0].count}`);
}

main()
  .catch((e) => {
    console.error('Migration failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
