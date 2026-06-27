/**
 * Base Scraper
 *
 * Abstract base class for all marketplace scrapers.
 * Provides common utilities for HTTP requests, parsing, and rate limiting.
 */

import { logger } from '../../../../../utils/logger.js'
import type { ScrapedListing, SearchCriteria, ScraperConfig, MarketSource } from './types.js';
import { DEFAULT_SCRAPER_CONFIG } from './types.js'

/**
 * Abstract base class for marketplace scrapers
 */
export abstract class BaseScraper {
  abstract source: MarketSource
  abstract sourceName: string

  protected config: ScraperConfig
  protected logger = logger.child({ component: 'Scraper' })
  private lastRequestTime = 0

  constructor(config: Partial<ScraperConfig> = {}) {
    this.config = { ...DEFAULT_SCRAPER_CONFIG, ...config }
  }

  /**
   * Search for vehicle listings matching criteria
   * Must be implemented by each scraper
   */
  abstract searchListings(criteria: SearchCriteria): Promise<ScrapedListing[]>

  /**
   * Get detailed listing information from a URL
   * Optional - some scrapers may include all details in search results
   */
  async getListingDetails(url: string): Promise<ScrapedListing | null> {
    // Default implementation returns null - override if needed
    return null
  }

  /**
   * Fetch URL with retry logic and rate limiting
   */
  protected async fetchWithRetry(
    url: string,
    options: RequestInit = {},
    retries: number = this.config.maxRetries
  ): Promise<string> {
    // Rate limiting - ensure minimum delay between requests
    await this.rateLimit()

    const userAgent = this.getRandomUserAgent()

    const fetchOptions: RequestInit = {
      ...options,
      headers: {
        'User-Agent': userAgent,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-ZA,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        Connection: 'keep-alive',
        'Cache-Control': 'no-cache',
        ...options.headers,
      },
      signal: AbortSignal.timeout(this.config.timeoutMs),
    }

    let lastError: Error | null = null

    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        this.logger.debug({ url, attempt, source: this.source }, 'Fetching URL')

        const response = await fetch(url, fetchOptions)

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`)
        }

        const text = await response.text()
        this.lastRequestTime = Date.now()

        return text
      } catch (error) {
        lastError = error as Error

        this.logger.warn(
          {
            url,
            attempt,
            retries,
            error: lastError.message,
            source: this.source,
          },
          'Fetch attempt failed'
        )

        if (attempt < retries) {
          // Exponential backoff
          const delay = this.config.requestDelayMs * Math.pow(2, attempt - 1)
          await this.sleep(delay)
        }
      }
    }

    throw lastError || new Error('Fetch failed after all retries')
  }

  /**
   * Fetch JSON with retry logic
   */
  protected async fetchJsonWithRetry<T>(url: string, options: RequestInit = {}): Promise<T> {
    const text = await this.fetchWithRetry(url, {
      ...options,
      headers: {
        ...options.headers,
        Accept: 'application/json',
      },
    })

    return JSON.parse(text) as T
  }

  /**
   * Rate limit - wait if needed before making another request
   */
  private async rateLimit(): Promise<void> {
    const timeSinceLastRequest = Date.now() - this.lastRequestTime

    if (timeSinceLastRequest < this.config.requestDelayMs) {
      const waitTime = this.config.requestDelayMs - timeSinceLastRequest
      await this.sleep(waitTime)
    }
  }

  /**
   * Get a random user agent string
   */
  private getRandomUserAgent(): string {
    const index = Math.floor(Math.random() * this.config.userAgents.length)
    return this.config.userAgents[index]
  }

  /**
   * Sleep for specified milliseconds
   */
  protected sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  /**
   * Parse price string to number (handles R, ZAR, spaces, commas)
   */
  protected parsePrice(priceStr: string): number {
    if (!priceStr) return 0

    // Remove currency symbols, spaces, and non-numeric characters except digits
    const cleaned = priceStr
      .replace(/[Rr]|ZAR|zar|\s/g, '')
      .replace(/,/g, '')
      .replace(/[^\d.]/g, '')

    const price = parseFloat(cleaned)
    return isNaN(price) ? 0 : Math.round(price)
  }

  /**
   * Parse mileage string to number
   */
  protected parseMileage(mileageStr: string): number | undefined {
    if (!mileageStr) return undefined

    // Remove "km", spaces, and commas
    const cleaned = mileageStr
      .replace(/km|KM|Km/g, '')
      .replace(/\s/g, '')
      .replace(/,/g, '')

    const mileage = parseInt(cleaned, 10)
    return isNaN(mileage) ? undefined : mileage
  }

  /**
   * Parse year from string
   */
  protected parseYear(yearStr: string): number | undefined {
    if (!yearStr) return undefined

    const match = yearStr.match(/\b(19|20)\d{2}\b/)
    if (match) {
      return parseInt(match[0], 10)
    }

    return undefined
  }

  /**
   * Normalize make name (capitalize properly)
   */
  protected normalizeMake(make: string): string {
    if (!make) return ''

    const normalized = make.trim().toLowerCase()

    // Special cases
    const specialCases: Record<string, string> = {
      bmw: 'BMW',
      vw: 'Volkswagen',
      volkswagen: 'Volkswagen',
      merc: 'Mercedes-Benz',
      mercedes: 'Mercedes-Benz',
      'mercedes-benz': 'Mercedes-Benz',
      'land rover': 'Land Rover',
      landrover: 'Land Rover',
    }

    if (specialCases[normalized]) {
      return specialCases[normalized]
    }

    // Default: capitalize first letter of each word
    return make
      .trim()
      .split(/\s+/)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ')
  }

  /**
   * Normalize model name
   */
  protected normalizeModel(model: string): string {
    if (!model) return ''
    return model.trim()
  }

  /**
   * Normalize transmission type
   */
  protected normalizeTransmission(transmission: string): 'manual' | 'automatic' | undefined {
    if (!transmission) return undefined

    const lower = transmission.toLowerCase()

    if (lower.includes('auto') || lower.includes('matic')) {
      return 'automatic'
    }

    if (lower.includes('manual')) {
      return 'manual'
    }

    return undefined
  }

  /**
   * Normalize fuel type
   */
  protected normalizeFuelType(fuelType: string): 'petrol' | 'diesel' | 'electric' | 'hybrid' | undefined {
    if (!fuelType) return undefined

    const lower = fuelType.toLowerCase()

    if (lower.includes('diesel')) return 'diesel'
    if (lower.includes('petrol') || lower.includes('gasoline') || lower.includes('unleaded')) return 'petrol'
    if (lower.includes('electric') && !lower.includes('hybrid')) return 'electric'
    if (lower.includes('hybrid')) return 'hybrid'

    return undefined
  }

  /**
   * Normalize seller type
   */
  protected normalizeSellerType(sellerType: string): 'dealer' | 'private' {
    if (!sellerType) return 'dealer'

    const lower = sellerType.toLowerCase()

    if (lower.includes('private') || lower.includes('individual') || lower.includes('owner')) {
      return 'private'
    }

    return 'dealer'
  }

  /**
   * Extract province from location string
   */
  protected extractProvince(location: string): string | undefined {
    if (!location) return undefined

    const provinces = [
      'Gauteng',
      'Western Cape',
      'KwaZulu-Natal',
      'Eastern Cape',
      'Free State',
      'Mpumalanga',
      'Limpopo',
      'North West',
      'Northern Cape',
    ]

    const lower = location.toLowerCase()

    for (const province of provinces) {
      if (lower.includes(province.toLowerCase())) {
        return province
      }
    }

    // Abbreviations
    const abbrevMap: Record<string, string> = {
      gp: 'Gauteng',
      wc: 'Western Cape',
      kzn: 'KwaZulu-Natal',
      ec: 'Eastern Cape',
      fs: 'Free State',
      mp: 'Mpumalanga',
      lp: 'Limpopo',
      nw: 'North West',
      nc: 'Northern Cape',
    }

    for (const [abbrev, province] of Object.entries(abbrevMap)) {
      if (lower.includes(abbrev)) {
        return province
      }
    }

    return location // Return as-is if no match
  }

  /**
   * Log scraping results
   */
  protected logResults(criteria: SearchCriteria, count: number, duration: number): void {
    this.logger.info(
      {
        source: this.source,
        make: criteria.make,
        model: criteria.model,
        yearFrom: criteria.yearFrom,
        yearTo: criteria.yearTo,
        listingsFound: count,
        durationMs: duration,
      },
      `Scraping complete: found ${count} listings`
    )
  }
}
