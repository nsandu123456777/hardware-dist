# DMS Trade-In Management Research

**Document Version:** 1.0
**Researched:** 2026-02-11
**Domain:** Automotive DMS Trade-In Workflows
**Confidence Level:** MEDIUM (based on training data and industry knowledge)

---

## Executive Summary

Trade-in management in automotive DMS (Dealer Management Systems) follows a multi-stage workflow from initial appraisal through disposition (retail or wholesale). Leading DMS platforms integrate trade-in valuation, deal structuring, reconditioning tracking, and inventory conversion into unified workflows.

**Key Pattern Identified:** Trade-ins exist in two primary states:
1. **Deal-attached** - During negotiation and sale (part of deal structure)
2. **Post-sale asset** - After deal closes (becomes asset to recondition/sell/wholesale)

**Primary Recommendation:** Model trade-ins as entities that transition through lifecycle stages with strong linkage to both deals and inventory systems. Track disposition paths (retail inventory vs wholesale) as distinct workflows.

---

## 1. Trade-In Workflow Stages

### 1.1 Initial Appraisal Phase

| Stage | Description | Key Actions |
|-------|-------------|-------------|
| **Pending Appraisal** | Customer expresses interest in trading vehicle | Basic info capture (VIN, year/make/model, mileage) |
| **Appraisal Scheduled** | Appointment set for physical inspection | Calendar integration, reminder notifications |
| **In Appraisal** | Vehicle being evaluated | Condition assessment, valuation lookup (KBB/Black Book) |
| **Appraisal Complete** | Value determined | ACV (Actual Cash Value) established, notes/photos captured |

### 1.2 Deal Negotiation Phase

| Stage | Description | Key Actions |
|-------|-------------|-------------|
| **Attached to Deal** | Trade included in purchase proposal | Trade allowance set (often > ACV for negotiation) |
| **Deal Pending** | Financing/approval in progress | Trade value locked in deal structure |
| **Deal Approved** | F&I approval complete | Trade-in becomes committed |

### 1.3 Post-Sale Processing Phase

| Stage | Description | Key Actions |
|-------|-------------|-------------|
| **Title Processing** | Awaiting title from customer/lienholder | Track payoff, title receipt |
| **Reconditioning Queue** | Scheduled for service work | Create work order, assign to service dept |
| **In Reconditioning** | Being repaired/detailed | Track costs (parts, labor, detailing) |
| **Ready for Disposition** | Reconditioning complete | Decide: retail inventory vs wholesale |
| **To Inventory** | Added to dealership inventory | Convert to inventory record, price for retail |
| **To Wholesale** | Sent to auction/wholesaler | Auction listing, wholesale buyer assignment |
| **Closed** | Disposition complete | Final P&L calculation |

### 1.4 Key Status Flags

- **Title Hold** - Cannot sell until title received
- **Payoff Pending** - Awaiting payoff from customer's lender
- **Needs Inspection** - Safety/emissions inspection required
- **On Hold** - Manager review or special situation

---

## 2. DMS Software Features for Trade-Ins

### 2.1 Core Features (Common Across Leading DMS)

#### Valuation Integration
- **Automated valuation** - Real-time lookup via KBB, Black Book, NADA, Manheim Market Report
- **Market comp analysis** - Compare to similar vehicles in local market
- **Condition adjustments** - Structured deductions/additions based on condition
- **Profit margin calculation** - ACV vs trade allowance tracking

#### Appraisal Documentation
- **Photo capture** - Interior, exterior, damage documentation
- **Condition checklist** - Tires, brakes, body, interior assessment
- **VIN decoder** - Auto-populate vehicle specs from VIN
- **Inspection forms** - Digital forms for mechanical inspection
- **Customer signature** - Electronic signature on appraisal agreement

#### Deal Integration
- **Trade equity calculation** - Payoff vs ACV = equity/negative equity
- **Deal desking** - Trade value as part of 4-square/deal structure
- **Lien payoff tracking** - Integration with lender payoff quotes
- **DMV integration** - Title transfer workflow

#### Reconditioning Management
- **Work order creation** - Generate service ROs from trade-in
- **Cost tracking** - Parts, labor, sublet, detailing costs
- **Vendor management** - Track outside reconditioning vendors
- **Before/after photos** - Document improvements
- **ROI analysis** - Recon cost vs expected profit

#### Inventory Conversion
- **Automated inventory creation** - One-click conversion to stock number
- **Pricing tools** - Market-based pricing suggestions
- **Carfax/AutoCheck integration** - Pull vehicle history for retail listing
- **Multi-channel publishing** - Push to website, AutoTrader, Cars.com, etc.

#### Wholesale Management
- **Auction integration** - List to Manheim, ADESA, etc.
- **Wholesale buyer network** - Direct-to-wholesaler offers
- **Transport scheduling** - Pickup/delivery coordination
- **Sold vehicle tracking** - Auction results, payment tracking

### 2.2 Platform-Specific Features

#### CDK Drive
- **vAuto integration** - Appraisal and inventory pricing tools
- **Digital appraisal** - Customer self-appraisal via website/app
- **Trade-in alerts** - Proactive outreach based on equity position
- **Recon workflow** - Kanban-style boards for recon pipeline

#### Reynolds & Reynolds
- **Velocity integration** - Market-based valuation
- **Docupad integration** - Tablet-based appraisal at customer location
- **Trade-in scorecard** - Performance metrics (cycle time, gross profit)
- **Automated pricing** - AI-driven retail pricing

#### Dealertrack DMS
- **Kelley Blue Book integration** - Native KBB valuation
- **Mobile appraisal** - iOS/Android apps for lot appraisals
- **Trade-in CRM** - Follow-up on open appraisals
- **Disposition analytics** - Retail vs wholesale profitability

**Note:** Specific vendor features may have evolved significantly since 2025. Verify with current vendor documentation.

---

## 3. Relationship Between Trade-Ins and Deals

### 3.1 Data Model Linkage

```
Deal (1) ----< (0..n) TradeIn
  ├─ Customer
  ├─ Vehicle (purchased)
  ├─ TradeIn (optional, can be multiple)
  │   ├─ Appraisal data
  │   ├─ Payoff information
  │   ├─ Title status
  │   └─ Disposition path
  ├─ Financing
  └─ F&I products
```

### 3.2 Key Financial Relationships

| Deal Field | Trade-In Impact |
|------------|-----------------|
| **Trade Allowance** | Customer-facing value (negotiation tool) |
| **ACV (Actual Cash Value)** | True market value (internal) |
| **Trade Equity** | ACV - Payoff = Equity (positive or negative) |
| **Deal Structure** | Equity reduces amount financed (or increases if negative) |
| **Cash to Customer** | If ACV > payoff, customer may receive cash |
| **Amount Financed** | Purchase price - down payment - trade equity |

### 3.3 Typical Data Flow

```
1. Customer provides trade-in info
   ↓
2. Appraisal conducted → ACV established
   ↓
3. Payoff verified (if lienholder exists)
   ↓
4. Trade equity calculated (ACV - payoff)
   ↓
5. Trade allowance negotiated (may differ from ACV)
   ↓
6. Trade-in attached to deal
   ↓
7. Deal structure calculated with trade
   ↓
8. Deal approved/finalized
   ↓
9. Trade-in enters post-sale workflow
   ↓
10. Title processing begins
```

### 3.4 Financial Impact Examples

**Positive Equity Example:**
| Field | Amount |
|-------|--------|
| ACV | R150,000 |
| Payoff | R100,000 |
| Equity | R50,000 |
| **Impact** | Reduces amount financed by R50,000 |

**Negative Equity Example:**
| Field | Amount |
|-------|--------|
| ACV | R80,000 |
| Payoff | R120,000 |
| Negative Equity | -R40,000 |
| **Impact** | Added to amount financed (rolled into new loan) |

### 3.5 Title and Lien Handling

| Scenario | Process |
|----------|---------|
| **No lien** | Customer provides title at delivery |
| **Active lien** | Dealership pays off lien, obtains title from lender |
| **Trade payoff > ACV** | Negative equity rolled into new loan |
| **Trade payoff < ACV** | Positive equity reduces new loan or cash to customer |

---

## 4. Post-Sale Trade-In Processing

### 4.1 Title Processing

1. **Title receipt** - Customer provides or dealership obtains from lender
2. **Title verification** - Confirm no issues (salvage, branded, etc.)
3. **Lien release** - If applicable, obtain lien release documentation
4. **Registration transfer** - Process DMV paperwork to dealer name

### 4.2 Inspection and Assessment

1. **Safety inspection** - Brakes, tires, lights, wipers
2. **Mechanical inspection** - Engine, transmission, suspension
3. **Emissions testing** - If required by jurisdiction
4. **Recall check** - NHTSA/manufacturer recall lookup
5. **Damage assessment** - Paint, body, glass, interior

### 4.3 Reconditioning Decision Matrix

| Decision Point | Retail Path | Wholesale Path |
|----------------|-------------|----------------|
| **Age/Mileage** | < 7 years, < 80k km (typical) | > 10 years, > 100k km |
| **Condition** | Good to excellent | Fair to poor |
| **Market demand** | High demand model | Slow-moving segment |
| **Recon cost** | < 10% of ACV | > 15% of ACV (often not worth it) |
| **Profit potential** | R30,000+ gross expected | < R15,000 gross |

### 4.4 Reconditioning Work Categories

1. **Mechanical repairs** - Address inspection findings
2. **Body work** - Dent removal, paint touch-up
3. **Detailing** - Deep clean, wax, interior shampoo
4. **Tire replacement** - If tread < 50%
5. **Fluid service** - Oil change, transmission flush if needed
6. **Accessory addition** - Floor mats, cargo cover, etc.

### 4.5 Cost Tracking Categories

- **Labor costs** - Service department charges
- **Parts costs** - OEM or aftermarket parts
- **Sublet costs** - Outside vendors (body shop, glass, etc.)
- **Detailing costs** - Professional detail or in-house
- **Total recon pack** - Sum of all reconditioning costs

### 4.6 Wholesale Disposition Process

1. **Wholesale decision** - Manager approval to wholesale
2. **Auction selection** - Manheim, ADESA, local auction
3. **Auction listing** - Photos, description, disclosures
4. **Transport arrangement** - Deliver to auction site
5. **Auction result** - Sold price, buyer info
6. **Payment receipt** - Auction proceeds (minus fees)
7. **Final P&L** - ACV - recon - auction fees vs sold price

---

## 5. Trade-In to Inventory Conversion

### 5.1 Data Transfer Fields

| Trade-In Field | Inventory Field | Notes |
|----------------|-----------------|-------|
| VIN | Stock VIN | Primary identifier |
| Year/Make/Model | Vehicle description | Core attributes |
| Mileage | Odometer reading | At acquisition |
| Exterior color | Color | Customer-facing |
| Interior color | Interior | Customer-facing |
| Trim level | Model/trim | Pricing differentiator |
| Options/packages | Equipment list | Detailed feature list |
| Condition notes | Internal notes | Not customer-facing |
| Appraisal photos | Initial photos | Before recon |
| ACV | Acquisition cost | Cost basis |
| Recon costs | Total cost | Cost basis + recon |

### 5.2 New Inventory Fields

| Field | Source | Purpose |
|-------|--------|---------|
| **Stock number** | Generated/assigned | Internal tracking ID |
| **Retail price** | Pricing tool/manager | Asking price |
| **Book value** | KBB/NADA retail | Market reference |
| **Cost** | ACV + recon | Profit calculation |
| **Days in inventory** | Date added | Aging metric |
| **Location** | Lot assignment | Physical location |
| **Internet price** | Retail - discount | Online listing price |
| **Vehicle history** | Purchased report | Carfax/AutoCheck |
| **Listing description** | Auto-generated + edit | Marketing copy |
| **Photo gallery** | Professional photos | Post-recon glamour shots |

### 5.3 Conversion Process

```
1. Trade-in marked "Ready for Retail"
   ↓
2. Manager approves conversion
   ↓
3. Stock number assigned
   ↓
4. Pricing analysis run (market comps)
   ↓
5. Retail price set
   ↓
6. Professional photos taken
   ↓
7. Listing description written
   ↓
8. Vehicle history report pulled
   ↓
9. Inventory record created
   ↓
10. Published to website/listing sites
   ↓
11. Available for sale
```

### 5.4 Pricing Strategies

**Market-Based Pricing (vAuto/ProfitTime model):**
- Analyze local market comps (same make/model/year/mileage)
- Calculate days supply (how many similar vehicles available)
- Price competitively based on market position
- Adjust for condition, options, color

**Cost-Plus Pricing (Traditional):**
- Cost basis (ACV + recon)
- Target gross profit (R30,000-R50,000 typical for SA market)
- Market adjustment (up or down based on demand)

### 5.5 Profit Calculation

```
Retail Gross Profit = Sold Price - (ACV + Recon Costs + Holding Costs)

Example:
- ACV: R150,000
- Recon: R15,000
- Holding: R2,000 (interest, insurance, etc.)
- Total Cost: R167,000
- Sold Price: R199,500
- Gross Profit: R32,500
```

---

## 6. Kanban/Pipeline Views for Trade-Ins

### 6.1 Modern DMS Trend

Leading modern DMS systems (especially cloud-based platforms) have adopted kanban-style boards for visual workflow management. This is common for:
- Reconditioning pipeline
- Title processing
- Wholesale disposition

### 6.2 Typical Kanban Columns

#### Reconditioning Pipeline Board
```
┌─────────────┬──────────────┬──────────────┬─────────────┬──────────────┐
│  Needs      │  Scheduled   │  In Service  │  In Detail  │   Ready      │
│  Inspection │  for Recon   │              │             │  for Sale    │
├─────────────┼──────────────┼──────────────┼─────────────┼──────────────┤
│ Trade #123  │ Trade #456   │ Trade #789   │ Trade #234  │ Trade #567   │
│ 2022 Civic  │ 2021 Camry   │ 2020 Hilux   │ 2019 Accord │ 2021 Fortuner│
│ 32k km      │ 28k km       │ 45k km       │ 55k km      │ 18k km       │
│ Day 1       │ Day 3        │ Day 5        │ Day 7       │ Day 8        │
└─────────────┴──────────────┴──────────────┴─────────────┴──────────────┘
```

#### Title Processing Board
```
┌──────────────┬──────────────┬──────────────┬──────────────┐
│  Pending     │  Payoff      │  Title       │   Title      │
│  Title       │  Sent        │  Received    │   Complete   │
├──────────────┼──────────────┼──────────────┼──────────────┤
│ Trade #123   │ Trade #456   │ Trade #789   │ Trade #234   │
│ Waiting doc  │ Sent 2/5     │ Recd 2/8     │ Ready        │
│ from cust    │ Wait 10 days │ Processing   │              │
└──────────────┴──────────────┴──────────────┴──────────────┘
```

#### Wholesale Disposition Board
```
┌──────────────┬──────────────┬──────────────┬──────────────┐
│  To          │  Listed      │  At          │   Sold       │
│  Wholesale   │  at Auction  │  Auction     │              │
├──────────────┼──────────────┼──────────────┼──────────────┤
│ Trade #123   │ Trade #456   │ Trade #789   │ Trade #234   │
│ Approved     │ Manheim      │ Sale 2/12    │ R85,000      │
│              │ Sale 2/15    │              │ P&L: -R5,000 │
└──────────────┴──────────────┴──────────────┴──────────────┘
```

### 6.3 Card Information

Each kanban card typically displays:
- Stock/trade number
- Year/make/model
- Mileage
- Days in current stage
- Assigned person (service advisor, detailer, etc.)
- Cost to date
- Alert flags (title hold, recall, etc.)

### 6.4 Drag-and-Drop Workflow

- Move cards between columns as status changes
- Automated actions on column change (e.g., moving to "In Service" creates work order)
- Color coding for urgency:
  - **Red:** > 10 days in stage
  - **Yellow:** 5-10 days
  - **Green:** < 5 days

### 6.5 Filters and Views

- Filter by vehicle type (cars, trucks, SUVs)
- Filter by age in workflow (show only > 7 days)
- Filter by assigned person
- Filter by location (if multi-location dealership)

---

## 7. Appraisal Tools Integration

### 7.1 Third-Party Valuation Providers

| Provider | Coverage | Integration Type |
|----------|----------|------------------|
| **Kelley Blue Book (KBB)** | Retail, trade-in, private party values | API, direct lookup |
| **Black Book** | Wholesale, retail values; auction data | API, direct lookup |
| **NADA Guides** | Average trade, clean retail values | API, direct lookup |
| **Manheim Market Report (MMR)** | Real-time auction values | API (requires subscription) |
| **Galves** | Canadian market values | API, direct lookup |
| **J.D. Power NADA** | Market insights, depreciation | API, reports |

### 7.2 Integration Patterns

#### Real-Time Lookup
1. Enter VIN or select year/make/model/trim
2. Enter mileage and zip code
3. API call to valuation provider
4. Return multiple values:
   - Trade-in value (rough/average/clean)
   - Retail value
   - Private party value
   - Wholesale value
5. Display in appraisal form
6. Manager selects appropriate value
7. Apply condition adjustments

#### Condition Adjustments
Most systems allow structured deductions/additions:
- **Excellent condition:** +5-10% above clean value
- **Rough condition:** -10-20% below average value
- **High mileage:** Deduction per 1,000 km over average
- **Damage:** Variable deduction based on severity
- **Needed repairs:** Estimate and deduct from value

### 7.3 Digital Appraisal Tools

#### Self-Appraisal (Customer-Facing)
- Widget on dealership website
- Customer enters VIN, mileage, condition
- Instant value estimate (often inflated to encourage visit)
- Lead capture (email, phone for follow-up)
- Appointment scheduling for in-person appraisal

#### Mobile Appraisal (Dealer-Facing)
- iOS/Android app for sales team
- Scan VIN barcode with camera
- Photo capture (damage, odometer, tires, etc.)
- Condition checklist (digital form)
- Instant valuation lookup
- Generate appraisal certificate
- Email to customer on-site

### 7.4 Advanced Features

#### Market Comp Analysis
- Find similar vehicles for sale locally
- Show days on market, price changes
- Identify market trends (appreciating/depreciating)

#### Equity Mining
- Match customer database against market values
- Identify customers with positive equity
- Generate outreach campaigns ("Your car is worth more!")

#### Trade-In Alerts
- Monitor customer equity position over time
- Alert when equity becomes positive
- Trigger marketing automation

---

## 8. Industry Best Practices

### 8.1 Speed to Market

**Target:** 5-7 days from trade-in to retail-ready

**Why it matters:**
- Every day in recon = depreciation loss (R500-1,000/day typical)
- Faster turnover = better ROI
- Fresh inventory sells faster

**How to achieve:**
1. Immediate disposition decision (retail vs wholesale)
2. Fast-track inspection (same day or next day)
3. Pre-scheduled recon slots
4. Dedicated recon manager
5. Daily recon meetings

### 8.2 Accurate Appraisals

**Target:** ACV within R7,500 of actual wholesale value

**Why it matters:**
- Overvaluing leads to losses on wholesale or slow retail sales
- Undervaluing loses deals to competitors

**How to achieve:**
1. Use multiple valuation sources
2. Inspect thoroughly before committing
3. Check local auction results weekly
4. Train appraisers on market conditions
5. Manager approval for values > R200k

### 8.3 Title Management

**Target:** 100% title receipt within 30 days

**Why it matters:**
- Can't sell/wholesale without title
- Increased holding costs
- Legal/compliance risks

**How to achieve:**
1. Collect title at delivery when possible
2. Track payoff processing daily
3. Follow up with lenders at 14 days
4. Use title management software
5. Assign dedicated title clerk

### 8.4 Reconditioning ROI

**Target:** Recon cost < 10% of retail price

**Why it matters:**
- High recon eats profit margin
- Indicates poor appraisal or wrong retail decision

**How to achieve:**
1. Estimate recon before committing to retail
2. Wholesale vehicles with > 15% recon cost
3. Negotiate better labor rates with service dept
4. Use aftermarket parts when appropriate
5. Avoid over-reconditioning (diminishing returns)

### 8.5 Wholesale Strategy

**Target:** Wholesale 30-40% of trade-ins

**Why it matters:**
- Not every trade belongs in retail inventory
- Fast wholesale turnover improves cash flow
- Reduces holding costs and depreciation

**When to wholesale:**
- Age > 10 years or mileage > 100k km
- Branded title (salvage, flood, etc.)
- High recon cost (> 15% of value)
- Slow-moving segment
- Duplicate inventory (already have similar vehicle)

### 8.6 Metrics to Track

| Metric | Target | Why It Matters |
|--------|--------|----------------|
| **Avg days to retail-ready** | < 7 days | Speed to market |
| **Trade-in turn rate** | < 45 days | Inventory velocity |
| **Recon cost % of retail** | < 10% | Profitability |
| **Title receipt rate** | > 95% in 30 days | Compliance/salability |
| **Wholesale %** | 30-40% | Right-sizing retail inventory |
| **Avg gross profit (retail)** | R30,000-50,000 | Profitability |
| **Avg loss (wholesale)** | < R7,500 | Appraisal accuracy |

### 8.7 Organizational Structure

**Dedicated Trade-In Manager:**
- Oversees all trade-ins from appraisal to disposition
- Makes retail vs wholesale decisions
- Monitors recon pipeline
- Tracks title processing
- Reports on metrics

**Recon Coordinator:**
- Schedules service work
- Tracks vendor appointments
- Coordinates detailing
- Monitors costs
- Ensures quality

**Title Clerk:**
- Processes title transfers
- Tracks payoffs
- Manages DMV paperwork
- Resolves title issues

---

## 9. Implementation Recommendations

### 9.1 Data Model Essentials

```typescript
interface TradeIn {
  // Core identity
  id: string
  dealId: string | null
  tenantId: string

  // Vehicle details
  vin: string
  year: number
  make: string
  model: string
  trim: string
  mileage: number
  exteriorColor: string
  interiorColor: string

  // Appraisal
  appraisalDate: Date
  appraisedBy: string
  actualCashValue: number       // ACV (true value)
  tradeAllowance: number        // Customer-facing value
  condition: ConditionRating
  appraisalNotes: string
  appraisalPhotos: string[]

  // Lien/Payoff
  hasLien: boolean
  lienholder: string | null
  payoffAmount: number | null
  tradeEquity: number           // ACV - payoff

  // Title processing
  titleStatus: TitleStatus
  titleReceivedDate: Date | null

  // Disposition
  dispositionPath: DispositionPath
  dispositionStatus: TradeInStatus

  // Reconditioning
  reconWorkOrders: WorkOrder[]
  totalReconCost: number

  // Inventory conversion
  inventoryId: string | null
  stockNumber: string | null
  retailPrice: number | null

  // Wholesale
  wholesaleMethod: WholesaleMethod | null
  wholesaleBuyer: string | null
  wholesalePrice: number | null

  // Financial
  finalProfit: number | null
}
```

### 9.2 Status Workflow

```typescript
enum TradeInStatus {
  // Appraisal phase
  PENDING_APPRAISAL = 'pending_appraisal',
  APPRAISAL_COMPLETE = 'appraisal_complete',

  // Deal phase
  ATTACHED_TO_DEAL = 'attached_to_deal',
  DEAL_PENDING = 'deal_pending',

  // Post-sale (retail path)
  TITLE_PENDING = 'title_pending',
  NEEDS_INSPECTION = 'needs_inspection',
  RECON_SCHEDULED = 'recon_scheduled',
  IN_RECON = 'in_recon',
  RECON_COMPLETE = 'recon_complete',
  READY_FOR_INVENTORY = 'ready_for_inventory',
  IN_INVENTORY = 'in_inventory',

  // Post-sale (wholesale path)
  TO_WHOLESALE = 'to_wholesale',
  LISTED_AUCTION = 'listed_auction',
  AT_AUCTION = 'at_auction',
  WHOLESALE_SOLD = 'wholesale_sold',

  // Final
  CLOSED = 'closed',
}
```

### 9.3 UI Components Needed

1. **Kanban boards** for reconditioning and title processing pipelines
2. **Deal integration** - trade-in section within deal detail page
3. **Photo gallery** - before/after comparison
4. **Cost tracking** - running total of recon costs
5. **Valuation lookup** - integrate with market data API
6. **Profit calculator** - real-time P&L as costs accumulate

---

## 10. Confidence Assessment & Gaps

### 10.1 Confidence Levels

| Topic | Confidence | Notes |
|-------|------------|-------|
| Trade-in workflow stages | MEDIUM | Standard industry patterns |
| DMS features | LOW | Vendor-specific, may have evolved |
| Deal integration | MEDIUM | Core financial relationship is standard |
| Post-sale processing | MEDIUM | Operational patterns well-established |
| Inventory conversion | MEDIUM | Standard processes |
| Kanban views | MEDIUM | Modern UX trend, adoption varies |
| Appraisal integration | MEDIUM | Valuation providers are established |
| Best practices | MEDIUM | Industry-standard KPIs and targets |

### 10.2 Research Gaps

1. **2026 DMS Platform Features** - Current state of cloud-native platforms, AI/ML integration
2. **Integration Standards** - Current API standards, real-time vs batch processing
3. **AI/ML in Appraisals** - Computer vision for damage assessment, predictive pricing
4. **Customer-Facing Features** - Mobile app sophistication, instant offer platforms

### 10.3 Verification Recommendations

1. Review current DMS vendor documentation (CDK, Reynolds, Dealertrack, DealerSocket)
2. Check valuation provider APIs (KBB, Black Book, Manheim)
3. Interview dealership personnel for real-world workflows
4. Research consumer-facing trade-in platforms (Carvana, Vroom, CarMax models)

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-11 | Claude Code | Initial research documentation |
