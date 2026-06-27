/**
 * Scraper Service
 *
 * Orchestrates marketplace scrapers and manages cached listings.
 * Currently uses Carfind.co.za as the primary data source.
 */

import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import { carfindScraper } from './carfind.scraper.js'
import type { ScrapedListing, SearchCriteria, MarketSource, MatchedListing, MarketComparisonResult } from './types.js'
import type { TenantContext } from '../../services/base.service.js'

// Cache duration in hours
const CACHE_DURATION_HOURS = 48

/**
 * Scraper orchestration service
 */
export class ScraperService {
  private logger = logger.child({ service: 'ScraperService' })

  /**
   * Scrape listings from Carfind for given criteria
   */
  async scrapeAllSources(ctx: TenantContext, criteria: SearchCriteria): Promise<ScrapedListing[]> {
    this.logger.info({ tenantId: ctx.tenantId, criteria }, 'Starting Carfind scrape')

    try {
      const listings = await carfindScraper.searchListings(criteria)

      this.logger.info(
        { source: 'carfind', count: listings.length },
        `Scraped ${listings.length} listings from Carfind`
      )

      return listings
    } catch (error) {
      const err = error as Error
      this.logger.error({ error: err.message, stack: err.stack, criteria }, 'Carfind scraping failed')
      return []
    }
  }

  /**
   * Scrape from specific source
   */
  async scrapeSource(criteria: SearchCriteria, source: MarketSource): Promise<ScrapedListing[]> {
    if (source !== 'carfind') {
      throw new Error(`Unsupported source: ${source}. Only 'carfind' is currently supported.`)
    }

    return carfindScraper.searchListings(criteria)
  }

  /**
   * Store scraped listings in database
   */
  async storeListings(ctx: TenantContext, listings: ScrapedListing[]): Promise<number> {
    let stored = 0
    const expiresAt = new Date(Date.now() + CACHE_DURATION_HOURS * 60 * 60 * 1000)

    for (const listing of listings) {
      try {
        await prisma.marketListing.upsert({
          where: {
            source_externalId: {
              source: listing.source,
              externalId: listing.externalId,
            },
          },
          create: {
            tenantId: ctx.tenantId,
            source: listing.source,
            externalId: listing.externalId,
            sourceUrl: listing.sourceUrl,
            make: listing.make,
            model: listing.model,
            variant: listing.variant,
            year: listing.year,
            price: listing.price,
            mileage: listing.mileage,
            transmission: listing.transmission,
            fuelType: listing.fuelType,
            bodyType: listing.bodyType,
            color: listing.color,
            condition: listing.condition,
            sellerType: listing.sellerType,
            sellerName: listing.sellerName,
            location: listing.location,
            listingDate: listing.listingDate,
            imageUrl: listing.imageUrl,
            description: listing.description,
            expiresAt,
            isActive: true,
          },
          update: {
            price: listing.price,
            mileage: listing.mileage,
            scrapedAt: new Date(),
            expiresAt,
            isActive: true,
          },
        })

        stored++
      } catch (error) {
        this.logger.warn({ error, listing: listing.externalId }, 'Failed to store listing')
      }
    }

    this.logger.info({ tenantId: ctx.tenantId, stored, total: listings.length }, 'Stored listings in database')

    return stored
  }

  /**
   * Get cached listings matching criteria
   */
  async getCachedListings(ctx: TenantContext, criteria: SearchCriteria): Promise<ScrapedListing[]> {
    const where: any = {
      tenantId: ctx.tenantId,
      make: { equals: criteria.make, mode: 'insensitive' },
      model: { equals: criteria.model, mode: 'insensitive' },
      isActive: true,
      expiresAt: { gt: new Date() },
    }

    if (criteria.yearFrom) {
      where.year = { ...where.year, gte: criteria.yearFrom }
    }
    if (criteria.yearTo) {
      where.year = { ...where.year, lte: criteria.yearTo }
    }
    if (criteria.mileageMax) {
      where.mileage = { lte: criteria.mileageMax }
    }
    if (criteria.priceMax) {
      where.price = { lte: criteria.priceMax }
    }

    const listings = await prisma.marketListing.findMany({
      where,
      orderBy: { scrapedAt: 'desc' },
      take: 100,
    })

    return listings.map(this.mapDbToScrapedListing)
  }

  /**
   * Calculate market comparison for a vehicle
   */
  calculateComparison(
    vehicleId: string,
    vehiclePrice: number,
    vehicleMileage: number | undefined,
    vehicleYear: number,
    vehicleTransmission: string | undefined,
    listings: ScrapedListing[]
  ): MarketComparisonResult {
    if (listings.length === 0) {
      return {
        vehicleId,
        vehiclePrice,
        marketAverage: 0,
        marketMedian: 0,
        marketLow: 0,
        marketHigh: 0,
        listingsCount: 0,
        priceDeviation: 0,
        pricePosition: 'average',
        matchedListings: [],
      }
    }

    // Score and filter listings
    const scored = listings.map((listing) => {
      const relevanceScore = this.calculateRelevance(vehicleYear, vehicleMileage, vehicleTransmission, listing)

      const adjustments = this.calculateAdjustments(vehicleMileage, vehicleYear, listing)

      return {
        listing,
        relevanceScore,
        adjustments,
        priceDifference: listing.price - vehiclePrice,
      }
    })

    // Filter to relevant listings (score > 50)
    const relevant = scored.filter((s) => s.relevanceScore > 50)

    if (relevant.length === 0) {
      // If no highly relevant matches, use all with lower threshold
      const lessRelevant = scored.filter((s) => s.relevanceScore > 30)
      if (lessRelevant.length > 0) {
        return this.buildComparison(vehicleId, vehiclePrice, lessRelevant)
      }

      return {
        vehicleId,
        vehiclePrice,
        marketAverage: 0,
        marketMedian: 0,
        marketLow: 0,
        marketHigh: 0,
        listingsCount: 0,
        priceDeviation: 0,
        pricePosition: 'average',
        matchedListings: scored.sort((a, b) => b.relevanceScore - a.relevanceScore).slice(0, 5),
      }
    }

    return this.buildComparison(vehicleId, vehiclePrice, relevant)
  }

  /**
   * Build comparison result from matched listings
   */
  private buildComparison(vehicleId: string, vehiclePrice: number, matched: MatchedListing[]): MarketComparisonResult {
    // Sort by relevance
    matched.sort((a, b) => b.relevanceScore - a.relevanceScore)

    const prices = matched.map((m) => m.listing.price)

    const marketAverage = prices.reduce((sum, p) => sum + p, 0) / prices.length
    const sortedPrices = [...prices].sort((a, b) => a - b)
    const marketMedian = sortedPrices[Math.floor(sortedPrices.length / 2)]
    const marketLow = Math.min(...prices)
    const marketHigh = Math.max(...prices)

    const priceDeviation = ((vehiclePrice - marketAverage) / marketAverage) * 100

    let pricePosition: 'below' | 'average' | 'above'
    if (priceDeviation < -5) {
      pricePosition = 'below'
    } else if (priceDeviation > 5) {
      pricePosition = 'above'
    } else {
      pricePosition = 'average'
    }

    return {
      vehicleId,
      vehiclePrice,
      marketAverage: Math.round(marketAverage),
      marketMedian: Math.round(marketMedian),
      marketLow,
      marketHigh,
      listingsCount: matched.length,
      priceDeviation: Math.round(priceDeviation * 100) / 100,
      pricePosition,
      matchedListings: matched.slice(0, 10), // Top 10
    }
  }

  /**
   * Calculate relevance score for a listing
   */
  private calculateRelevance(
    vehicleYear: number,
    vehicleMileage: number | undefined,
    vehicleTransmission: string | undefined,
    listing: ScrapedListing
  ): number {
    let score = 100

    // Year difference (max 15 points deduction per year)
    const yearDiff = Math.abs(vehicleYear - listing.year)
    score -= yearDiff * 15

    // Mileage difference
    if (vehicleMileage && listing.mileage) {
      const mileageDiff = Math.abs(vehicleMileage - listing.mileage)
      // 1 point per 5,000km difference, max 20 points
      score -= Math.min(mileageDiff / 5000, 20)
    } else if (!listing.mileage) {
      // Unknown mileage - slight penalty
      score -= 5
    }

    // Transmission match
    if (vehicleTransmission && listing.transmission) {
      if (vehicleTransmission.toLowerCase() !== listing.transmission.toLowerCase()) {
        score -= 5
      }
    }

    // Bonus for having more data
    if (listing.variant) score += 3
    if (listing.imageUrl) score += 2
    if (listing.sellerType === 'dealer') score += 2 // Dealers typically have more accurate pricing

    return Math.max(0, Math.min(100, score))
  }

  /**
   * Calculate adjustment factors for a listing
   */
  private calculateAdjustments(
    vehicleMileage: number | undefined,
    vehicleYear: number,
    listing: ScrapedListing
  ): string[] {
    const adjustments: string[] = []

    // Mileage adjustment
    if (vehicleMileage && listing.mileage) {
      const diff = listing.mileage - vehicleMileage
      if (Math.abs(diff) > 10000) {
        if (diff > 0) {
          adjustments.push(`Higher mileage (+${Math.round(diff / 1000)}k km)`)
        } else {
          adjustments.push(`Lower mileage (${Math.round(diff / 1000)}k km)`)
        }
      }
    }

    // Year adjustment
    if (listing.year !== vehicleYear) {
      const diff = listing.year - vehicleYear
      if (diff > 0) {
        adjustments.push(`Newer model (${listing.year})`)
      } else {
        adjustments.push(`Older model (${listing.year})`)
      }
    }

    // Seller type
    if (listing.sellerType === 'private') {
      adjustments.push('Private seller')
    }

    return adjustments
  }

  /**
   * Store comparison result in database
   */
  async storeComparison(ctx: TenantContext, comparison: MarketComparisonResult, sourceRunId?: string): Promise<string> {
    const validUntil = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours

    const result = await prisma.vehicleMarketComparison.create({
      data: {
        tenantId: ctx.tenantId,
        vehicleId: comparison.vehicleId,
        vehiclePrice: comparison.vehiclePrice,
        marketAverage: comparison.marketAverage,
        marketMedian: comparison.marketMedian,
        marketLow: comparison.marketLow,
        marketHigh: comparison.marketHigh,
        listingsCount: comparison.listingsCount,
        priceDeviation: comparison.priceDeviation,
        pricePosition: comparison.pricePosition,
        matchedListings: comparison.matchedListings as any,
        aiAnalysis: comparison.aiAnalysis,
        aiRecommendation: comparison.aiRecommendation,
        suggestedPrice: comparison.suggestedPrice,
        aiConfidence: comparison.aiConfidence,
        validUntil,
        sourceRunId,
      },
    })

    return result.id
  }

  /**
   * Get latest comparison for a vehicle
   */
  async getLatestComparison(ctx: TenantContext, vehicleId: string): Promise<MarketComparisonResult | null> {
    const comparison = await prisma.vehicleMarketComparison.findFirst({
      where: {
        tenantId: ctx.tenantId,
        vehicleId,
        validUntil: { gt: new Date() },
      },
      orderBy: { comparedAt: 'desc' },
    })

    if (!comparison) return null

    return {
      vehicleId: comparison.vehicleId,
      vehiclePrice: Number(comparison.vehiclePrice),
      marketAverage: Number(comparison.marketAverage),
      marketMedian: Number(comparison.marketMedian),
      marketLow: Number(comparison.marketLow),
      marketHigh: Number(comparison.marketHigh),
      listingsCount: comparison.listingsCount,
      priceDeviation: Number(comparison.priceDeviation),
      pricePosition: comparison.pricePosition as 'below' | 'average' | 'above',
      matchedListings: comparison.matchedListings as unknown as MatchedListing[],
      aiAnalysis: comparison.aiAnalysis || undefined,
      aiRecommendation: comparison.aiRecommendation || undefined,
      suggestedPrice: comparison.suggestedPrice ? Number(comparison.suggestedPrice) : undefined,
      aiConfidence: comparison.aiConfidence || undefined,
    }
  }

  /**
   * Clean up expired listings
   */
  async cleanupExpiredListings(): Promise<number> {
    const result = await prisma.marketListing.updateMany({
      where: {
        expiresAt: { lt: new Date() },
        isActive: true,
      },
      data: {
        isActive: false,
      },
    })

    this.logger.info({ deactivated: result.count }, 'Cleaned up expired listings')

    return result.count
  }

  /**
   * Map database record to ScrapedListing
   */
  private mapDbToScrapedListing(record: any): ScrapedListing {
    return {
      externalId: record.externalId,
      source: record.source as MarketSource,
      sourceUrl: record.sourceUrl,
      make: record.make,
      model: record.model,
      variant: record.variant || undefined,
      year: record.year,
      price: Number(record.price),
      mileage: record.mileage || undefined,
      transmission: record.transmission || undefined,
      fuelType: record.fuelType || undefined,
      bodyType: record.bodyType || undefined,
      color: record.color || undefined,
      condition: record.condition || undefined,
      sellerType: record.sellerType as 'dealer' | 'private',
      sellerName: record.sellerName || undefined,
      location: record.location || undefined,
      listingDate: record.listingDate || undefined,
      imageUrl: record.imageUrl || undefined,
      description: record.description || undefined,
    }
  }
}

// Export singleton
export const scraperService = new ScraperService()
