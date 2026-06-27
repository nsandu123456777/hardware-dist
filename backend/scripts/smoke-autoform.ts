import 'dotenv/config'
import { prisma } from '../src/config/index.js'
import { demoToolsService } from '../src/modules/demo-tools/demo-tools.service.js'

async function main() {
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { slug: 'nsa-security' }, select: { id: true } })
  const tu = await prisma.tenantUser.findFirstOrThrow({ where: { tenantId: tenant.id, isOwner: true }, select: { userId: true } })

  console.log('--- Resetting recruitment state ---')
  const r = await demoToolsService.reset(tenant.id)
  console.log('reset stats:', r)

  const awaitingBefore = await prisma.recruitmentCandidate.count({
    where: { tenantId: tenant.id, status: 'awaiting_assessment' },
  })
  const groupsBefore = await prisma.assessmentGroup.count({ where: { tenantId: tenant.id } })
  console.log(`awaiting before add-cleared: ${awaitingBefore}`)
  console.log(`groups before add-cleared: ${groupsBefore}`)

  console.log('\n--- Calling addCleared (6 candidates) ---')
  const result = await demoToolsService.addCleared(tenant.id, tu.userId)
  console.log('addCleared result:', result)

  // Give the async trigger a moment to settle (it's awaited but groupFormation
  // post-commit may have setTimeout side-effects we don't care about).
  await new Promise((r) => setTimeout(r, 500))

  const awaitingAfter = await prisma.recruitmentCandidate.count({
    where: { tenantId: tenant.id, status: 'awaiting_assessment' },
  })
  const groupedAfter = await prisma.recruitmentCandidate.count({
    where: { tenantId: tenant.id, status: 'grouped' },
  })
  const groupsAfter = await prisma.assessmentGroup.count({ where: { tenantId: tenant.id } })
  console.log(`\nawaiting after: ${awaitingAfter}`)
  console.log(`grouped after: ${groupedAfter}`)
  console.log(`groups after: ${groupsAfter}`)

  const groups = await prisma.assessmentGroup.findMany({
    where: { tenantId: tenant.id },
    include: { members: { select: { candidateId: true } }, shootingRange: { select: { name: true } } },
  })
  for (const g of groups) {
    console.log(`  Group #${g.groupNumber} status=${g.status} members=${g.members.length} range=${g.shootingRange?.name}`)
  }

  if (groupsAfter === 1 && awaitingAfter === 0 && groupedAfter === 6) {
    console.log('\n✓ AUTO-FORM PASSED — group auto-formed from 6 cleared candidates')
  } else {
    console.log('\n✗ AUTO-FORM FAILED — expected 1 group / 0 awaiting / 6 grouped')
    process.exitCode = 1
  }
}
main().catch((e) => { console.error(e); process.exit(1) }).finally(() => prisma.$disconnect())
