/**
 * Market Intelligence Agent
 *
 * Scrapes external marketplaces (AutoTrader, Cars.co.za) to compare
 * your inventory against real market prices and generate insights.
 *
 * Replaces the basic Inventory Intelligence Agent with real market data.
 */

import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import type { GeneratedInsight, InsightType, DataPoint } from './base.agent.js';
import { BaseResearchAgent } from './base.agent.js'
import type {
  SearchCriteria,
  MarketComparisonResult} from '../../integrations/scrapers/index.js';
import {
  scraperService,
  MatchedListing,
} from '../../integrations/scrapers/index.js'
import type { TenantContext } from '../../services/base.service.js'

interface MarketIntelligenceParams {
  yearRange?: number // How many years +/- to search (default: 1)
  mileageRange?: number // Max mileage multiplier (default: 1.5x)
  maxListingsPerVehicle?: number // Max listings to scrape per vehicle (default: 30)
  skipScraping?: boolean // Use cached data only
}

interface VehicleForAnalysis {
  id: string
  make: string
  model: string
  variant: string | null
  year: number
  listPrice: number | null
  mileage: number
  condition: string | null
  transmission: string | null
  fuelType: string | null
  branchId: string
}

/**
 * Agent that scrapes real market data for competitive pricing intelligence
 */
export class MarketIntelligenceAgent extends BaseResearchAgent {
  protected agentId = 'market-intelligence'
  protected agentName = 'Market Intelligence'
  protected description =
    'Scrapes AutoTrader, Cars.co.za and other marketplaces to compare your inventory against real market prices'

  constructor() {
    super()
    this.logInitialization()
  }

  protected getSupportedInsightTypes(): InsightType[] {
    return ['price_adjustment', 'competitive_insight', 'market_trend']
  }

  /**
   * Analyze inventory against market data
   */
  protected async analyze(ctx: TenantContext, params?: Record<string, unknown>): Promise<GeneratedInsight[]> {
    const config = this.parseParams(params)
    const insights: GeneratedInsight[] = []

    // Get all IN_STOCK vehicles
    const vehicles = await this.getInventoryVehicles(ctx)

    logger.info(
      {
        tenantId: ctx.tenantId,
        vehicleCount: vehicles.length,
        config,
      },
      'Starting market intelligence analysis'
    )

    // Process each vehicle
    for (const vehicle of vehicles) {
      try {
        // Build search criteria for this vehicle
        const criteria = this.buildSearchCriteria(vehicle, config)

        // Get market listings (scrape or use cache)
        let listings
        if (config.skipScraping) {
          listings = await scraperService.getCachedListings(ctx, criteria)
        } else {
          listings = await scraperService.scrapeAllSources(ctx, criteria)

          // Store scraped listings
          if (listings.length > 0) {
            await scraperService.storeListings(ctx, listings)
          }
        }

        logger.debug(
          {
            vehicleId: vehicle.id,
            make: vehicle.make,
            model: vehicle.model,
            listingsFound: listings.length,
          },
          'Market listings retrieved'
        )

        if (listings.length === 0) {
          // No market data - generate limited insight
          insights.push(await this.generateNoDataInsight(ctx, vehicle))
          continue
        }

        // Calculate market comparison
        const comparison = scraperService.calculateComparison(
          vehicle.id,
          Number(vehicle.listPrice) || 0,
          vehicle.mileage,
          vehicle.year,
          vehicle.transmission || undefined,
          listings
        )

        // Enhance with AI analysis
        const enhancedComparison = await this.enhanceComparisonWithAI(ctx, vehicle, comparison)

        // Store comparison result
        await scraperService.storeComparison(ctx, enhancedComparison)

        // Generate insight
        const insight = this.generateMarketInsight(vehicle, enhancedComparison)
        insights.push(insight)
      } catch (error) {
        logger.error(
          {
            err: error,
            vehicleId: vehicle.id,
            tenantId: ctx.tenantId,
          },
          'Failed to analyze vehicle'
        )
        // Continue with other vehicles
      }
    }

    logger.info(
      {
        tenantId: ctx.tenantId,
        vehiclesAnalyzed: vehicles.length,
        insightsGenerated: insights.length,
      },
      'Market intelligence analysis complete'
    )

    return insights
  }

  /**
   * Get inventory vehicles for analysis
   */
  private async getInventoryVehicles(ctx: TenantContext): Promise<VehicleForAnalysis[]> {
    const where: any = {
      tenantId: ctx.tenantId,
      deletedAt: null,
      status: 'IN_STOCK',
      listPrice: { not: null },
    }

    if (ctx.branchId) {
      where.branchId = ctx.branchId
    }

    const vehicles = await prisma.vehicle.findMany({
      where,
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
        branchId: true,
      },
      orderBy: { createdAt: 'asc' },
    })

    return vehicles.map((v) => ({
      ...v,
      listPrice: v.listPrice ? Number(v.listPrice) : null,
      transmission: v.transmission || null,
      fuelType: v.fuelType || null,
    }))
  }

  /**
   * Build search criteria for a vehicle
   */
  private buildSearchCriteria(vehicle: VehicleForAnalysis, config: MarketIntelligenceParams): SearchCriteria {
    const yearRange = config.yearRange || 1

    return {
      make: vehicle.make,
      model: vehicle.model,
      yearFrom: vehicle.year - yearRange,
      yearTo: vehicle.year + yearRange,
      mileageMax: vehicle.mileage ? Math.round(vehicle.mileage * (config.mileageRange || 1.5)) : undefined,
    }
  }

  /**
   * Enhance comparison with AI analysis
   */
  private async enhanceComparisonWithAI(
    ctx: TenantContext,
    vehicle: VehicleForAnalysis,
    comparison: MarketComparisonResult
  ): Promise<MarketComparisonResult> {
    if (comparison.listingsCount === 0) {
      return comparison
    }

    try {
      const vehicleName = `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.variant ? ` ${vehicle.variant}` : ''}`
      const vehiclePrice = Number(vehicle.listPrice) || 0

      // Build prompt for AI analysis
      const topListings = comparison.matchedListings.slice(0, 5)
      const listingsText = topListings
        .map((m, i) => {
          const l = m.listing
          const adjustText = m.adjustments.length > 0 ? ` | Factors: ${m.adjustments.join(', ')}` : ''
          return `${i + 1}. ${l.year} ${l.make} ${l.model}${l.variant ? ` ${l.variant}` : ''} - R${l.price.toLocaleString()}
   ${l.mileage?.toLocaleString() || '?'} km | ${l.sellerType} | ${l.location || 'Unknown'}
   Relevance: ${m.relevanceScore}%${adjustText}`
        })
        .join('\n')

      const prompt = `You are an automotive market analyst for a South African car dealership.

Analyze this vehicle's market position and provide pricing recommendations:

**Your Vehicle:**
- ${vehicleName}
- Price: R${vehiclePrice.toLocaleString()}
- Mileage: ${vehicle.mileage?.toLocaleString() || 'Unknown'} km
- Condition: ${vehicle.condition || 'Used'}

**Market Data (${comparison.listingsCount} similar listings found):**
- Market Average: R${comparison.marketAverage.toLocaleString()}
- Market Median: R${comparison.marketMedian.toLocaleString()}
- Market Range: R${comparison.marketLow.toLocaleString()} - R${comparison.marketHigh.toLocaleString()}
- Your Price vs Market: ${comparison.priceDeviation > 0 ? '+' : ''}${comparison.priceDeviation.toFixed(1)}%

**Top Comparable Listings:**
${listingsText}

Provide your analysis in JSON format:
{
  "analysis": "2-3 sentence market position analysis",
  "recommendation": "Specific pricing recommendation with reasoning",
  "suggestedPrice": <number or null if no change recommended>,
  "confidence": <0.0-1.0 confidence score>
}`

      const response = await this.callAI(ctx, prompt)
      const parsed = JSON.parse(response)

      return {
        ...comparison,
        aiAnalysis: parsed.analysis,
        aiRecommendation: parsed.recommendation,
        suggestedPrice: parsed.suggestedPrice,
        aiConfidence: parsed.confidence,
      }
    } catch (error) {
      logger.warn({ err: error, vehicleId: vehicle.id }, 'Failed to enhance comparison with AI')

      // Return comparison without AI enhancement
      return comparison
    }
  }

  /**
   * Call AI for analysis
   */
  private async callAI(ctx: TenantContext, prompt: string): Promise<string> {
    const enhanced = await this.enhanceWithAI(
      ctx,
      { type: 'competitive_insight', title: 'Market Analysis', dataPoints: [] },
      prompt
    )

    // The enhanceWithAI returns {description, reasoning}
    // We need to return just the raw response for our custom parsing
    // So we'll make a direct AI call instead

    const { aiClient } = await import('../../integrations/ai/ai-client.js')

    const response = await aiClient.complete(
      {
        prompt,
        systemPrompt:
          'You are an automotive market analyst for South African car dealerships. Always respond with valid JSON.',
        maxTokens: 800,
        temperature: 0.5,
      },
      ctx,
      'market_intelligence_agent',
      'analyze_market_position'
    )

    return response.content
  }

  /**
   * Generate market insight from comparison
   */
  private generateMarketInsight(vehicle: VehicleForAnalysis, comparison: MarketComparisonResult): GeneratedInsight {
    const vehicleName = `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.variant ? ` ${vehicle.variant}` : ''}`
    const vehiclePrice = Number(vehicle.listPrice) || 0

    // Determine priority based on price position
    let priority: 'low' | 'medium' | 'high' | 'critical' = 'low'
    if (Math.abs(comparison.priceDeviation) > 20) {
      priority = 'high'
    } else if (Math.abs(comparison.priceDeviation) > 10) {
      priority = 'medium'
    }

    // Build title
    let positionText = ''
    if (comparison.pricePosition === 'below') {
      positionText = `${Math.abs(comparison.priceDeviation).toFixed(1)}% below market`
    } else if (comparison.pricePosition === 'above') {
      positionText = `${comparison.priceDeviation.toFixed(1)}% above market`
    } else {
      positionText = 'at market average'
    }

    const title = `${vehicleName} - ${positionText}`

    // Build data points
    const dataPoints: DataPoint[] = [
      {
        label: 'Your Price',
        value: vehiclePrice,
        unit: 'ZAR',
      },
      {
        label: 'Market Average',
        value: comparison.marketAverage,
        unit: 'ZAR',
      },
      {
        label: 'Market Range',
        value: `${comparison.marketLow.toLocaleString()} - ${comparison.marketHigh.toLocaleString()}`,
        unit: 'ZAR',
      },
      {
        label: 'Price Position',
        value: `${comparison.priceDeviation > 0 ? '+' : ''}${comparison.priceDeviation.toFixed(1)}`,
        unit: '%',
        trend: comparison.priceDeviation > 5 ? 'up' : comparison.priceDeviation < -5 ? 'down' : 'stable',
      },
      {
        label: 'Listings Compared',
        value: comparison.listingsCount,
      },
    ]

    // Build suggested action
    let suggestedAction
    if (comparison.suggestedPrice && comparison.suggestedPrice !== vehiclePrice) {
      const difference = comparison.suggestedPrice - vehiclePrice
      suggestedAction = {
        type: difference > 0 ? 'increase_price' : 'decrease_price',
        parameters: {
          vehicleId: vehicle.id,
          currentPrice: vehiclePrice,
          suggestedPrice: comparison.suggestedPrice,
          difference: Math.abs(difference),
          marketAverage: comparison.marketAverage,
          confidence: comparison.aiConfidence,
        },
      }
    }

    return {
      type: 'competitive_insight',
      priority,
      targetType: 'vehicle',
      targetId: vehicle.id,
      title,
      description:
        comparison.aiAnalysis ||
        `Based on ${comparison.listingsCount} similar listings, your vehicle is priced ${positionText}.`,
      reasoning: comparison.aiRecommendation || `Market analysis based on AutoTrader and Cars.co.za listings.`,
      confidence: comparison.aiConfidence || 0.75,
      suggestedAction,
      dataPoints,
    }
  }

  /**
   * Generate insight when no market data is available
   */
  private async generateNoDataInsight(ctx: TenantContext, vehicle: VehicleForAnalysis): Promise<GeneratedInsight> {
    const vehicleName = `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.variant ? ` ${vehicle.variant}` : ''}`

    return {
      type: 'market_trend',
      priority: 'low',
      targetType: 'vehicle',
      targetId: vehicle.id,
      title: `${vehicleName} - Limited market data`,
      description: `No similar listings found on AutoTrader or Cars.co.za for comparison. This may indicate a unique vehicle or limited market presence.`,
      reasoning: `The vehicle may be rare in the current market, or the make/model combination has limited listings. Consider manual market research.`,
      confidence: 0.3,
      dataPoints: [
        { label: 'Your Price', value: Number(vehicle.listPrice) || 0, unit: 'ZAR' },
        { label: 'Listings Found', value: 0 },
      ],
    }
  }

  /**
   * Parse and validate parameters
   */
  private parseParams(params?: Record<string, unknown>): MarketIntelligenceParams {
    return {
      yearRange: (params?.yearRange as number) || 1,
      mileageRange: (params?.mileageRange as number) || 1.5,
      maxListingsPerVehicle: (params?.maxListingsPerVehicle as number) || 30,
      skipScraping: (params?.skipScraping as boolean) || false,
    }
  }
}

// Export singleton instance
export const marketIntelligenceAgent = new MarketIntelligenceAgent()
