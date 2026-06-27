/**
 * Market Intelligence Scraper Types
 *
 * Shared types for all marketplace scrapers
 */

export type MarketSource = 'carfind'

export type SellerType = 'dealer' | 'private'

export type VehicleCondition = 'new' | 'used' | 'demo'

export type TransmissionType = 'manual' | 'automatic'

export type FuelType = 'petrol' | 'diesel' | 'electric' | 'hybrid'

/**
 * Scraped listing from external marketplace
 */
export interface ScrapedListing {
  // Source identification
  externalId: string
  source: MarketSource
  sourceUrl: string

  // Vehicle details
  make: string
  model: string
  variant?: string
  year: number
  price: number
  mileage?: number

  // Specifications
  transmission?: TransmissionType
  fuelType?: FuelType
  bodyType?: string
  color?: string
  condition?: VehicleCondition

  // Seller info
  sellerType: SellerType
  sellerName?: string
  location?: string // Province or city

  // Listing metadata
  listingDate?: Date
  imageUrl?: string
  description?: string
}

/**
 * Search criteria for marketplace queries
 */
export interface SearchCriteria {
  make: string
  model: string
  yearFrom?: number
  yearTo?: number
  mileageMax?: number
  priceMax?: number
  province?: string
  condition?: VehicleCondition
}

/**
 * Matched listing with relevance scoring
 */
export interface MatchedListing {
  listing: ScrapedListing
  relevanceScore: number // 0-100
  adjustments: string[] // e.g., "Lower mileage (+R15,000)"
  priceDifference: number // Difference from your vehicle's price
}

/**
 * Market comparison result
 */
export interface MarketComparisonResult {
  vehicleId: string
  vehiclePrice: number

  // Statistics
  marketAverage: number
  marketMedian: number
  marketLow: number
  marketHigh: number
  listingsCount: number

  // Position analysis
  priceDeviation: number // Percentage difference from average
  pricePosition: 'below' | 'average' | 'above'

  // Matched listings (top matches)
  matchedListings: MatchedListing[]

  // AI analysis (filled after AI processing)
  aiAnalysis?: string
  aiRecommendation?: string
  suggestedPrice?: number
  aiConfidence?: number
}

/**
 * Scraper configuration
 */
export interface ScraperConfig {
  maxListingsPerSearch: number
  requestDelayMs: number
  maxRetries: number
  timeoutMs: number
  userAgents: string[]
}

/**
 * Default scraper configuration
 */
export const DEFAULT_SCRAPER_CONFIG: ScraperConfig = {
  maxListingsPerSearch: 50,
  requestDelayMs: 1500, // 1.5 seconds between requests
  maxRetries: 3,
  timeoutMs: 30000, // 30 seconds
  userAgents: [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15',
  ],
}
