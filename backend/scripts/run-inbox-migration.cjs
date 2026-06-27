/**
 * Run inbox migration for pending status and scheduled messages
 */
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function runMigration() {
  console.log('Running inbox migration...');

  try {
    // Add pending to ConversationStatus enum
    console.log('1. Adding pending to ConversationStatus enum...');
    try {
      await prisma.$executeRawUnsafe(`
        ALTER TYPE "ConversationStatus" ADD VALUE IF NOT EXISTS 'pending' BEFORE 'open'
      `);
      console.log('   Done (or already exists)');
    } catch (e) {
      if (e.message.includes('already exists')) {
        console.log('   Skipped - pending already exists in enum');
      } else {
        throw e;
      }
    }

    // Create ScheduledMessageStatus enum
    console.log('2. Creating ScheduledMessageStatus enum...');
    try {
      await prisma.$executeRawUnsafe(`
        DO $$ BEGIN
          CREATE TYPE "ScheduledMessageStatus" AS ENUM ('pending', 'sent', 'cancelled', 'failed');
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$
      `);
      console.log('   Done (or already exists)');
    } catch (e) {
      console.log('   Note:', e.message);
    }

    // Drop and recreate scheduled_messages table (in case it was created with wrong types)
    // Note: tenant_id is TEXT (not UUID) to match tenants.id column type
    console.log('3. Dropping and creating scheduled_messages table...');
    await prisma.$executeRawUnsafe(`DROP TABLE IF EXISTS "scheduled_messages" CASCADE`);
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "scheduled_messages" (
        "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
        "tenant_id" TEXT NOT NULL,
        "conversation_id" TEXT NOT NULL,
        "channel" "ConversationChannel" NOT NULL,
        "content" TEXT NOT NULL,
        "html_content" TEXT,
        "attachments" JSONB,
        "scheduled_for" TIMESTAMP(3) NOT NULL,
        "status" "ScheduledMessageStatus" NOT NULL DEFAULT 'pending',
        "created_by" TEXT NOT NULL,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "sent_at" TIMESTAMP(3),
        "cancelled_at" TIMESTAMP(3),
        "failed_at" TIMESTAMP(3),
        "failure_reason" TEXT,
        "message_id" TEXT,
        "email_connection_id" TEXT,
        CONSTRAINT "scheduled_messages_pkey" PRIMARY KEY ("id")
      )
    `);
    console.log('   Done');

    // Create indexes
    console.log('4. Creating indexes...');
    await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "scheduled_messages_tenant_id_idx" ON "scheduled_messages"("tenant_id")`);
    await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "scheduled_messages_conversation_id_idx" ON "scheduled_messages"("conversation_id")`);
    await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "scheduled_messages_status_scheduled_for_idx" ON "scheduled_messages"("status", "scheduled_for")`);
    await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "scheduled_messages_created_by_idx" ON "scheduled_messages"("created_by")`);
    console.log('   Done');

    // Add foreign keys (with IF NOT EXISTS pattern)
    console.log('5. Adding foreign keys...');
    const constraints = [
      {
        name: 'scheduled_messages_tenant_id_fkey',
        sql: `ALTER TABLE "scheduled_messages" ADD CONSTRAINT "scheduled_messages_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE`
      },
      {
        name: 'scheduled_messages_conversation_id_fkey',
        sql: `ALTER TABLE "scheduled_messages" ADD CONSTRAINT "scheduled_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE`
      },
      {
        name: 'scheduled_messages_created_by_fkey',
        sql: `ALTER TABLE "scheduled_messages" ADD CONSTRAINT "scheduled_messages_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE`
      },
      {
        name: 'scheduled_messages_message_id_fkey',
        sql: `ALTER TABLE "scheduled_messages" ADD CONSTRAINT "scheduled_messages_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "messages"("id") ON DELETE SET NULL ON UPDATE CASCADE`
      },
      {
        name: 'scheduled_messages_email_connection_id_fkey',
        sql: `ALTER TABLE "scheduled_messages" ADD CONSTRAINT "scheduled_messages_email_connection_id_fkey" FOREIGN KEY ("email_connection_id") REFERENCES "email_connections"("id") ON DELETE SET NULL ON UPDATE CASCADE`
      }
    ];

    for (const constraint of constraints) {
      try {
        await prisma.$executeRawUnsafe(constraint.sql);
        console.log(`   Added ${constraint.name}`);
      } catch (e) {
        if (e.message.includes('already exists')) {
          console.log(`   Skipped ${constraint.name} (already exists)`);
        } else {
          throw e;
        }
      }
    }

    console.log('\nMigration completed successfully!');
  } catch (error) {
    console.error('Migration failed:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

runMigration().catch((e) => {
  console.error(e);
  process.exit(1);
});
