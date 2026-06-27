const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();

async function runMigration() {
  try {
    const sql = fs.readFileSync(
      path.join(__dirname, '../prisma/migrations/60_add_email_campaigns/migration.sql'),
      'utf8'
    );

    // Split by semicolon followed by newline
    const rawStatements = sql.split(';');
    const statements = rawStatements
      .map(s => s.trim())
      .filter(s => {
        // Filter out comments and empty statements
        const cleaned = s.replace(/^--.*$/gm, '').trim();
        return cleaned.length > 0;
      })
      .map(s => s + ';'); // Add semicolon back

    console.log(`Running ${statements.length} migration statements...`);

    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      try {
        await prisma.$executeRawUnsafe(statement);
        console.log(`✓ Statement ${i + 1}/${statements.length} completed`);
      } catch (error) {
        if (error.code === 'P2010' && error.meta?.code === '42P07') {
          console.log(`⊘ Statement ${i + 1}/${statements.length} skipped (already exists)`);
        } else {
          console.error(`✗ Statement ${i + 1}/${statements.length} failed`);
          console.error('Error:', error.message);
          console.error('Statement:', statement.substring(0, 100) + '...');
          throw error;
        }
      }
    }

    console.log('Migration completed successfully!');
  } catch (error) {
    console.error('\nMigration failed:', error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

runMigration();
