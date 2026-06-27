/**
 * Seed: Hardware Distribution demo (tenant slug `hardware-dist`).
 *
 * A B2B value-added distributor of networking & fibre-optics gear. Customers are
 * ISPs / FNOs / Telcos. Brand partners: ProLabs, H3C, S Optics, SmartCare.
 *
 * Creates (idempotent — wipes & re-seeds the demo content scoped to this tenant,
 * leaving every other tenant untouched):
 *   - Tenant + Owner user (demo@hardwaredist.co.za / Demo2026!Access)
 *   - Branch (Johannesburg — Fourways) + Sales pipeline
 *   - 4 suppliers (the brand partners) with real-ish lead times
 *   - ~40 catalog SKUs (transceivers, fibre, DAC, switches, media converters)
 *     with stock, reorder points, lead times, supplier + compatibility tags.
 *     Several are deliberately below reorder point to drive auto-replenishment.
 *   - 8 ISP/Telco accounts (contacts)
 *   - 6 spec-heavy RFQ email threads in the inbox (the hero workflow input)
 *
 * Run: npx tsx scripts/seed-hardware.ts
 */

import 'dotenv/config'
import bcrypt from 'bcrypt'
import { getPrisma } from '../src/config/database.js'

const prisma = getPrisma()

const TENANT_SLUG = 'hardware-dist'
const TENANT_NAME = 'Hardware Distribution'
const OWNER_EMAIL = 'demo@hardwaredist.co.za'
const OWNER_PASSWORD = 'Demo2026!Access'

const BRANCH_NAME = 'Johannesburg — Fourways'
const BRANCH_CODE = 'JHB'

const PIPELINE_NAME = 'Sales Pipeline'
const PIPELINE_DESCRIPTION = 'Enquiry → Quoted → Won → Fulfilled'
const STAGES = [
  { name: 'Enquiry', order: 1, probability: 15, color: '#6b7280' },
  { name: 'Quoted', order: 2, probability: 40, color: '#3b82f6' },
  { name: 'Negotiation', order: 3, probability: 65, color: '#8b5cf6' },
  { name: 'Won', order: 4, probability: 100, color: '#059669', isWon: true },
  { name: 'Fulfilled', order: 5, probability: 100, color: '#10b981', isWon: true },
  { name: 'Lost', order: 6, probability: 0, color: '#9ca3af', isLost: true },
]

const BRANDING = {
  companyName: TENANT_NAME,
  primaryColor: '#1d4ed8', // networking blue
}

// ── Suppliers (brand partners) ──────────────────────────────────────────────
const SUPPLIERS = [
  { code: 'PROLABS', name: 'ProLabs', contactPerson: 'Orders Desk', email: 'orders@prolabs.com', website: 'https://www.prolabs.com', country: 'GB', paymentTerms: '30 days', leadTime: 7 },
  { code: 'H3C', name: 'H3C', contactPerson: 'Channel Sales', email: 'channel@h3c.com', website: 'https://www.h3c.com', country: 'CN', paymentTerms: '45 days', leadTime: 14 },
  { code: 'SOPTICS', name: 'S Optics', contactPerson: 'Sales', email: 'sales@s-optics.com', website: 'https://www.s-optics.com', country: 'DE', paymentTerms: '30 days', leadTime: 10 },
  { code: 'SMARTCARE', name: 'SmartCare', contactPerson: 'Support', email: 'support@smartcare.co.za', website: 'https://www.smartcare.co.za', country: 'ZA', paymentTerms: 'COD', leadTime: 5 },
]

// ── Catalog SKUs ─────────────────────────────────────────────────────────────
// stock vs min: where qoh <= min the auto-replenishment view flags a reorder.
type SkuSeed = {
  pn: string
  name: string
  brand: string
  type: string
  compat: string[]
  cost: number
  retail: number
  qoh: number
  min: number
  reorderQty: number
  lead: number
  supplier: string
  autoReorder?: boolean
}

const SKUS: SkuSeed[] = [
  // 10G SFP+ transceivers (ProLabs, coded per host platform)
  { pn: 'PL-SFP10-SR-CIS', name: '10G SFP+ SR 850nm 300m (Cisco coded)', brand: 'ProLabs', type: 'Transceiver', compat: ['Cisco Nexus 9000', 'Cisco Catalyst 9300'], cost: 380, retail: 650, qoh: 64, min: 20, reorderQty: 50, lead: 7, supplier: 'PROLABS', autoReorder: true },
  { pn: 'PL-SFP10-LR-CIS', name: '10G SFP+ LR 1310nm 10km (Cisco coded)', brand: 'ProLabs', type: 'Transceiver', compat: ['Cisco Nexus 9000', 'Cisco Catalyst 9300'], cost: 520, retail: 880, qoh: 8, min: 15, reorderQty: 40, lead: 7, supplier: 'PROLABS', autoReorder: true },
  { pn: 'PL-SFP10-SR-JNP', name: '10G SFP+ SR 850nm 300m (Juniper coded)', brand: 'ProLabs', type: 'Transceiver', compat: ['Juniper EX4300', 'Juniper QFX5100'], cost: 390, retail: 670, qoh: 31, min: 15, reorderQty: 40, lead: 7, supplier: 'PROLABS', autoReorder: true },
  { pn: 'PL-SFP10-LR-JNP', name: '10G SFP+ LR 1310nm 10km (Juniper coded)', brand: 'ProLabs', type: 'Transceiver', compat: ['Juniper EX4300', 'Juniper QFX5100'], cost: 540, retail: 910, qoh: 22, min: 12, reorderQty: 30, lead: 7, supplier: 'PROLABS' },
  { pn: 'PL-SFP10-SR-ARI', name: '10G SFP+ SR 850nm 300m (Arista coded)', brand: 'ProLabs', type: 'Transceiver', compat: ['Arista 7050X', 'Arista 7280R'], cost: 395, retail: 680, qoh: 0, min: 10, reorderQty: 30, lead: 7, supplier: 'PROLABS', autoReorder: true },
  { pn: 'PL-SFP10-ER-CIS', name: '10G SFP+ ER 1550nm 40km (Cisco coded)', brand: 'ProLabs', type: 'Transceiver', compat: ['Cisco Nexus 9000'], cost: 1450, retail: 2300, qoh: 12, min: 6, reorderQty: 15, lead: 10, supplier: 'PROLABS' },

  // 1G SFP transceivers
  { pn: 'PL-SFP1-SX', name: '1000BASE-SX SFP 850nm 550m', brand: 'ProLabs', type: 'Transceiver', compat: ['Generic', 'Cisco Catalyst 2960'], cost: 110, retail: 220, qoh: 140, min: 40, reorderQty: 100, lead: 7, supplier: 'PROLABS', autoReorder: true },
  { pn: 'PL-SFP1-LX', name: '1000BASE-LX SFP 1310nm 10km', brand: 'ProLabs', type: 'Transceiver', compat: ['Generic', 'Cisco Catalyst 2960'], cost: 130, retail: 250, qoh: 18, min: 30, reorderQty: 80, lead: 7, supplier: 'PROLABS', autoReorder: true },
  { pn: 'PL-SFP1-BIDI-U', name: '1G BiDi SFP 1310/1490 20km (Upstream)', brand: 'ProLabs', type: 'Transceiver', compat: ['Generic'], cost: 160, retail: 300, qoh: 56, min: 20, reorderQty: 60, lead: 10, supplier: 'PROLABS' },
  { pn: 'PL-SFP1-BIDI-D', name: '1G BiDi SFP 1490/1310 20km (Downstream)', brand: 'ProLabs', type: 'Transceiver', compat: ['Generic'], cost: 160, retail: 300, qoh: 54, min: 20, reorderQty: 60, lead: 10, supplier: 'PROLABS' },

  // 25G / 40G / 100G
  { pn: 'PL-SFP28-SR', name: '25G SFP28 SR 850nm 100m', brand: 'ProLabs', type: 'Transceiver', compat: ['Cisco Nexus 9300', 'Arista 7050X3'], cost: 720, retail: 1180, qoh: 26, min: 12, reorderQty: 30, lead: 10, supplier: 'PROLABS' },
  { pn: 'PL-QSFP40-SR4', name: '40G QSFP+ SR4 850nm 150m (MPO)', brand: 'ProLabs', type: 'Transceiver', compat: ['Cisco Nexus 9000', 'Juniper QFX5100'], cost: 980, retail: 1550, qoh: 5, min: 8, reorderQty: 20, lead: 10, supplier: 'PROLABS', autoReorder: true },
  { pn: 'PL-QSFP40-LR4', name: '40G QSFP+ LR4 1310nm 10km', brand: 'ProLabs', type: 'Transceiver', compat: ['Cisco Nexus 9000', 'Juniper QFX5100'], cost: 2600, retail: 3900, qoh: 9, min: 5, reorderQty: 12, lead: 14, supplier: 'PROLABS' },
  { pn: 'PL-QSFP100-SR4', name: '100G QSFP28 SR4 850nm 100m (MPO)', brand: 'ProLabs', type: 'Transceiver', compat: ['Cisco Nexus 9300', 'Arista 7280R', 'Juniper QFX10000'], cost: 3100, retail: 4800, qoh: 14, min: 8, reorderQty: 20, lead: 10, supplier: 'PROLABS', autoReorder: true },
  { pn: 'PL-QSFP100-LR4', name: '100G QSFP28 LR4 1310nm 10km', brand: 'ProLabs', type: 'Transceiver', compat: ['Cisco Nexus 9300', 'Juniper QFX10000'], cost: 4500, retail: 7200, qoh: 3, min: 6, reorderQty: 12, lead: 14, supplier: 'PROLABS', autoReorder: true },
  { pn: 'PL-QSFP100-CWDM4', name: '100G QSFP28 CWDM4 1310nm 2km', brand: 'ProLabs', type: 'Transceiver', compat: ['Cisco Nexus 9300', 'Arista 7280R'], cost: 4200, retail: 6600, qoh: 7, min: 4, reorderQty: 10, lead: 14, supplier: 'PROLABS' },

  // DAC / AOC
  { pn: 'PL-DAC10-1M', name: '10G SFP+ DAC passive 1m', brand: 'ProLabs', type: 'DAC', compat: ['Generic'], cost: 180, retail: 340, qoh: 88, min: 30, reorderQty: 80, lead: 7, supplier: 'PROLABS', autoReorder: true },
  { pn: 'PL-DAC10-3M', name: '10G SFP+ DAC passive 3m', brand: 'ProLabs', type: 'DAC', compat: ['Generic'], cost: 210, retail: 390, qoh: 12, min: 25, reorderQty: 60, lead: 7, supplier: 'PROLABS', autoReorder: true },
  { pn: 'PL-DAC100-3M', name: '100G QSFP28 DAC passive 3m', brand: 'ProLabs', type: 'DAC', compat: ['Generic'], cost: 620, retail: 1050, qoh: 20, min: 10, reorderQty: 24, lead: 10, supplier: 'PROLABS' },

  // Fibre patch leads (S Optics)
  { pn: 'SO-PL-LCLC-SM-1', name: 'Patch lead LC-LC OS2 SM duplex 1m', brand: 'S Optics', type: 'Fibre', compat: ['Universal'], cost: 35, retail: 78, qoh: 420, min: 100, reorderQty: 300, lead: 10, supplier: 'SOPTICS', autoReorder: true },
  { pn: 'SO-PL-LCLC-SM-3', name: 'Patch lead LC-LC OS2 SM duplex 3m', brand: 'S Optics', type: 'Fibre', compat: ['Universal'], cost: 42, retail: 95, qoh: 60, min: 100, reorderQty: 300, lead: 10, supplier: 'SOPTICS', autoReorder: true },
  { pn: 'SO-PL-LCLC-SM-5', name: 'Patch lead LC-LC OS2 SM duplex 5m', brand: 'S Optics', type: 'Fibre', compat: ['Universal'], cost: 52, retail: 115, qoh: 210, min: 80, reorderQty: 200, lead: 10, supplier: 'SOPTICS' },
  { pn: 'SO-PL-LCLC-OM4-3', name: 'Patch lead LC-LC OM4 MM duplex 3m', brand: 'S Optics', type: 'Fibre', compat: ['Universal'], cost: 48, retail: 108, qoh: 24, min: 80, reorderQty: 200, lead: 10, supplier: 'SOPTICS', autoReorder: true },
  { pn: 'SO-PL-LCSC-SM-3', name: 'Patch lead LC-SC OS2 SM duplex 3m', brand: 'S Optics', type: 'Fibre', compat: ['Universal'], cost: 44, retail: 99, qoh: 130, min: 60, reorderQty: 150, lead: 10, supplier: 'SOPTICS' },
  { pn: 'SO-MPO-OM4-5', name: 'MPO-MPO OM4 12F trunk 5m', brand: 'S Optics', type: 'Fibre', compat: ['Universal'], cost: 240, retail: 460, qoh: 36, min: 20, reorderQty: 50, lead: 14, supplier: 'SOPTICS' },
  { pn: 'SO-CASS-OM4', name: 'MPO cassette OM4 12x LC', brand: 'S Optics', type: 'Fibre', compat: ['Universal'], cost: 310, retail: 590, qoh: 14, min: 15, reorderQty: 40, lead: 14, supplier: 'SOPTICS', autoReorder: true },
  { pn: 'SO-PANEL-1U', name: '1U fibre patch panel 24-port LC', brand: 'S Optics', type: 'Fibre', compat: ['Universal'], cost: 380, retail: 720, qoh: 22, min: 10, reorderQty: 24, lead: 14, supplier: 'SOPTICS' },
  { pn: 'SO-TERMBOX-12', name: 'Fibre termination box 12-core wall mount', brand: 'S Optics', type: 'Fibre', compat: ['Universal'], cost: 160, retail: 320, qoh: 48, min: 20, reorderQty: 50, lead: 10, supplier: 'SOPTICS' },

  // Media converters
  { pn: 'PL-MC-10G', name: '10G SFP+ media converter (standalone)', brand: 'ProLabs', type: 'Media Converter', compat: ['Universal'], cost: 540, retail: 980, qoh: 16, min: 10, reorderQty: 24, lead: 10, supplier: 'PROLABS' },
  { pn: 'PL-MC-1G', name: '1G SFP media converter (standalone)', brand: 'ProLabs', type: 'Media Converter', compat: ['Universal'], cost: 280, retail: 520, qoh: 9, min: 12, reorderQty: 30, lead: 10, supplier: 'PROLABS', autoReorder: true },
  { pn: 'PL-MC-CHASSIS', name: '14-slot media converter chassis (dual PSU)', brand: 'ProLabs', type: 'Media Converter', compat: ['Universal'], cost: 2100, retail: 3600, qoh: 6, min: 4, reorderQty: 8, lead: 14, supplier: 'PROLABS' },

  // Switching (H3C)
  { pn: 'H3C-S5130-28S', name: 'H3C S5130S-28S-EI 24x1G + 4xSFP+ switch', brand: 'H3C', type: 'Switch', compat: ['H3C'], cost: 6800, retail: 10500, qoh: 11, min: 5, reorderQty: 10, lead: 14, supplier: 'H3C' },
  { pn: 'H3C-S6520-24S', name: 'H3C S6520X-24ST-SI 24xSFP+ 10G switch', brand: 'H3C', type: 'Switch', compat: ['H3C'], cost: 14500, retail: 21900, qoh: 4, min: 4, reorderQty: 6, lead: 21, supplier: 'H3C', autoReorder: true },
  { pn: 'H3C-S5560-30C', name: 'H3C S5560X-30C-EI 24x1G + 6x10G switch', brand: 'H3C', type: 'Switch', compat: ['H3C'], cost: 9900, retail: 15200, qoh: 7, min: 4, reorderQty: 8, lead: 21, supplier: 'H3C' },
  { pn: 'H3C-WA6320', name: 'H3C WA6320 Wi-Fi 6 access point', brand: 'H3C', type: 'Wireless', compat: ['H3C'], cost: 2200, retail: 3500, qoh: 38, min: 20, reorderQty: 50, lead: 14, supplier: 'H3C', autoReorder: true },
  { pn: 'H3C-MSR3620', name: 'H3C MSR3620 enterprise router', brand: 'H3C', type: 'Router', compat: ['H3C'], cost: 11800, retail: 17900, qoh: 3, min: 3, reorderQty: 5, lead: 21, supplier: 'H3C', autoReorder: true },

  // Refurb / support (SmartCare)
  { pn: 'SC-REFURB-C9300', name: 'Refurbished Cisco Catalyst 9300 48-port', brand: 'SmartCare', type: 'Refurbished', compat: ['Cisco Catalyst 9300'], cost: 9500, retail: 16500, qoh: 5, min: 2, reorderQty: 4, lead: 5, supplier: 'SMARTCARE' },
  { pn: 'SC-SLA-CISCO-1Y', name: 'EOL Cisco SLA maintenance — 1 year', brand: 'SmartCare', type: 'Service', compat: ['Cisco'], cost: 4200, retail: 7800, qoh: 999, min: 0, reorderQty: 0, lead: 0, supplier: 'SMARTCARE' },
]

// ── Accounts (ISP / Telco / FNO / Enterprise) ────────────────────────────────
const ACCOUNTS = [
  { first: 'Sipho', last: 'Dlamini', company: 'Vumatel', title: 'Network Procurement', email: 'sipho.dlamini@vumatel.example', phone: '+27 11 100 2001' },
  { first: 'Anita', last: 'Pretorius', company: 'Octotel', title: 'Supply Chain Lead', email: 'anita.pretorius@octotel.example', phone: '+27 21 100 2002' },
  { first: 'Johan', last: 'Steyn', company: 'Frogfoot Networks', title: 'Procurement Manager', email: 'johan.steyn@frogfoot.example', phone: '+27 21 100 2003' },
  { first: 'Naledi', last: 'Khumalo', company: 'MetroFibre Networx', title: 'Buyer', email: 'naledi.khumalo@metrofibre.example', phone: '+27 12 100 2004' },
  { first: 'Riaan', last: 'Botha', company: 'Cool Ideas ISP', title: 'Operations', email: 'riaan.botha@coolideas.example', phone: '+27 10 100 2005' },
  { first: 'Thandi', last: 'Nkosi', company: 'Liquid Intelligent Tech', title: 'Sourcing', email: 'thandi.nkosi@liquid.example', phone: '+27 11 100 2006' },
  { first: 'Pieter', last: 'van der Merwe', company: 'Vox Telecom', title: 'Datacentre Procurement', email: 'pieter.vdm@vox.example', phone: '+27 87 100 2007' },
  { first: 'Lerato', last: 'Mahlangu', company: 'Comsol Networks', title: 'Network Engineer', email: 'lerato.mahlangu@comsol.example', phone: '+27 11 100 2008' },
]

// ── RFQ email threads (hero workflow input) ──────────────────────────────────
// Each is one inbound email from an account; the AI parse → quote runs on these.
const RFQS = [
  {
    accountIdx: 0,
    subject: 'RFQ: 10G optics + patch leads for Nexus rollout',
    body:
      'Hi team,\n\nWe are expanding our aggregation layer and need pricing + lead time on the following, coded for Cisco Nexus 9000:\n\n- 50x 10G SFP+ SR\n- 12x 10G SFP+ LR\n- 40x 3m LC-LC OS2 single-mode patch leads\n\nPlease confirm stock and earliest delivery to our JHB DC.\n\nRegards,\nSipho — Vumatel',
  },
  {
    accountIdx: 6,
    subject: 'Urgent quote — 100G for QFX spine',
    body:
      'Morning,\n\nUrgent: need 8x 100G QSFP28 LR4 compatible with Juniper QFX10000 for a spine upgrade this month. Also 6x 100G DAC 3m.\n\nWhat is your best price and can you deliver within 2 weeks?\n\nThanks,\nPieter (Vox Telecom)',
  },
  {
    accountIdx: 2,
    subject: 'Pricing request: FTTH patch leads + cassettes',
    body:
      'Hi,\n\nMonthly stock order for our FTTH build:\n\n- 300x 1m LC-LC SM patch leads\n- 200x 3m LC-LC SM patch leads\n- 40x MPO OM4 cassettes\n\nDo you have these on the shelf? Need a quote for approval.\n\nJohan, Frogfoot',
  },
  {
    accountIdx: 5,
    subject: 'Quote needed — Arista 10G SR optics',
    body:
      'Hello,\n\nPlease quote 30x 10G SFP+ SR coded for Arista 7050X. If not in stock, what is the lead time from your supplier?\n\nThandi — Liquid',
  },
  {
    accountIdx: 3,
    subject: 'RFQ: access switches + APs',
    body:
      'Hi,\n\nWe need pricing on 6x H3C S5130S-28S switches and 50x H3C WA6320 access points for a metro POP refresh. Please include lead times.\n\nNaledi, MetroFibre',
  },
  {
    accountIdx: 7,
    subject: 'EOL Cisco support + refurb enquiry',
    body:
      'Good day,\n\nTwo things:\n1) Do you offer SLA maintenance on end-of-life Cisco Catalyst 9300 switches?\n2) Pricing on a refurbished Catalyst 9300 48-port.\n\nRegards,\nLerato — Comsol',
  },
]

function daysAgo(d: number) {
  return new Date(Date.now() - d * 24 * 60 * 60 * 1000)
}
function hoursAgo(h: number) {
  return new Date(Date.now() - h * 60 * 60 * 1000)
}

async function main() {
  console.log('Seeding Hardware Distribution demo (tenant:', TENANT_SLUG, ')')

  // 1. Tenant (upsert by slug)
  const tenant = await prisma.tenant.upsert({
    where: { slug: TENANT_SLUG },
    update: { name: TENANT_NAME, branding: BRANDING },
    create: { type: 'client', name: TENANT_NAME, slug: TENANT_SLUG, isActive: true, settings: {}, branding: BRANDING, featureFlags: {} },
  })
  const tenantId = tenant.id
  console.log('tenant:', tenantId)

  // 2. Owner role
  let role = await prisma.role.findFirst({ where: { tenantId, name: 'Owner' } })
  if (!role) {
    role = await prisma.role.create({
      data: { tenantId, name: 'Owner', description: 'Full access', permissions: { '*': ['*'] }, isSystem: false },
    })
  }

  // 3. Owner user (upsert by email) + membership
  const passwordHash = await bcrypt.hash(OWNER_PASSWORD, 12)
  const user = await prisma.user.upsert({
    where: { email: OWNER_EMAIL },
    update: { passwordHash },
    create: { email: OWNER_EMAIL, passwordHash, firstName: 'Sales', lastName: 'Desk', isActive: true, preferences: {} },
  })
  const ownerId = user.id
  const membership = await prisma.tenantUser.findFirst({ where: { tenantId, userId: ownerId } })
  if (!membership) {
    await prisma.tenantUser.create({ data: { tenantId, userId: ownerId, roleId: role.id, isOwner: true, isCorporate: true, settings: {} } })
  }
  console.log('owner:', OWNER_EMAIL)

  // ── Wipe existing demo content for THIS tenant only (idempotent re-seed) ──
  const convs = await prisma.conversation.findMany({ where: { tenantId }, select: { id: true } })
  if (convs.length) {
    await prisma.message.deleteMany({ where: { conversationId: { in: convs.map((c) => c.id) } } })
    await prisma.conversation.deleteMany({ where: { tenantId } })
  }
  await prisma.part.deleteMany({ where: { tenantId } })
  await prisma.supplier.deleteMany({ where: { tenantId } })
  await prisma.contact.deleteMany({ where: { tenantId } })
  await prisma.pipelineStage.deleteMany({ where: { pipeline: { tenantId } } })
  await prisma.pipeline.deleteMany({ where: { tenantId } })
  await prisma.part.deleteMany({ where: { tenantId } }) // (safety) parts reference branch
  await prisma.branch.deleteMany({ where: { tenantId } })

  // 4. Branch
  const branch = await prisma.branch.create({
    data: { tenantId, name: BRANCH_NAME, code: BRANCH_CODE, country: 'ZA', isActive: true, brands: [], businessHours: {}, timezone: 'Africa/Johannesburg', settings: {}, createdBy: ownerId },
  })
  console.log('branch:', branch.code)

  // 5. Pipeline + stages
  const pipeline = await prisma.pipeline.create({
    data: { tenantId, name: PIPELINE_NAME, description: PIPELINE_DESCRIPTION, isDefault: true, isActive: true, createdBy: ownerId },
  })
  for (const s of STAGES) {
    await prisma.pipelineStage.create({
      data: { pipelineId: pipeline.id, name: s.name, order: s.order, probability: s.probability, color: s.color, isWon: s.isWon === true, isLost: s.isLost === true },
    })
  }
  console.log('pipeline:', PIPELINE_NAME, `(${STAGES.length} stages)`)

  // 6. Suppliers
  const supplierByCode: Record<string, string> = {}
  for (const sup of SUPPLIERS) {
    const created = await prisma.supplier.create({
      data: { tenantId, name: sup.name, code: sup.code, contactPerson: sup.contactPerson, email: sup.email, website: sup.website, country: sup.country, paymentTerms: sup.paymentTerms, isActive: true, createdBy: ownerId },
    })
    supplierByCode[sup.code] = created.id
  }
  console.log('suppliers:', SUPPLIERS.length)

  // 7. Parts (catalog + inventory)
  let lowStock = 0
  for (const sku of SKUS) {
    if (sku.qoh <= sku.min && sku.min > 0) lowStock++
    await prisma.part.create({
      data: {
        tenantId,
        branchId: branch.id,
        brand: sku.brand,
        compatibleModels: sku.compat,
        partName: sku.name,
        partNumber: sku.pn,
        partType: sku.type,
        description: `${sku.type} • compatible: ${sku.compat.join(', ')}`,
        costPrice: sku.cost,
        retailPrice: sku.retail,
        tradePrice: Math.round(sku.retail * 0.85),
        quantityOnHand: sku.qoh,
        quantityReserved: 0,
        quantityOnOrder: 0,
        minStockLevel: sku.min,
        maxStockLevel: sku.min > 0 ? sku.min * 4 : null,
        reorderQuantity: sku.reorderQty,
        autoReorder: sku.autoReorder === true,
        unitOfMeasure: 'Each',
        primarySupplierId: supplierByCode[sku.supplier],
        supplierPartNumber: sku.pn,
        leadTimeDays: sku.lead,
        minOrderQuantity: 1,
        createdBy: ownerId,
      },
    })
  }
  console.log('parts:', SKUS.length, `(${lowStock} at/below reorder point)`)

  // 8. Accounts (contacts)
  const contactByIdx: string[] = []
  for (const a of ACCOUNTS) {
    const c = await prisma.contact.create({
      data: {
        tenantId,
        firstName: a.first,
        lastName: a.last,
        email: a.email,
        phone: a.phone,
        jobTitle: a.title,
        contactType: 'client',
        lifecycleStage: 'customer',
        source: 'Account',
        ownerId,
        createdBy: ownerId,
        customFields: { company: a.company },
        tags: [a.company],
      },
    })
    contactByIdx.push(c.id)
  }
  console.log('accounts:', ACCOUNTS.length)

  // 9. RFQ email threads (inbox)
  for (let i = 0; i < RFQS.length; i++) {
    const rfq = RFQS[i]
    const acct = ACCOUNTS[rfq.accountIdx]
    const ts = hoursAgo(2 + i * 5)
    const conv = await prisma.conversation.create({
      data: {
        tenantId,
        channel: 'email',
        status: 'open',
        subject: rfq.subject,
        senderName: `${acct.first} ${acct.last}`,
        senderEmail: acct.email,
        senderPhone: acct.phone,
        branchId: branch.id,
        assignedTo: ownerId,
        contactId: contactByIdx[rfq.accountIdx],
        lastMessageAt: ts,
        unreadCount: 1,
        createdAt: ts,
        updatedAt: ts,
      },
    })
    await prisma.message.create({
      data: { conversationId: conv.id, direction: 'inbound', channel: 'email', content: rfq.body, createdAt: ts },
    })
  }
  console.log('RFQ threads:', RFQS.length)

  console.log('\nDONE')
  console.log('  login   :', OWNER_EMAIL, '/', OWNER_PASSWORD)
  console.log('  tenant  :', TENANT_SLUG)
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error('SEED ERROR:', e)
    prisma.$disconnect().finally(() => process.exit(1))
  })
