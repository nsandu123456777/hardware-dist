/**
 * Inventory Intelligence Agent
 *
 * Analyzes vehicle inventory to identify:
 * - Stale inventory (vehicles sitting on lot too long)
 * - Pricing issues (vehicles priced above/below market)
 * - Low-performing listings
 * - Inventory optimization opportunities
 */

import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import type { GeneratedInsight, InsightType, DataPoint } from './base.agent.js';
import { BaseResearchAgent } from './base.agent.js'
import type { TenantContext } from '../../services/base.service.js'

interface InventoryAnalysisParams {
  staleDaysThreshold?: number // Default: 45 days
  priceDeviationThreshold?: number // Default: 15% above average
  minViewsThreshold?: number // Default: 10 views
}

/**
 * Agent for analyzing vehicle inventory and identifying opportunities
 */
export class InventoryIntelligenceAgent extends BaseResearchAgent {
  protected agentId = 'inventory-intelligence'
  protected agentName = 'Inventory Intelligence'
  protected description =
    'Analyzes vehicle inventory to identify stale stock, pricing issues, and optimization opportunities'

  constructor() {
    super()
    this.logInitialization()
  }

  protected getSupportedInsightTypes(): InsightType[] {
    return ['stale_inventory', 'price_adjustment']
  }

  /**
   * Analyze inventory and generate insights
   */
  protected async analyze(ctx: TenantContext, params?: Record<string, unknown>): Promise<GeneratedInsight[]> {
    const config = this.parseParams(params)
    const insights: GeneratedInsight[] = []

    // Build tenant/branch filter
    const where: any = {
      tenantId: ctx.tenantId,
      deletedAt: null,
      status: 'IN_STOCK', // Only analyze in-stock vehicles
    }

    if (ctx.branchId) {
      where.branchId = ctx.branchId
    }

    // Load vehicles with key metrics
    const vehicles = await prisma.vehicle.findMany({
      where,
      select: {
        id: true,
        make: true,
        model: true,
        variant: true,
        year: true,
        vin: true,
        listPrice: true,
        createdAt: true,
        status: true,
        mileage: true,
        condition: true,
        branchId: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    })

    logger.debug(
      {
        tenantId: ctx.tenantId,
        vehiclesAnalyzed: vehicles.length,
      },
      'Analyzing vehicles for insights'
    )

    // Analyze each vehicle
    for (const vehicle of vehicles) {
      // Check for stale inventory
      const staleInsight = await this.analyzeStaleInventory(vehicle, config, ctx)
      if (staleInsight) {
        insights.push(staleInsight)
      }

      // Check for pricing issues
      const priceInsight = await this.analyzePricing(vehicle, vehicles, config, ctx)
      if (priceInsight) {
        insights.push(priceInsight)
      }
    }

    logger.info(
      {
        tenantId: ctx.tenantId,
        vehiclesAnalyzed: vehicles.length,
        insightsGenerated: insights.length,
      },
      'Inventory analysis complete'
    )

    return insights
  }

  /**
   * Analyze if vehicle is stale (on lot too long)
   */
  private async analyzeStaleInventory(
    vehicle: any,
    config: InventoryAnalysisParams,
    ctx: TenantContext
  ): Promise<GeneratedInsight | null> {
    if (!vehicle.createdAt) {
      return null // Can't determine age without creation date
    }

    const daysOnLot = Math.floor((Date.now() - new Date(vehicle.createdAt).getTime()) / (1000 * 60 * 60 * 24))

    const threshold = config.staleDaysThreshold || 45

    if (daysOnLot < threshold) {
      return null // Not stale yet
    }

    // Determine urgency based on how long it's been
    let urgency: 'low' | 'medium' | 'high' = 'low'
    if (daysOnLot > threshold * 2) urgency = 'high'
    else if (daysOnLot > threshold * 1.5) urgency = 'medium'

    const vehicleName = `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.variant ? ` ${vehicle.variant}` : ''}`

    const dataPoints: DataPoint[] = [
      { label: 'Days on Lot', value: daysOnLot, unit: 'days', trend: 'up' },
      { label: 'Threshold', value: threshold, unit: 'days' },
      { label: 'Price', value: vehicle.listPrice?.toString() || 'N/A', unit: 'ZAR' },
    ]

    if (vehicle.mileage) {
      dataPoints.push({ label: 'Mileage', value: vehicle.mileage, unit: 'km' })
    }

    const enhanced = await this.enhanceWithAI(
      ctx,
      {
        type: 'stale_inventory',
        title: `${vehicleName} has been on lot for ${daysOnLot} days`,
        dataPoints,
      },
      `Vehicle sitting on lot longer than ${threshold} days threshold. Consider price reduction or promotional campaign.`
    )

    return {
      type: 'stale_inventory',
      priority: this.determinePriority(urgency, 'medium'),
      targetType: 'vehicle',
      targetId: vehicle.id,
      title: `${vehicleName} (${daysOnLot} days on lot)`,
      description: enhanced.description,
      reasoning: enhanced.reasoning,
      confidence: this.calculateConfidence(dataPoints.length, 0.9),
      suggestedAction: {
        type: 'price_reduction',
        parameters: {
          vehicleId: vehicle.id,
          currentPrice: vehicle.listPrice,
          suggestedReduction: Math.round(Number(vehicle.listPrice || 0) * 0.05), // 5% reduction
          reason: 'stale_inventory',
        },
      },
      dataPoints,
    }
  }

  /**
   * Analyze vehicle pricing compared to similar vehicles
   */
  private async analyzePricing(
    vehicle: any,
    allVehicles: any[],
    config: InventoryAnalysisParams,
    ctx: TenantContext
  ): Promise<GeneratedInsight | null> {
    if (!vehicle.listPrice) {
      return null // Can't analyze pricing without a price
    }

    // Find similar vehicles (same make/model/year range)
    const similarVehicles = allVehicles.filter(
      (v) =>
        v.id !== vehicle.id &&
        v.make === vehicle.make &&
        v.model === vehicle.model &&
        Math.abs(v.year - vehicle.year) <= 1 && // Within 1 year
        v.listPrice // Has a price to compare
    )

    if (similarVehicles.length < 2) {
      return null // Need at least 2 similar vehicles for comparison
    }

    // Calculate average price
    const avgPrice = similarVehicles.reduce((sum, v) => sum + Number(v.listPrice || 0), 0) / similarVehicles.length

    // Calculate deviation
    const deviation = ((Number(vehicle.listPrice) - avgPrice) / avgPrice) * 100
    const threshold = config.priceDeviationThreshold || 15

    if (Math.abs(deviation) < threshold) {
      return null // Price is within acceptable range
    }

    const isOverpriced = deviation > 0
    const vehicleName = `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.variant ? ` ${vehicle.variant}` : ''}`

    const dataPoints: DataPoint[] = [
      { label: 'Current Price', value: vehicle.listPrice.toString(), unit: 'ZAR' },
      { label: 'Market Average', value: Math.round(avgPrice).toString(), unit: 'ZAR' },
      {
        label: 'Deviation',
        value: `${deviation > 0 ? '+' : ''}${deviation.toFixed(1)}`,
        unit: '%',
        trend: deviation > 0 ? 'up' : 'down',
      },
      { label: 'Similar Vehicles', value: similarVehicles.length },
    ]

    const enhanced = await this.enhanceWithAI(
      ctx,
      {
        type: 'price_adjustment',
        title: `${vehicleName} priced ${deviation > 0 ? 'above' : 'below'} market average`,
        dataPoints,
      },
      `Vehicle is priced ${Math.abs(deviation).toFixed(1)}% ${isOverpriced ? 'above' : 'below'} market average of R${Math.round(avgPrice).toLocaleString()}. ${isOverpriced ? 'May impact sales velocity' : 'Opportunity to increase margin'}.`
    )

    return {
      type: 'price_adjustment',
      priority: this.determinePriority(isOverpriced ? 'medium' : 'low', isOverpriced ? 'high' : 'medium'),
      targetType: 'vehicle',
      targetId: vehicle.id,
      title: `${vehicleName} - ${isOverpriced ? 'Overpriced' : 'Underpriced'}`,
      description: enhanced.description,
      reasoning: enhanced.reasoning,
      confidence: this.calculateConfidence(similarVehicles.length, 0.85),
      suggestedAction: {
        type: 'adjust_price',
        parameters: {
          vehicleId: vehicle.id,
          currentPrice: vehicle.listPrice,
          marketAverage: Math.round(avgPrice),
          suggestedPrice: Math.round(avgPrice),
          deviation: deviation.toFixed(2),
        },
      },
      dataPoints,
    }
  }

  /**
   * Parse and validate parameters
   */
  private parseParams(params?: Record<string, unknown>): InventoryAnalysisParams {
    return {
      staleDaysThreshold: (params?.staleDaysThreshold as number) || 45,
      priceDeviationThreshold: (params?.priceDeviationThreshold as number) || 15,
      minViewsThreshold: (params?.minViewsThreshold as number) || 10,
    }
  }
}

// Export singleton instance
export const inventoryIntelligenceAgent = new InventoryIntelligenceAgent()
