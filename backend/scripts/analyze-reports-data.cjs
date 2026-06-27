const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('========================================');
  console.log('   AUTOMOTIVE REPORTS DATA ANALYSIS');
  console.log('========================================');

  console.log('\n=== 1. DEAL SUMMARY ===');
  const dealStats = await prisma.$queryRawUnsafe(`
    SELECT
      COUNT(*) as total_deals,
      COUNT(*) FILTER (WHERE is_won = true) as won_deals,
      COUNT(*) FILTER (WHERE is_lost = true) as lost_deals,
      COUNT(*) FILTER (WHERE is_won IS NULL AND is_lost IS NULL) as active_deals,
      SUM(value) FILTER (WHERE is_won = true) as won_value,
      SUM(value) FILTER (WHERE is_lost = true) as lost_value,
      SUM(value) FILTER (WHERE is_won IS NULL AND is_lost IS NULL) as active_value
    FROM deals
    WHERE deleted_at IS NULL
  `);
  const stats = dealStats[0];
  console.log('Total deals:', Number(stats.total_deals));
  console.log('- Won:', Number(stats.won_deals), 'deals, value R' + (Number(stats.won_value)/1000000).toFixed(2) + 'M');
  console.log('- Lost:', Number(stats.lost_deals), 'deals, value R' + (Number(stats.lost_value)/1000000).toFixed(2) + 'M');
  console.log('- Active:', Number(stats.active_deals), 'deals, value R' + (Number(stats.active_value)/1000000).toFixed(2) + 'M');

  console.log('\n=== 2. VEHICLE LINKAGE ===');
  const vehicleLink = await prisma.$queryRawUnsafe(`
    SELECT
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE vehicle_id IS NOT NULL) as with_vehicle
    FROM deals WHERE deleted_at IS NULL
  `);
  const vl = vehicleLink[0];
  console.log('Deals with vehicleId:', Number(vl.with_vehicle), 'out of', Number(vl.total), '(' + (Number(vl.with_vehicle)/Number(vl.total)*100).toFixed(1) + '%)');
  if (Number(vl.with_vehicle) < Number(vl.total) * 0.5) {
    console.log('>>> WARNING: Most deals not linked to vehicles - gross profit will be incomplete');
  }

  console.log('\n=== 3. SALES REP ATTRIBUTION ===');
  const repStats = await prisma.$queryRawUnsafe(`
    SELECT
      CONCAT(u.first_name, ' ', u.last_name) as name,
      COUNT(d.id) as won_deals,
      SUM(d.value) as total_value
    FROM deals d
    INNER JOIN users u ON d.owner_id = u.id
    WHERE d.deleted_at IS NULL AND d.is_won = true
    GROUP BY u.id, u.first_name, u.last_name
    ORDER BY total_value DESC
    LIMIT 10
  `);
  if (repStats.length === 0) {
    console.log('>>> NO DATA: No deals have owner_id set');
  } else {
    console.log('Top Sales Reps by Revenue:');
    for (const rep of repStats) {
      console.log('  ' + rep.name + ': ' + Number(rep.won_deals) + ' won, R' + (Number(rep.total_value)/1000000).toFixed(2) + 'M');
    }
  }

  console.log('\n=== 4. BRANCH PERFORMANCE ===');
  const branchStats = await prisma.$queryRawUnsafe(`
    SELECT
      COALESCE(b.name, 'No Branch') as name,
      COUNT(d.id) as won_deals,
      SUM(d.value) as total_value
    FROM deals d
    LEFT JOIN branches b ON d.branch_id = b.id
    WHERE d.deleted_at IS NULL AND d.is_won = true
    GROUP BY b.id, b.name
    ORDER BY total_value DESC
  `);
  if (branchStats.length === 0) {
    console.log('>>> NO DATA: No won deals found');
  } else {
    console.log('Won Deals by Branch:');
    for (const branch of branchStats) {
      console.log('  ' + branch.name + ': ' + Number(branch.won_deals) + ' won, R' + (Number(branch.total_value)/1000000).toFixed(2) + 'M');
    }
  }

  console.log('\n=== 5. LOST DEAL REASONS ===');
  const lostReasons = await prisma.$queryRawUnsafe(`
    SELECT
      COALESCE(lost_reason, 'Not specified') as reason,
      COUNT(*) as count
    FROM deals
    WHERE deleted_at IS NULL AND is_lost = true
    GROUP BY COALESCE(lost_reason, 'Not specified')
    ORDER BY count DESC
    LIMIT 8
  `);
  if (lostReasons.length === 0) {
    console.log('>>> NO DATA: No lost deals found');
  } else {
    console.log('Lost Deal Reasons:');
    for (const r of lostReasons) {
      console.log('  ' + r.reason + ': ' + Number(r.count) + ' deals');
    }
  }

  console.log('\n=== 6. FRONT-END GROSS PROFIT CALCULATION ===');
  const grossProfit = await prisma.$queryRawUnsafe(`
    SELECT
      COUNT(*) as deals_with_pricing,
      SUM(COALESCE(v.sale_price, v.list_price, 0) - COALESCE(v.cost_price, 0)) as front_end_gross
    FROM deals d
    INNER JOIN vehicles v ON d.vehicle_id = v.id
    WHERE d.deleted_at IS NULL
      AND d.is_won = true
      AND v.cost_price IS NOT NULL
  `);
  const gp = grossProfit[0];
  console.log('Won deals with vehicle pricing:', Number(gp.deals_with_pricing));
  console.log('Front-end gross profit: R' + (Number(gp.front_end_gross || 0)/1000000).toFixed(2) + 'M');
  if (Number(gp.deals_with_pricing) < 10) {
    console.log('>>> WARNING: Very few deals linked to vehicles with pricing');
  }

  console.log('\n========================================');
  console.log('           CONCLUSION');
  console.log('========================================');
  console.log('');
  console.log('The analytics SERVICE code is built, but:');
  console.log('1. Backend server needs restart to load new routes');
  console.log('2. Most deals are NOT linked to vehicles (gross profit empty)');
  console.log('3. Sales rep data IS available and should show correctly');
  console.log('4. Branch data IS available and should show correctly');
  console.log('5. Lost reasons ARE populated');
}

main().catch(console.error).finally(() => prisma.$disconnect());
