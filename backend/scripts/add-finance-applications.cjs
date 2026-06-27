const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function addFinanceApplications() {
  console.log('Creating finance_applications table and enums...');

  try {
    // Create enums
    await prisma.$executeRawUnsafe(`
      DO $$ BEGIN
        CREATE TYPE finance_type AS ENUM ('CASH', 'INSTALMENT', 'BALLOON', 'GFV', 'RENT_TO_OWN');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);
    console.log('Created finance_type enum');

    await prisma.$executeRawUnsafe(`
      DO $$ BEGIN
        CREATE TYPE finance_application_status AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'DECLINED', 'SELECTED', 'CANCELLED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);
    console.log('Created finance_application_status enum');

    // Create table
    // Note: All foreign keys use TEXT to match the existing table id column types
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS finance_applications (
        id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
        deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,

        -- Finance Type
        finance_type finance_type NOT NULL,

        -- Provider Details
        provider VARCHAR(100) NOT NULL,
        application_ref VARCHAR(100),

        -- Status
        status finance_application_status NOT NULL DEFAULT 'DRAFT',
        submitted_at TIMESTAMP,
        responded_at TIMESTAMP,

        -- Vehicle/Deal Amount
        vehicle_price DECIMAL(12, 2) NOT NULL,

        -- Deposit
        deposit_amount DECIMAL(12, 2),
        deposit_percent DECIMAL(5, 2),

        -- Loan Terms
        loan_term_months INTEGER,
        interest_rate DECIMAL(5, 2),

        -- Balloon/Residual
        balloon_percent DECIMAL(5, 2),
        balloon_amount DECIMAL(12, 2),

        -- Calculated Values
        monthly_payment DECIMAL(12, 2),
        total_repayment DECIMAL(12, 2),

        -- GFV Specific
        gfv_mileage_limit INTEGER,

        -- Rent-to-Own Specific
        rto_includes_insurance BOOLEAN,
        rto_includes_tracker BOOLEAN,
        rto_buyout_amount DECIMAL(12, 2),

        -- Notes
        notes TEXT,
        decline_reason TEXT,

        -- Audit
        created_by TEXT NOT NULL REFERENCES users(id),
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
        deleted_at TIMESTAMP
      );
    `);
    console.log('Created finance_applications table');

    // Create indexes
    await prisma.$executeRawUnsafe(`
      CREATE INDEX IF NOT EXISTS idx_finance_applications_deal_id ON finance_applications(deal_id);
    `);
    await prisma.$executeRawUnsafe(`
      CREATE INDEX IF NOT EXISTS idx_finance_applications_tenant_id ON finance_applications(tenant_id);
    `);
    await prisma.$executeRawUnsafe(`
      CREATE INDEX IF NOT EXISTS idx_finance_applications_tenant_status ON finance_applications(tenant_id, status);
    `);
    await prisma.$executeRawUnsafe(`
      CREATE INDEX IF NOT EXISTS idx_finance_applications_tenant_deal ON finance_applications(tenant_id, deal_id);
    `);
    console.log('Created indexes');

    // Verify
    const result = await prisma.$queryRaw`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'finance_applications'
      ORDER BY ordinal_position
    `;
    console.log('\nTable columns:');
    result.forEach(col => console.log(`  ${col.column_name}: ${col.data_type}`));

  } catch (error) {
    if (error.message.includes('already exists')) {
      console.log('Table/enum already exists, skipping...');
    } else {
      throw error;
    }
  }
}

addFinanceApplications()
  .then(() => {
    console.log('\nDone!');
    prisma.$disconnect();
  })
  .catch(err => {
    console.error('Error:', err);
    prisma.$disconnect();
    process.exit(1);
  });
