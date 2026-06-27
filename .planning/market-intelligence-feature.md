# Market Intelligence Feature - Implementation Plan

## Overview

Replace the current Inventory Intelligence Agent with a **Market Intelligence Agent** that scrapes real vehicle listings from South African automotive marketplaces (AutoTrader.co.za, Cars.co.za) and compares them against your inventory to provide genuine market pricing insights.

---

## Phase 1: Database Schema

### New Tables Required

```prisma
// Cached market listings from external sources
model MarketListing {
  id              String   @id @default(uuid())
  tenantId        String   @map("tenant_id")

  // Source info
  source          String   // 'autotrader' | 'cars_co_za' | 'webuycars' | 'facebook'
  externalId      String   @map("external_id") // Listing ID from source
  sourceUrl       String   @map("source_url")

  // Vehicle info
  make            String
  model           String
  variant         String?
  year            Int
  price           Decimal  @db.Decimal(12, 2)
  mileage         Int?     // in km

  // Additional specs
  transmission    String?  // 'manual' | 'automatic'
  fuelType        String?  @map("fuel_type") // 'petrol' | 'diesel' | 'electric' | 'hybrid'
  bodyType        String?  @map("body_type")
  color           String?
  condition       String?  // 'new' | 'used' | 'demo'

  // Seller info
  sellerType      String   @map("seller_type") // 'dealer' | 'private'
  sellerName      String?  @map("seller_name")
  location        String?  // Province or city

  // Listing metadata
  listingDate     DateTime? @map("listing_date")
  imageUrl        String?   @map("image_url")
  description     String?   @db.Text

  // Scrape metadata
  scrapedAt       DateTime  @default(now()) @map("scraped_at")
  expiresAt       DateTime  @map("expires_at") // When to consider data stale
  isActive        Boolean   @default(true) @map("is_active")

  // Indexes
  @@unique([source, externalId])
  @@index([tenantId, make, model, year])
  @@index([make, model, year, price])
  @@index([scrapedAt])
  @@map("market_listings")
}

// Vehicle market comparison results
model VehicleMarketComparison {
  id              String   @id @default(uuid())
  tenantId        String   @map("tenant_id")
  vehicleId       String   @map("vehicle_id")

  // Comparison results
  marketAverage   Decimal  @map("market_average") @db.Decimal(12, 2)
  marketMedian    Decimal  @map("market_median") @db.Decimal(12, 2)
  marketLow       Decimal  @map("market_low") @db.Decimal(12, 2)
  marketHigh      Decimal  @map("market_high") @db.Decimal(12, 2)
  listingsCount   Int      @map("listings_count")

  // Price position
  priceDeviation  Decimal  @map("price_deviation") @db.Decimal(5, 2) // Percentage
  pricePosition   String   @map("price_position") // 'below' | 'average' | 'above'

  // Comparison metadata
  comparedAt      DateTime @default(now()) @map("compared_at")
  validUntil      DateTime @map("valid_until")

  // AI analysis
  aiAnalysis      String?  @map("ai_analysis") @db.Text
  aiConfidence    Float?   @map("ai_confidence")

  // Relations
  vehicle         Vehicle  @relation(fields: [vehicleId], references: [id])
  listings        Json     // Array of matching listing IDs with relevance scores

  @@index([tenantId, vehicleId])
  @@index([vehicleId, comparedAt])
  @@map("vehicle_market_comparisons")
}
```

---

## Phase 2: Backend Implementation

### 2.1 Scraper Service

**Location:** `/backend/src/modules/automotive/marketing-hub/integrations/scrapers/`

```
scrapers/
├── base.scraper.ts           # Abstract base class
├── autotrader.scraper.ts     # AutoTrader.co.za implementation
├── cars-co-za.scraper.ts     # Cars.co.za implementation
├── scraper.service.ts        # Orchestrates multiple scrapers
└── types.ts                  # Shared types
```

#### Base Scraper Interface

```typescript
interface ScrapedListing {
  externalId: string;
  source: 'autotrader' | 'cars_co_za';
  sourceUrl: string;

  make: string;
  model: string;
  variant?: string;
  year: number;
  price: number;
  mileage?: number;

  transmission?: 'manual' | 'automatic';
  fuelType?: 'petrol' | 'diesel' | 'electric' | 'hybrid';
  bodyType?: string;
  color?: string;
  condition?: 'new' | 'used' | 'demo';

  sellerType: 'dealer' | 'private';
  sellerName?: string;
  location?: string;

  listingDate?: Date;
  imageUrl?: string;
  description?: string;
}

interface SearchCriteria {
  make: string;
  model: string;
  yearFrom?: number;
  yearTo?: number;
  mileageMax?: number;
  province?: string;
}

abstract class BaseScraper {
  abstract source: string;
  abstract searchListings(criteria: SearchCriteria): Promise<ScrapedListing[]>;
  abstract getListingDetails(url: string): Promise<ScrapedListing | null>;

  // Common utilities
  protected async fetchWithRetry(url: string, retries: number = 3): Promise<string>;
  protected parsePrice(priceStr: string): number;
  protected parseMileage(mileageStr: string): number;
}
```

#### AutoTrader.co.za Scraper

Based on research, AutoTrader SA uses these URL patterns:
- Search: `https://www.autotrader.co.za/cars-for-sale/{make}/{model}?year={year}`
- Filters: `?price=0-to-500000&mileage=0-to-100000`

Key data points available:
- Price, Year, Make, Model, Variant
- Mileage, Transmission, Fuel Type
- Body Type, Color, Doors
- Dealer/Private, Location (Province/City)
- Listing date, Images

#### Cars.co.za Scraper

URL pattern: `https://www.cars.co.za/usedcars/{Make}/{Model}/`

Similar data points available.

### 2.2 Market Intelligence Agent

**Location:** `/backend/src/modules/automotive/marketing-hub/research/agents/market-intelligence.agent.ts`

**Replaces:** `inventory-intelligence.agent.ts`

```typescript
class MarketIntelligenceAgent extends BaseResearchAgent {
  protected agentId = 'market-intelligence';
  protected agentName = 'Market Intelligence';
  protected description = 'Scrapes external marketplaces to compare your inventory against real market prices';

  async analyze(ctx: TenantContext): Promise<GeneratedInsight[]> {
    // 1. Get all IN_STOCK vehicles
    const vehicles = await this.getInventoryVehicles(ctx);

    // 2. For each vehicle, scrape market listings
    for (const vehicle of vehicles) {
      const listings = await this.scrapeMarketListings(vehicle);

      // 3. Store scraped listings in MarketListing table
      await this.storeListings(ctx, listings);

      // 4. Calculate market comparison
      const comparison = this.calculateComparison(vehicle, listings);

      // 5. Store comparison in VehicleMarketComparison
      await this.storeComparison(ctx, vehicle.id, comparison);

      // 6. Generate insight with AI analysis
      const insight = await this.generateInsight(ctx, vehicle, comparison, listings);
      insights.push(insight);
    }

    return insights;
  }
}
```

### 2.3 Comparison Logic

```typescript
interface MarketComparison {
  marketAverage: number;
  marketMedian: number;
  marketLow: number;
  marketHigh: number;
  listingsCount: number;
  priceDeviation: number;      // % difference from average
  pricePosition: 'below' | 'average' | 'above';

  // Matched listings with relevance
  matchedListings: Array<{
    listing: ScrapedListing;
    relevanceScore: number;    // 0-100
    adjustments: string[];     // e.g., "Lower mileage (+R15,000)"
  }>;
}

function calculateComparison(vehicle: Vehicle, listings: ScrapedListing[]): MarketComparison {
  // Score each listing by relevance
  const scored = listings.map(listing => ({
    listing,
    relevanceScore: calculateRelevance(vehicle, listing),
    adjustments: calculateAdjustments(vehicle, listing),
  }));

  // Filter to relevant listings (score > 60)
  const relevant = scored.filter(s => s.relevanceScore > 60);

  // Calculate stats from relevant listings
  const prices = relevant.map(r => r.listing.price);

  return {
    marketAverage: average(prices),
    marketMedian: median(prices),
    marketLow: Math.min(...prices),
    marketHigh: Math.max(...prices),
    listingsCount: relevant.length,
    priceDeviation: ((vehicle.listPrice - average(prices)) / average(prices)) * 100,
    pricePosition: determinePosition(vehicle.listPrice, prices),
    matchedListings: scored.slice(0, 10), // Top 10
  };
}

function calculateRelevance(vehicle: Vehicle, listing: ScrapedListing): number {
  let score = 100;

  // Year difference (max 10 points deduction per year)
  score -= Math.abs(vehicle.year - listing.year) * 10;

  // Mileage difference (1 point per 5,000km difference)
  if (vehicle.mileage && listing.mileage) {
    const mileageDiff = Math.abs(vehicle.mileage - listing.mileage);
    score -= Math.min(mileageDiff / 5000, 20);
  }

  // Variant match bonus
  if (vehicle.variant && listing.variant?.toLowerCase().includes(vehicle.variant.toLowerCase())) {
    score += 10;
  }

  // Transmission match
  if (vehicle.transmission !== listing.transmission) {
    score -= 5;
  }

  return Math.max(0, Math.min(100, score));
}

function calculateAdjustments(vehicle: Vehicle, listing: ScrapedListing): string[] {
  const adjustments: string[] = [];

  // Mileage adjustment
  if (vehicle.mileage && listing.mileage) {
    const diff = listing.mileage - vehicle.mileage;
    if (Math.abs(diff) > 10000) {
      const direction = diff > 0 ? 'Higher' : 'Lower';
      adjustments.push(`${direction} mileage (${Math.abs(diff).toLocaleString()}km)`);
    }
  }

  // Year adjustment
  if (listing.year !== vehicle.year) {
    adjustments.push(`${listing.year > vehicle.year ? 'Newer' : 'Older'} model (${listing.year})`);
  }

  // Seller type
  if (listing.sellerType === 'private') {
    adjustments.push('Private seller (typically 10-15% lower)');
  }

  return adjustments;
}
```

### 2.4 AI Analysis Prompt

```typescript
const prompt = `You are an automotive market analyst. Analyze this vehicle's market position:

**Your Vehicle:**
- ${vehicle.year} ${vehicle.make} ${vehicle.model} ${vehicle.variant || ''}
- Price: R${vehicle.listPrice.toLocaleString()}
- Mileage: ${vehicle.mileage?.toLocaleString() || 'Unknown'} km
- Condition: ${vehicle.condition || 'Used'}

**Market Data (${comparison.listingsCount} similar listings found):**
- Market Average: R${comparison.marketAverage.toLocaleString()}
- Market Range: R${comparison.marketLow.toLocaleString()} - R${comparison.marketHigh.toLocaleString()}
- Your Price vs Market: ${comparison.priceDeviation > 0 ? '+' : ''}${comparison.priceDeviation.toFixed(1)}%

**Top Comparable Listings:**
${comparison.matchedListings.slice(0, 5).map((m, i) => `
${i + 1}. ${m.listing.year} ${m.listing.make} ${m.listing.model} - R${m.listing.price.toLocaleString()}
   - ${m.listing.mileage?.toLocaleString() || '?'} km | ${m.listing.sellerType} | ${m.listing.location}
   - Relevance: ${m.relevanceScore}% ${m.adjustments.length ? `| Factors: ${m.adjustments.join(', ')}` : ''}
`).join('')}

Provide:
1. A 2-3 sentence market position analysis
2. Specific pricing recommendation with reasoning
3. Key factors affecting comparison (if mileage, variant, or condition significantly impact the comparison)

Format as JSON:
{
  "analysis": "...",
  "recommendation": "...",
  "keyFactors": ["...", "..."],
  "suggestedPrice": number,
  "confidence": 0.0-1.0
}`;
```

---

## Phase 3: Frontend Implementation

### 3.1 Update InsightsTab Component

**Location:** `/frontend/src/components/vehicle-detail/tabs/InsightsTab.tsx`

Add a new section for Market Comparison that shows:

```tsx
interface MarketComparisonProps {
  vehicleId: string;
  comparison: VehicleMarketComparison;
}

function MarketComparisonCard({ vehicleId, comparison }: MarketComparisonProps) {
  return (
    <Card>
      {/* Header with price position */}
      <CardHeader>
        <div className="flex justify-between items-center">
          <div>
            <h3>Market Comparison</h3>
            <p className="text-sm text-muted-foreground">
              Based on {comparison.listingsCount} similar listings
            </p>
          </div>
          <PricePositionBadge position={comparison.pricePosition} deviation={comparison.priceDeviation} />
        </div>
      </CardHeader>

      <CardContent>
        {/* Price Stats Bar */}
        <PriceRangeBar
          low={comparison.marketLow}
          average={comparison.marketAverage}
          high={comparison.marketHigh}
          yourPrice={comparison.yourPrice}
        />

        {/* AI Analysis */}
        <div className="bg-blue-50 p-4 rounded-lg mt-4">
          <p className="text-sm">{comparison.aiAnalysis}</p>
        </div>

        {/* Comparable Listings */}
        <div className="mt-4">
          <h4 className="text-sm font-medium mb-2">Comparable Listings</h4>
          {comparison.matchedListings.map(listing => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>

        {/* Price Distribution Chart */}
        <PriceDistributionChart listings={comparison.matchedListings} yourPrice={yourPrice} />
      </CardContent>
    </Card>
  );
}
```

### 3.2 Listing Card Component

```tsx
function ListingCard({ listing, relevance }: { listing: ScrapedListing; relevance: MatchedListing }) {
  return (
    <div className="border rounded-lg p-3 mb-2 hover:bg-muted/50">
      <div className="flex gap-3">
        {/* Thumbnail */}
        {listing.imageUrl && (
          <img src={listing.imageUrl} className="w-20 h-14 object-cover rounded" />
        )}

        <div className="flex-1 min-w-0">
          {/* Source badge + Title */}
          <div className="flex items-center gap-2">
            <SourceBadge source={listing.source} />
            <span className="font-medium text-sm truncate">
              {listing.year} {listing.make} {listing.model} {listing.variant}
            </span>
          </div>

          {/* Details row */}
          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
            <span>{listing.mileage?.toLocaleString()} km</span>
            <span>{listing.sellerType === 'dealer' ? 'Dealer' : 'Private'}</span>
            <span>{listing.location}</span>
            <span>{formatDistanceToNow(listing.listingDate)} ago</span>
          </div>

          {/* Adjustments/Factors */}
          {relevance.adjustments.length > 0 && (
            <div className="flex gap-1 mt-1 flex-wrap">
              {relevance.adjustments.map((adj, i) => (
                <Badge key={i} variant="outline" className="text-[10px]">
                  {adj}
                </Badge>
              ))}
            </div>
          )}
        </div>

        {/* Price + Relevance */}
        <div className="text-right">
          <div className="font-semibold">R{listing.price.toLocaleString()}</div>
          <div className="text-xs text-muted-foreground">
            {relevance.relevanceScore}% match
          </div>
        </div>
      </div>

      {/* External link */}
      <a
        href={listing.sourceUrl}
        target="_blank"
        className="text-xs text-blue-600 hover:underline mt-2 inline-flex items-center gap-1"
      >
        View on {listing.source === 'autotrader' ? 'AutoTrader' : 'Cars.co.za'}
        <ExternalLink className="h-3 w-3" />
      </a>
    </div>
  );
}
```

### 3.3 Price Range Visualization

```tsx
function PriceRangeBar({ low, average, high, yourPrice }: PriceRangeProps) {
  // Calculate position percentages
  const range = high - low;
  const avgPosition = ((average - low) / range) * 100;
  const yourPosition = ((yourPrice - low) / range) * 100;

  return (
    <div className="relative h-8 bg-gray-100 rounded-full overflow-hidden">
      {/* Gradient bar */}
      <div className="absolute inset-0 bg-gradient-to-r from-green-400 via-yellow-400 to-red-400" />

      {/* Average marker */}
      <div
        className="absolute top-0 bottom-0 w-0.5 bg-gray-800"
        style={{ left: `${avgPosition}%` }}
      />

      {/* Your price marker */}
      <div
        className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-blue-600 rounded-full border-2 border-white shadow"
        style={{ left: `${Math.min(100, Math.max(0, yourPosition))}%` }}
      />

      {/* Labels */}
      <div className="absolute -bottom-5 left-0 text-xs">R{low.toLocaleString()}</div>
      <div className="absolute -bottom-5 right-0 text-xs">R{high.toLocaleString()}</div>
    </div>
  );
}
```

### 3.4 Price Distribution Chart

```tsx
function PriceDistributionChart({ listings, yourPrice }: DistributionProps) {
  // Group listings into price buckets
  const buckets = createPriceBuckets(listings);

  return (
    <div className="mt-4">
      <h4 className="text-xs font-medium text-muted-foreground mb-2">Price Distribution</h4>
      <div className="flex items-end gap-1 h-20">
        {buckets.map((bucket, i) => (
          <div key={i} className="flex-1 flex flex-col items-center">
            <div
              className={cn(
                "w-full rounded-t",
                bucket.includesYourPrice ? "bg-blue-500" : "bg-gray-300"
              )}
              style={{ height: `${(bucket.count / maxCount) * 100}%`, minHeight: bucket.count > 0 ? 4 : 0 }}
            />
            <span className="text-[9px] text-muted-foreground mt-1">
              {bucket.count}
            </span>
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
        <span>R{buckets[0].rangeStart.toLocaleString()}</span>
        <span>R{buckets[buckets.length - 1].rangeEnd.toLocaleString()}</span>
      </div>
    </div>
  );
}
```

---

## Phase 4: API Endpoints

### New Endpoints

```typescript
// Get market comparison for a vehicle
GET /api/automotive/marketing-hub/market-intelligence/vehicles/:vehicleId/comparison
Response: {
  comparison: VehicleMarketComparison;
  listings: ScrapedListing[];
}

// Trigger market scan for a vehicle
POST /api/automotive/marketing-hub/market-intelligence/vehicles/:vehicleId/scan
Response: {
  jobId: string;
  status: 'queued' | 'processing';
}

// Get all cached market listings matching criteria
GET /api/automotive/marketing-hub/market-intelligence/listings
Query: { make, model, yearFrom, yearTo, source }
Response: {
  listings: ScrapedListing[];
  total: number;
}
```

---

## Phase 5: Implementation Order

### Step 1: Database Schema (1 task)
- [ ] Add `MarketListing` and `VehicleMarketComparison` models to Prisma schema
- [ ] Run migration

### Step 2: Scraper Infrastructure (3 tasks)
- [ ] Create `base.scraper.ts` with common utilities
- [ ] Implement `autotrader.scraper.ts`
- [ ] Implement `cars-co-za.scraper.ts`
- [ ] Create `scraper.service.ts` to orchestrate

### Step 3: Market Intelligence Agent (2 tasks)
- [ ] Create `market-intelligence.agent.ts`
- [ ] Update agent registry to replace/add the new agent
- [ ] Implement comparison calculation logic
- [ ] Add AI analysis integration

### Step 4: API Layer (1 task)
- [ ] Create controller, service, routes for market intelligence
- [ ] Add endpoints for comparison retrieval and manual scan

### Step 5: Frontend - Hooks & Types (1 task)
- [ ] Add types for `MarketListing`, `VehicleMarketComparison`
- [ ] Create `useMarketComparison` hook
- [ ] Create `useMarketListings` hook

### Step 6: Frontend - InsightsTab Enhancement (2 tasks)
- [ ] Create `MarketComparisonCard` component
- [ ] Create `ListingCard` component
- [ ] Create `PriceRangeBar` component
- [ ] Create `PriceDistributionChart` component
- [ ] Integrate into InsightsTab

---

## Technical Considerations

### Rate Limiting & Caching
- Cache scraped listings for 24-48 hours
- Rate limit: Max 1 request per second per source
- Implement exponential backoff on failures

### Error Handling
- If scraping fails, fall back to cached data
- Show "Data may be stale" warning if cache is old
- Log all scraping failures for monitoring

### Anti-Bot Measures
- Rotate User-Agent strings
- Add random delays between requests
- Consider using a proxy pool for production

### Data Freshness
- Show "Last updated: X hours ago" on comparisons
- Auto-refresh button for users
- Background job to refresh popular make/model combinations

---

## UI Mockup Summary

```
┌─────────────────────────────────────────────────────────────────────┐
│ Market Comparison                               [Refresh] [Details] │
│ Based on 15 similar listings from AutoTrader, Cars.co.za           │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│ Your Price: R457,999        Status: UNDERPRICED (-6.8%)            │
│                                                                     │
│ ┌─────────────────────────────────────────────────────────────────┐│
│ │ R380k ░░░░░░░░░░░●░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ R580k   ││
│ │       Low      You    Avg                              High     ││
│ └─────────────────────────────────────────────────────────────────┘│
│                                                                     │
│ 💡 AI Analysis:                                                     │
│ Your 2022 Hilux is priced competitively at R457,999, which is      │
│ 6.8% below the market average of R491,200. Given the similar       │
│ mileage to comparable listings, you may have room to increase...   │
│                                                                     │
├─────────────────────────────────────────────────────────────────────┤
│ Comparable Listings                                                 │
│                                                                     │
│ ┌─────────────────────────────────────────────────────────────────┐│
│ │ [IMG] AutoTrader | 2022 Hilux 2.8 GD-6 Legend    R519,900      ││
│ │       45,000km | Dealer | Gauteng        ⚠️ Lower mileage      ││
│ │       Listed 5 days ago                  92% match             ││
│ │       [View on AutoTrader →]                                    ││
│ └─────────────────────────────────────────────────────────────────┘│
│ ┌─────────────────────────────────────────────────────────────────┐│
│ │ [IMG] Cars.co.za | 2022 Hilux 2.8 GD-6 Raider   R479,000       ││
│ │       62,000km | Dealer | Western Cape   ✓ Similar mileage     ││
│ │       Listed 12 days ago                 88% match             ││
│ │       [View on Cars.co.za →]                                    ││
│ └─────────────────────────────────────────────────────────────────┘│
│ ┌─────────────────────────────────────────────────────────────────┐│
│ │ [IMG] AutoTrader | 2021 Hilux 2.8 GD-6          R445,000       ││
│ │       78,000km | Private | Gauteng       ⚠️ Older + higher km  ││
│ │       Listed 3 days ago                  71% match             ││
│ │       [View on AutoTrader →]                                    ││
│ └─────────────────────────────────────────────────────────────────┘│
│                                                                     │
│ [Show all 15 listings...]                                          │
│                                                                     │
├─────────────────────────────────────────────────────────────────────┤
│ Price Distribution (15 listings)                                    │
│                                                                     │
│ R400k ████░░░░░░░░░░░░░░░░░░░░░░░░ 2                               │
│ R450k ████████████░░░░░░░░░░░░░░░░ 5  ← You                        │
│ R500k ████████████████░░░░░░░░░░░░ 6                               │
│ R550k ████░░░░░░░░░░░░░░░░░░░░░░░░ 2                               │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Sources Referenced

- [AutoTrader.co.za Scraper - Apify](https://apify.com/fayoussef/autotrader-co-za-scraper)
- [AutoTrader Intelligence AI Platform](https://ai-impact.co.za/autotrader-intelligence-redefines-the-way-south-africans-buy-and-sell-cars/)
- [ScrapingBee AutoTrader API](https://www.scrapingbee.com/scrapers/autotrader-api/)
