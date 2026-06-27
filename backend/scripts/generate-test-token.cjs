const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
require('dotenv').config();
const prisma = new PrismaClient();

async function main() {
  // Get a user from the tenant with the most deals
  const targetTenantId = 'b24e25e8-5b59-42c5-987f-4e93473fb185';
  const tenantUserFirst = await prisma.tenantUser.findFirst({
    where: { tenantId: targetTenantId },
    include: { user: true }
  });
  const user = tenantUserFirst?.user;

  if (!user) {
    console.error('No user found');
    return;
  }

  // Get their tenant
  const tenantUser = await prisma.tenantUser.findFirst({
    where: { userId: user.id },
    include: { tenant: true }
  });

  if (!tenantUser) {
    console.error('No tenant for user');
    return;
  }

  // Create a JWT token with the actual secret from env
  const secret = process.env.JWT_SECRET;
  console.log('JWT Secret length:', secret ? secret.length : 'NOT SET');

  const token = jwt.sign(
    {
      userId: user.id,
      tenantId: tenantUser.tenantId,
      email: user.email
    },
    secret,
    { expiresIn: '1h' }
  );

  console.log('User:', user.email);
  console.log('User ID:', user.id);
  console.log('Tenant:', tenantUser.tenant.name);
  console.log('Tenant ID:', tenantUser.tenantId);
  console.log('Token:', token);
}

main().catch(console.error).finally(() => prisma.$disconnect());
