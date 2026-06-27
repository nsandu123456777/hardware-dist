/**
 * Test Database Helper
 *
 * Provides PostgreSQL Testcontainers setup for isolated integration testing.
 * Each test suite gets a real PostgreSQL instance with migrations applied.
 *
 * Key feature: Injects the test database client into the global singleton
 * so that services (which import from src/config) use the test database.
 */

import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql'
import { PrismaClient } from '../../src/generated/prisma/client.js'
import { PrismaPg } from '@prisma/adapter-pg'
import pg from 'pg'
import { execSync } from 'child_process'
import { __setPrismaForTesting, __resetPrismaAfterTesting } from '../../src/config/database.js'

let container: StartedPostgreSqlContainer | null = null
let pool: pg.Pool | null = null
let prisma: PrismaClient | null = null

/**
 * Setup test database with Testcontainers
 * Starts PostgreSQL container, runs migrations, returns PrismaClient
 *
 * Usage in test file:
 * ```ts
 * beforeAll(async () => {
 *   await setupTestDatabase();
 * }, 30000); // Container startup needs time
 *
 * afterAll(async () => {
 *   await teardownTestDatabase();
 * });
 *
 * beforeEach(async () => {
 *   await cleanDatabase();
 * });
 * ```
 */
export async function setupTestDatabase(): Promise<PrismaClient> {
  // Start PostgreSQL container
  container = await new PostgreSqlContainer('postgres:15-alpine')
    .withDatabase('test_db')
    .withUsername('test_user')
    .withPassword('test_password')
    .start()

  // Set DATABASE_URL for Prisma
  const connectionString = container.getConnectionUri()

  // Create a clean environment without production database URLs
  const testEnv = {
    ...process.env,
    DATABASE_URL: connectionString,
    DIRECT_URL: connectionString,
  }

  // Update process.env for PrismaClient
  process.env.DATABASE_URL = connectionString
  process.env.DIRECT_URL = connectionString

  // Run Prisma db push to apply schema (faster than migrations for tests).
  // We use db push instead of migrate deploy because it doesn't require migration files.
  // Pass env via the env option (cross-platform — works on Windows cmd, POSIX sh, bash)
  // instead of inlining `VAR=val cmd` which only works in POSIX shells.
  try {
    execSync('npx prisma db push --accept-data-loss', {
      cwd: process.cwd(),
      stdio: 'pipe',
      env: testEnv,
    })
  } catch (error) {
    console.error('Failed to push Prisma schema:', error)
    throw error
  }

  // Create pg Pool for the test database
  pool = new pg.Pool({
    connectionString,
    max: 5,
  })

  // Create Prisma adapter with pg pool
  const adapter = new PrismaPg(pool)

  // Create PrismaClient instance with adapter
  prisma = new PrismaClient({
    adapter,
  })

  // Connect to ensure it works
  await prisma.$connect()

  // CRITICAL: Inject test client into the global singleton
  // This makes all services (which import from src/config) use our test database
  __setPrismaForTesting(prisma)

  return prisma
}

/**
 * Teardown test database
 * Disconnects PrismaClient and stops the container
 */
export async function teardownTestDatabase(): Promise<void> {
  // Reset the global singleton first
  __resetPrismaAfterTesting()

  if (prisma) {
    await prisma.$disconnect()
    prisma = null
  }

  if (pool) {
    await pool.end()
    pool = null
  }

  if (container) {
    await container.stop()
    container = null
  }
}

/**
 * Get the current test PrismaClient instance
 * Must be called after setupTestDatabase()
 */
export function getPrismaClient(): PrismaClient {
  if (!prisma) {
    throw new Error('Test database not initialized. Call setupTestDatabase() first.')
  }
  return prisma
}

/**
 * Clean database between tests
 * Deletes all data in correct foreign key order
 *
 * Order based on FK dependencies (children before parents):
 * - Delete all records that reference other tables first
 * - Then delete parent records
 * - Finally delete tenant and user records
 */
export async function cleanDatabase(): Promise<void> {
  const client = getPrismaClient()

  // Wrap in transaction for atomicity and performance
  await client.$transaction(async (tx) => {
    // Delete all dependent records first (in FK order)

    // Messages (references conversation, user)
    await tx.message.deleteMany({})

    // Conversations (references tenant, user, contact, inbox)
    await tx.conversation.deleteMany({})

    // Activities (references tenant, user, contact, company, deal)
    await tx.activity.deleteMany({})

    // Deal-related tables
    await tx.dealStageHistory.deleteMany({})
    await tx.dealAssignee.deleteMany({})
    await tx.dealContact.deleteMany({})
    await tx.deal.deleteMany({})

    // Pipeline-related tables
    await tx.pipelineFieldDefinition.deleteMany({})
    await tx.pipelineStage.deleteMany({})
    await tx.pipeline.deleteMany({})

    // Quote-related tables
    await tx.quoteComment.deleteMany({})
    await tx.quoteRecipient.deleteMany({})
    await tx.quoteLineItem.deleteMany({})
    await tx.quote.deleteMany({})
    await tx.quoteTemplate.deleteMany({})

    // Invoice-related tables
    await tx.invoiceRecipient.deleteMany({})
    await tx.invoiceLineItem.deleteMany({})
    await tx.invoice.deleteMany({})
    await tx.paymentTransaction.deleteMany({})

    // Product-related tables
    await tx.promotionUsage.deleteMany({})
    await tx.promotion.deleteMany({})
    await tx.productVariable.deleteMany({})
    await tx.product.deleteMany({})

    // Contact-related tables
    await tx.smartGroupMembershipCache.deleteMany({})
    await tx.contactGroupMember.deleteMany({})
    await tx.contactGroup.deleteMany({})
    await tx.consentLog.deleteMany({})
    await tx.contact.deleteMany({})

    // Company records
    await tx.company.deleteMany({})

    // Custom fields and tables
    await tx.customView.deleteMany({})
    await tx.customRecord.deleteMany({})
    await tx.customField.deleteMany({})
    await tx.customTable.deleteMany({})
    await tx.crmCustomFieldDefinition.deleteMany({})

    // Inbox and connections
    await tx.chatwootInbox.deleteMany({})
    await tx.chatwootConnection.deleteMany({})
    await tx.emailLog.deleteMany({})
    await tx.emailConnection.deleteMany({})
    await tx.calendarConnection.deleteMany({})
    await tx.zoomConnection.deleteMany({})
    await tx.oAuthState.deleteMany({})

    // Sequences
    await tx.sequenceEmail.deleteMany({})
    await tx.sequenceEnrollment.deleteMany({})
    await tx.sequenceStep.deleteMany({})
    await tx.sequence.deleteMany({})

    // Scheduler/Booking
    await tx.booking.deleteMany({})
    await tx.userAvailability.deleteMany({})
    await tx.meetingType.deleteMany({})

    // Notifications
    await tx.notification.deleteMany({})

    // Compliance
    await tx.suppressionEntry.deleteMany({})

    // Group automations
    await tx.automationExecution.deleteMany({})
    await tx.groupAutomation.deleteMany({})

    // Billing
    await tx.tenantBillingSettings.deleteMany({})

    // Refresh tokens
    await tx.refreshToken.deleteMany({})

    // Tenant users and roles
    await tx.tenantUser.deleteMany({})
    await tx.role.deleteMany({})

    // Security module (NSA fork) — these reference User via createdBy
    // without onDelete: Cascade, so they must be cleared before User.
    // ContractorAssignment is cascade-deleted with Deal, but is listed
    // explicitly for robustness against future schema changes.
    await tx.dealStaffingRequirement.deleteMany({})
    await tx.contractorAssignment.deleteMany({})
    await tx.securityQuoteRequest.deleteMany({})

    // Recruitment module (NSA fork) — same rule. Children before parents:
    // emails → groups + candidates, members → groups, status history →
    // candidates, then ranges/checklist.
    // RecruitmentCandidate references ContractorProfile via promoted_contractor_profile_id
    // (onDelete: SetNull), so the order between profile and candidate doesn't matter
    // for FK integrity — but candidates must be cleared before User (createdBy).
    await tx.recruitmentEmail.deleteMany({})
    await tx.assessmentGroupMember.deleteMany({})
    await tx.assessmentGroup.deleteMany({})
    await tx.recruitmentStatusHistory.deleteMany({})
    await tx.recruitmentCandidate.deleteMany({})
    await tx.shootingRange.deleteMany({})
    await tx.recruitmentChecklist.deleteMany({})

    await tx.contractorProfile.deleteMany({})

    // Branch references User via createdBy without onDelete: Cascade,
    // so it must be cleared before User. Branches are used by automotive
    // and security tenants alike.
    await tx.branchStaff.deleteMany({})
    await tx.branch.deleteMany({})

    // Users and tenants (parent tables)
    await tx.user.deleteMany({})
    await tx.tenant.deleteMany({})
  })
}
