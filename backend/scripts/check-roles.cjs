const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
  const tenant = await prisma.tenant.findFirst({
    where: { slug: 'sigma' }
  });

  if (!tenant) {
    console.log('Tenant not found');
    return;
  }

  const roles = await prisma.role.findMany({
    where: { tenantId: tenant.id }
  });

  console.log('Roles for sigma-automotive:');
  roles.forEach(r => {
    console.log('\n' + r.name + ':');
    console.log(JSON.stringify(r.permissions, null, 2));
  });

  await prisma.$disconnect();
}
check();
