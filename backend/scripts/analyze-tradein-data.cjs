const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('=== TRADE-IN DATA ANALYSIS ===\n');

  // Total count
  const total = await prisma.tradeIn.count({ where: { deletedAt: null } });
  console.log('Total trade-ins:', total);

  // By status with sums
  const byStatus = await prisma.tradeIn.groupBy({
    by: ['status'],
    where: { deletedAt: null },
    _count: { id: true },
    _sum: { acceptedValue: true, offeredValue: true, marketValue: true }
  });
  console.log('\n=== BY STATUS ===');
  byStatus.forEach(s => {
    console.log(`${s.status}: ${s._count.id} records`);
    console.log(`  - Accepted value: R${Number(s._sum.acceptedValue || 0).toLocaleString()}`);
    console.log(`  - Offered value: R${Number(s._sum.offeredValue || 0).toLocaleString()}`);
    console.log(`  - Market value: R${Number(s._sum.marketValue || 0).toLocaleString()}`);
  });

  // Get all trade-ins for detailed analysis
  const allTradeIns = await prisma.tradeIn.findMany({
    where: { deletedAt: null, tenantId: 'b24e25e8-5b59-42c5-987f-4e93473fb185' },
    select: {
      status: true,
      marketValue: true,
      offeredValue: true,
      acceptedValue: true,
      settlementAmount: true,
      outstandingFinanceAmount: true,
      hasOutstandingFinance: true,
      overallCondition: true,
      exteriorCondition: true,
      interiorCondition: true,
      mechanicalCondition: true,
      mileage: true,
      make: true,
      model: true,
      year: true,
      createdAt: true,
      appraisedAt: true
    }
  });

  console.log('\n=== VALUE FIELD POPULATION ===');
  let hasMarket = 0, hasOffered = 0, hasAccepted = 0, hasSettlement = 0, hasFinance = 0;
  allTradeIns.forEach(t => {
    if (t.marketValue) hasMarket++;
    if (t.offeredValue) hasOffered++;
    if (t.acceptedValue) hasAccepted++;
    if (t.settlementAmount) hasSettlement++;
    if (t.hasOutstandingFinance) hasFinance++;
  });
  console.log(`marketValue populated: ${hasMarket}/${total} (${(hasMarket/total*100).toFixed(1)}%)`);
  console.log(`offeredValue populated: ${hasOffered}/${total} (${(hasOffered/total*100).toFixed(1)}%)`);
  console.log(`acceptedValue populated: ${hasAccepted}/${total} (${(hasAccepted/total*100).toFixed(1)}%)`);
  console.log(`settlementAmount populated: ${hasSettlement}/${total} (${(hasSettlement/total*100).toFixed(1)}%)`);
  console.log(`hasOutstandingFinance: ${hasFinance}/${total} (${(hasFinance/total*100).toFixed(1)}%)`);

  // Condition breakdown
  const byCondition = {};
  allTradeIns.forEach(t => {
    const c = t.overallCondition || 'Not set';
    byCondition[c] = (byCondition[c] || 0) + 1;
  });
  console.log('\n=== BY OVERALL CONDITION ===');
  Object.entries(byCondition).forEach(([k, v]) => console.log(`${k}: ${v}`));

  // Top makes
  const byMake = {};
  allTradeIns.forEach(t => {
    const m = t.make || 'Unknown';
    byMake[m] = (byMake[m] || 0) + 1;
  });
  console.log('\n=== TOP MAKES ===');
  Object.entries(byMake).sort((a, b) => b[1] - a[1]).slice(0, 10).forEach(([k, v]) => console.log(`${k}: ${v}`));

  // Year distribution
  const byYear = {};
  allTradeIns.forEach(t => {
    byYear[t.year] = (byYear[t.year] || 0) + 1;
  });
  console.log('\n=== BY YEAR ===');
  Object.entries(byYear).sort((a, b) => b[0] - a[0]).slice(0, 10).forEach(([k, v]) => console.log(`${k}: ${v}`));

  // Completed metrics
  const completed = allTradeIns.filter(t => t.status === 'COMPLETED');
  console.log('\n=== COMPLETED TRADE-IN METRICS ===');
  console.log('Completed count:', completed.length);

  if (completed.length > 0) {
    const totalAccepted = completed.reduce((sum, t) => sum + Number(t.acceptedValue || 0), 0);
    const totalMarket = completed.reduce((sum, t) => sum + Number(t.marketValue || 0), 0);
    const avgAccepted = totalAccepted / completed.length;
    const avgMarket = totalMarket / completed.filter(t => t.marketValue).length || 0;

    console.log('Total accepted value: R' + totalAccepted.toLocaleString());
    console.log('Average accepted value: R' + Math.round(avgAccepted).toLocaleString());
    console.log('Total market value: R' + totalMarket.toLocaleString());
    console.log('Average market value: R' + Math.round(avgMarket).toLocaleString());

    // Margin analysis (if both values present)
    const withBothValues = completed.filter(t => t.acceptedValue && t.marketValue);
    if (withBothValues.length > 0) {
      const margins = withBothValues.map(t => Number(t.marketValue) - Number(t.acceptedValue));
      const avgMargin = margins.reduce((a, b) => a + b, 0) / margins.length;
      console.log('Average margin (market - accepted): R' + Math.round(avgMargin).toLocaleString());
    }
  }

  // Conversion funnel
  const pending = allTradeIns.filter(t => t.status === 'PENDING').length;
  const appraised = allTradeIns.filter(t => t.status === 'APPRAISED').length;
  const approved = allTradeIns.filter(t => t.status === 'APPROVED').length;
  const completedCount = completed.length;

  console.log('\n=== CONVERSION FUNNEL ===');
  console.log(`PENDING: ${pending} (${(pending/total*100).toFixed(1)}%)`);
  console.log(`APPRAISED: ${appraised} (${(appraised/total*100).toFixed(1)}%)`);
  console.log(`APPROVED: ${approved} (${(approved/total*100).toFixed(1)}%)`);
  console.log(`COMPLETED: ${completedCount} (${(completedCount/total*100).toFixed(1)}%)`);

  // Check deal linkage
  const dealLinks = await prisma.dealTradeIn.count();
  console.log('\n=== DEAL LINKAGE ===');
  console.log('Trade-ins linked to deals:', dealLinks);

  // Average mileage
  const avgMileage = allTradeIns.reduce((sum, t) => sum + t.mileage, 0) / allTradeIns.length;
  console.log('\n=== MILEAGE ===');
  console.log('Average mileage:', Math.round(avgMileage).toLocaleString(), 'km');

  // Appraisal time (for those with appraisedAt)
  const withAppraisal = allTradeIns.filter(t => t.appraisedAt);
  if (withAppraisal.length > 0) {
    const appraisalTimes = withAppraisal.map(t => {
      const created = new Date(t.createdAt);
      const appraised = new Date(t.appraisedAt);
      return (appraised - created) / (1000 * 60 * 60); // hours
    });
    const avgAppraisalTime = appraisalTimes.reduce((a, b) => a + b, 0) / appraisalTimes.length;
    console.log('\n=== APPRAISAL TIME ===');
    console.log('Records with appraisal date:', withAppraisal.length);
    console.log('Average time to appraisal:', avgAppraisalTime.toFixed(1), 'hours');
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
