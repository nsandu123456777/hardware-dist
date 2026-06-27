/**
 * Market Service
 *
 * Manages market intelligence data:
 * - Market comparisons for vehicles
 * - Cached market listings
 * - Market scraping operations
 */

import type { TenantContext } from '../services/base.service.js';
import { BaseService } from '../services/base.service.js'
import type {
  ScrapedListing,
  SearchCriteria} from '../integrations/scrapers/index.js';
import {
  scraperService,
  MarketComparisonResult
} from '../integrations/scrapers/index.js'

export interface MarketListingResponse {
  id: string
  source: string
  sourceUrl: string
  make: string
  model: string
  variant: string | null
  year: number
  price: number
  mileage: number | null
  transmission: string | null
  fuelType: string | null
  bodyType: string | null
  color: string | null
  condition: string | null
  sellerType: string
  sellerName: string | null
  location: string | null
  imageUrl: string | null
  listingDate: Date | null
  scrapedAt: Date
}

export interface VehicleMarketComparisonResponse {
  id: string
  vehicleId: string
  vehiclePrice: number
  marketAverage: number
  marketMedian: number
  marketLow: number
  marketHigh: number
  listingsCount: number
  priceDeviation: number
  pricePosition: 'below' | 'average' | 'above'
  matchedListings: any[]
  aiAnalysis: string | null
  aiRecommendation: string | null
  suggestedPrice: number | null
  aiConfidence: number | null
  comparedAt: Date
  validUntil: Date
}

/**
 * Service for managing market intelligence data
 */
export class MarketService extends BaseService {
  constructor() {
    super('MarketService')
  }

  /**
   * Get latest market comparison for a vehicle
   */
  async getVehicleComparison(ctx: TenantContext, vehicleId: string): Promise<VehicleMarketComparisonResponse | null> {
    this.logStart('getVehicleComparison', ctx, { vehicleId })

    const comparison = await this.prisma.vehicleMarketComparison.findFirst({
      where: {
        tenantId: ctx.tenantId,
        vehicleId,
        validUntil: { gt: new Date() },
      },
      orderBy: { comparedAt: 'desc' },
    })

    if (!comparison) {
      return null
    }

    return this.mapComparison(comparison)
  }

  /**
   * Get all market comparisons for a vehicle (history)
   */
  async getVehicleComparisonHistory(
    ctx: TenantContext,
    vehicleId: string,
    limit: number = 10
  ): Promise<VehicleMarketComparisonResponse[]> {
    this.logStart('getVehicleComparisonHistory', ctx, { vehicleId, limit })

    const comparisons = await this.prisma.vehicleMarketComparison.findMany({
      where: {
        tenantId: ctx.tenantId,
        vehicleId,
      },
      orderBy: { comparedAt: 'desc' },
      take: limit,
    })

    return comparisons.map(this.mapComparison)
  }

  /**
   * Get market listings for a specific search criteria
   */
  async getMarketListings(ctx: TenantContext, criteria: SearchCriteria): Promise<MarketListingResponse[]> {
    this.logStart('getMarketListings', ctx, { criteria })

    const listings = await scraperService.getCachedListings(ctx, criteria)

    return listings.map(this.mapListing)
  }

  /**
   * Trigger a market scan for a specific vehicle
   */
  async scanVehicle(ctx: TenantContext, vehicleId: string): Promise<VehicleMarketComparisonResponse | null> {
    this.logStart('scanVehicle', ctx, { vehicleId })

    // Get vehicle details
    const vehicle = await this.prisma.vehicle.findFirst({
      where: {
        id: vehicleId,
        tenantId: ctx.tenantId,
        deletedAt: null,
      },
      select: {
        id: true,
        make: true,
        model: true,
        variant: true,
        year: true,
        listPrice: true,
        mileage: true,
        condition: true,
        transmission: true,
        fuelType: true,
      },
    })

    if (!vehicle) {
      throw new Error(`Vehicle ${vehicleId} not found`)
    }

    if (!vehicle.listPrice) {
      throw new Error('Vehicle has no list price set')
    }

    // Build search criteria
    const criteria: SearchCriteria = {
      make: vehicle.make,
      model: vehicle.model,
      yearFrom: vehicle.year - 1,
      yearTo: vehicle.year + 1,
      mileageMax: vehicle.mileage ? Math.round(vehicle.mileage * 1.5) : undefined,
    }

    // Scrape listings
    const listings = await scraperService.scrapeAllSources(ctx, criteria)

    if (listings.length > 0) {
      await scraperService.storeListings(ctx, listings)
    }

    if (listings.length === 0) {
      this.logger.warn({ vehicleId, criteria }, 'No market listings found')
      return null
    }

    // Calculate comparison
    const comparison = scraperService.calculateComparison(
      vehicle.id,
      Number(vehicle.listPrice),
      vehicle.mileage || undefined,
      vehicle.year,
      vehicle.transmission || undefined,
      listings
    )

    // Store comparison
    await scraperService.storeComparison(ctx, comparison)

    // Return latest comparison
    return this.getVehicleComparison(ctx, vehicleId)
  }

  /**
   * Get market statistics across all comparisons
   */
  async getMarketStats(ctx: TenantContext): Promise<{
    totalComparisons: number
    totalListings: number
    avgPriceDeviation: number
    vehiclesAboveMarket: number
    vehiclesBelowMarket: number
    vehiclesAtMarket: number
    lastScanAt: Date | null
  }> {
    this.logStart('getMarketStats', ctx)

    // Get valid comparisons
    const comparisons = await this.prisma.vehicleMarketComparison.findMany({
      where: {
        tenantId: ctx.tenantId,
        validUntil: { gt: new Date() },
      },
      orderBy: { comparedAt: 'desc' },
    })

    // Get unique vehicles (latest comparison per vehicle)
    const vehicleComparisons = new Map<string, (typeof comparisons)[0]>()
    for (const comp of comparisons) {
      if (!vehicleComparisons.has(comp.vehicleId)) {
        vehicleComparisons.set(comp.vehicleId, comp)
      }
    }

    const uniqueComparisons = Array.from(vehicleComparisons.values())

    // Count listings
    const listingCount = await this.prisma.marketListing.count({
      where: {
        tenantId: ctx.tenantId,
        isActive: true,
        expiresAt: { gt: new Date() },
      },
    })

    // Calculate stats
    const avgDeviation =
      uniqueComparisons.length > 0
        ? uniqueComparisons.reduce((sum, c) => sum + Number(c.priceDeviation), 0) / uniqueComparisons.length
        : 0

    return {
      totalComparisons: uniqueComparisons.length,
      totalListings: listingCount,
      avgPriceDeviation: Math.round(avgDeviation * 100) / 100,
      vehiclesAboveMarket: uniqueComparisons.filter((c) => c.pricePosition === 'above').length,
      vehiclesBelowMarket: uniqueComparisons.filter((c) => c.pricePosition === 'below').length,
      vehiclesAtMarket: uniqueComparisons.filter((c) => c.pricePosition === 'average').length,
      lastScanAt: comparisons.length > 0 ? comparisons[0].comparedAt : null,
    }
  }

  /**
   * Map database comparison to response
   */
  private mapComparison(comp: any): VehicleMarketComparisonResponse {
    return {
      id: comp.id,
      vehicleId: comp.vehicleId,
      vehiclePrice: Number(comp.vehiclePrice),
      marketAverage: Number(comp.marketAverage),
      marketMedian: Number(comp.marketMedian),
      marketLow: Number(comp.marketLow),
      marketHigh: Number(comp.marketHigh),
      listingsCount: comp.listingsCount,
      priceDeviation: Number(comp.priceDeviation),
      pricePosition: comp.pricePosition as 'below' | 'average' | 'above',
      matchedListings: (comp.matchedListings as any[]) || [],
      aiAnalysis: comp.aiAnalysis,
      aiRecommendation: comp.aiRecommendation,
      suggestedPrice: comp.suggestedPrice ? Number(comp.suggestedPrice) : null,
      aiConfidence: comp.aiConfidence,
      comparedAt: comp.comparedAt,
      validUntil: comp.validUntil,
    }
  }

  /**
   * Map scraped listing to response
   */
  private mapListing(listing: ScrapedListing): MarketListingResponse {
    return {
      id: listing.externalId,
      source: listing.source,
      sourceUrl: listing.sourceUrl,
      make: listing.make,
      model: listing.model,
      variant: listing.variant || null,
      year: listing.year,
      price: listing.price,
      mileage: listing.mileage || null,
      transmission: listing.transmission || null,
      fuelType: listing.fuelType || null,
      bodyType: listing.bodyType || null,
      color: listing.color || null,
      condition: listing.condition || null,
      sellerType: listing.sellerType,
      sellerName: listing.sellerName || null,
      location: listing.location || null,
      imageUrl: listing.imageUrl || null,
      listingDate: listing.listingDate || null,
      scrapedAt: new Date(),
    }
  }
}

// Export singleton instance
export const marketService = new MarketService()
