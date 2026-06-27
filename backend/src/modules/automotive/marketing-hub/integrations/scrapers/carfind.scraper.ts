/**
 * Carfind.co.za Scraper
 *
 * Scrapes vehicle listings from Carfind.co.za - South Africa's trusted car marketplace.
 * Carfind serves static HTML which makes it reliable for direct HTTP scraping.
 */

import { BaseScraper } from './base.scraper.js'
import type { ScrapedListing, SearchCriteria, MarketSource, TransmissionType } from './types.js'

/**
 * Carfind.co.za Scraper
 */
export class CarfindScraper extends BaseScraper {
  source: MarketSource = 'carfind'
  sourceName = 'Carfind.co.za'

  private baseUrl = 'https://www.carfind.co.za'

  // Number of pages to scrape for a representative sample
  private readonly PAGES_TO_SCRAPE = 3

  /**
   * Search for vehicle listings matching criteria
   * Scrapes multiple pages sorted by price (low to high) for balanced market data
   */
  async searchListings(criteria: SearchCriteria): Promise<ScrapedListing[]> {
    const startTime = Date.now()
    const allListings: ScrapedListing[] = []

    try {
      // Scrape multiple pages for a better market sample
      for (let page = 1; page <= this.PAGES_TO_SCRAPE; page++) {
        const searchUrl = this.buildSearchUrl(criteria, page)

        this.logger.info(
          { url: searchUrl, criteria, source: this.source, page },
          `Starting Carfind scrape (page ${page})`
        )

        try {
          // Fetch the search results page
          const html = await this.fetchWithRetry(searchUrl)

          // Parse listings from HTML
          const parsedListings = this.parseListingsFromHtml(html, criteria)

          if (parsedListings.length === 0) {
            // No more results, stop pagination
            this.logger.debug({ page }, 'No more listings found, stopping pagination')
            break
          }

          allListings.push(...parsedListings)

          // Small delay between pages to be respectful
          if (page < this.PAGES_TO_SCRAPE) {
            await this.sleep(500)
          }
        } catch (pageError) {
          // If a page fails (e.g., 404 for page that doesn't exist), stop pagination
          this.logger.debug({ page, error: (pageError as Error).message }, 'Page fetch failed, stopping pagination')
          break
        }
      }

      this.logResults(criteria, allListings.length, Date.now() - startTime)

      return allListings
    } catch (error) {
      const err = error as Error
      this.logger.error(
        {
          error: err.message,
          stack: err.stack,
          criteria,
          source: this.source,
        },
        'Carfind scrape failed'
      )
      return []
    }
  }

  /**
   * Build Carfind search URL from criteria
   */
  private buildSearchUrl(criteria: SearchCriteria, page: number = 1): string {
    // Carfind URL format: /cars-for-sale/series/{Make}-{Model}/price/min/max/year/from/to/sort/order/page/num
    // Example: /cars-for-sale/series/Volkswagen-(VW)-Tiguan/price/0/10000000/year/2022/2024/sort/price-low-to-high
    const make = this.normalizeForCarfindUrl(criteria.make)
    // Normalize model name for Carfind URL compatibility
    const model = this.normalizeModelForCarfindUrl(criteria.model)

    // Build the series slug (Make-Model)
    const seriesSlug = `${make}-${model}`

    // Price range (0 to 10 million ZAR by default)
    const minPrice = 0
    const maxPrice = criteria.priceMax || 10000000

    let url = `${this.baseUrl}/cars-for-sale/series/${seriesSlug}/price/${minPrice}/${maxPrice}`

    // Add year filter if specified
    if (criteria.yearFrom || criteria.yearTo) {
      const yearFrom = criteria.yearFrom || 1990
      const yearTo = criteria.yearTo || new Date().getFullYear() + 1
      url += `/year/${yearFrom}/${yearTo}`
    }

    // Sort by price low-to-high for a more balanced market view
    // Default was "price-high-to-low" which skewed averages high
    url += '/sort/price-low-to-high'

    // Add page number for pagination
    if (page > 1) {
      url += `/page${page}`
    }

    return url
  }

  /**
   * Normalize make name for Carfind URL
   * Carfind uses specific formats like "Volkswagen-(VW)" for VW
   */
  private normalizeForCarfindUrl(make: string): string {
    const makeMap: Record<string, string> = {
      volkswagen: 'Volkswagen-(VW)',
      vw: 'Volkswagen-(VW)',
      'mercedes-benz': 'Mercedes-Benz',
      mercedes: 'Mercedes-Benz',
      bmw: 'BMW',
      'land rover': 'Land-Rover',
      landrover: 'Land-Rover',
      'alfa romeo': 'Alfa-Romeo',
      'aston martin': 'Aston-Martin',
    }

    const normalized = make.toLowerCase().trim()
    return makeMap[normalized] || make.replace(/\s+/g, '-')
  }

  /**
   * Normalize model name for Carfind URL
   * Carfind uses base model names without variant suffixes (e.g., "KUV" not "KUV100 NXT")
   * Also handles alphanumeric codes like "XUV3XO" -> "XUV-3XO"
   */
  private normalizeModelForCarfindUrl(model: string): string {
    // Common variant suffixes to strip for broader matching
    // e.g., "KUV100 NXT" -> "KUV", "3 Series 320d" -> "3-Series"
    let normalized = model
      .replace(
        /\s+(NXT|GT|GTI|GTD|RS|ST|SE|LE|XE|XLE|SL|GL|LX|EX|Sport|Plus|Pro|Premium|Base|Limited|Executive|Comfort|Style|Luxury|Elite|Classic)\b/gi,
        ''
      )
      .replace(/\s+\d+(\.\d+)?[a-z]?\b/gi, '') // Remove engine sizes like "1.2", "2.0d", "320d"
      .replace(/\s+/g, '-') // Replace remaining spaces with hyphens
      .replace(/-+/g, '-') // Collapse multiple hyphens
      .replace(/-$/, '') // Remove trailing hyphen

    // Model-specific mappings for known exceptions
    const modelMap: Record<string, string> = {
      kuv100: 'KUV',
      'kuv100-nxt': 'KUV',
      xuv3xo: 'XUV-3XO',
      xuv300: 'XUV-300',
      xuv500: 'XUV-500',
      xuv700: 'XUV-700',
      'scorpio-n': 'Scorpio',
      '3-series': '3-Series',
      '5-series': '5-Series',
      'c-class': 'C-Class',
      'e-class': 'E-Class',
      'a-class': 'A-Class',
    }

    const lowered = normalized.toLowerCase()
    if (modelMap[lowered]) {
      return modelMap[lowered]
    }

    // For models like "XUV3XO" that aren't in the map, try to insert hyphen between letters and numbers
    // e.g., "XUV3XO" -> "XUV-3XO"
    normalized = normalized.replace(/([A-Za-z])(\d)/g, '$1-$2')

    return normalized
  }

  /**
   * Parse listings from HTML response
   * Updated Feb 2026 to match Carfind's current HTML structure using "shadowbox flex cols" containers
   */
  private parseListingsFromHtml(html: string, criteria: SearchCriteria): ScrapedListing[] {
    const listings: ScrapedListing[] = []

    try {
      // Carfind uses "shadowbox flex cols" divs for listing cards
      // Each card contains: URL, image, title with year, price, mileage
      // Pattern to match each listing block
      const shadowboxPattern =
        /<div class="shadowbox flex cols">([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>\s*<\/div>\s*<\/a>\s*<\/div>/gi

      // Extract individual listing blocks
      const blocks = html.match(shadowboxPattern) || []

      this.logger.debug({ blockCount: blocks.length, source: this.source }, 'Found shadowbox listing blocks')

      let idCounter = 0

      for (const block of blocks) {
        if (listings.length >= this.config.maxListingsPerSearch) break

        try {
          // Extract URL: href="/cars-for-sale/listing/..."
          const urlMatch = block.match(/href="(\/cars-for-sale\/listing\/[^"]+)"/)
          if (!urlMatch) continue
          const urlPath = urlMatch[1]

          // Extract image URL
          const imgMatch = block.match(/<img[^>]*src="([^"]+)"/)
          const imageUrl = imgMatch ? imgMatch[1] : undefined

          // Extract title with year: e.g., "2023 Volkswagen (VW) Tiguan..."
          const titleMatch = block.match(/<div class="fc_medium"[^>]*>(\d{4})\s+([^<]+)<\/div>/)
          if (!titleMatch) continue

          const year = parseInt(titleMatch[1])
          if (year < 1990 || year > new Date().getFullYear() + 1) continue

          // Extract price: class="h1">R 302 900</div>
          const priceMatch = block.match(/class="h1"[^>]*>R\s*([\d\s,]+)<\/div>/)
          if (!priceMatch) continue

          const price = this.parsePrice(priceMatch[1])
          if (price < 10000 || price > 10000000) continue

          // Extract mileage: "186 303km" in fc-medium bold t18 divs
          const mileageMatch = block.match(/<div class="fc-medium bold t18">\s*([\d\s,]+)\s*km<\/div>/i)
          const mileage = mileageMatch ? this.parseMileage(mileageMatch[1]) : undefined

          // Extract transmission
          const transmissionMatch = block.match(/<div class="fc-medium bold t18">\s*(Automatic|Manual)\s*<\/div>/i)
          const transmission = transmissionMatch ? (transmissionMatch[1].toLowerCase() as TransmissionType) : undefined

          idCounter++

          listings.push({
            externalId: `cf-${Date.now()}-${idCounter}`,
            source: 'carfind',
            sourceUrl: `${this.baseUrl}${urlPath}`,
            make: criteria.make,
            model: criteria.model,
            year,
            price,
            mileage,
            transmission,
            sellerType: 'dealer',
            imageUrl,
          })
        } catch (blockError) {
          this.logger.debug({ error: blockError }, 'Failed to parse listing block')
        }
      }

      // If shadowbox pattern didn't work, fall back to simpler approach
      if (listings.length === 0) {
        this.logger.debug({ source: this.source }, 'Shadowbox parsing yielded no results, trying fallback')
        const simpleListings = this.parseSimpleListings(html, criteria)
        listings.push(...simpleListings)
      }

      this.logger.debug({ count: listings.length, source: this.source }, 'Parsed listings from HTML')
    } catch (error) {
      this.logger.error({ error, source: this.source }, 'Failed to parse Carfind HTML')
    }

    return listings
  }

  /**
   * Simple fallback parsing approach
   */
  private parseSimpleListings(html: string, criteria: SearchCriteria): ScrapedListing[] {
    const listings: ScrapedListing[] = []

    // Find all price occurrences
    const priceMatches = [...html.matchAll(/R\s*([\d][\d\s,]*)/g)]

    // Find all year occurrences
    const yearMatches = [...html.matchAll(/\b(20(?:1[0-9]|2[0-6])|19(?:9[0-9]))\b/g)]

    // Find mileage patterns
    const mileageMatches = [...html.matchAll(/([\d][\d\s,]*)\s*km/gi)]

    // Find listing URLs (updated to match /cars-for-sale/listing/ pattern)
    const urlMatches = [...html.matchAll(/href="(\/cars-for-sale\/listing\/[^"]+)"/g)]

    // Find image URLs
    const imageMatches = [...html.matchAll(/<img[^>]*src="(https:\/\/www\.carfind\.co\.za\/media[^"]+)"/g)]

    // Create listings from the collected data
    // We'll pair prices with nearby years (within reasonable distance in the string)
    const usedPriceIndices = new Set<number>()

    for (let i = 0; i < Math.min(yearMatches.length, 30); i++) {
      const yearMatch = yearMatches[i]
      const year = parseInt(yearMatch[1])
      const yearIndex = yearMatch.index || 0

      // Find nearest price after this year mention
      let nearestPrice: { value: number; index: number } | null = null
      let minDistance = Infinity

      for (let j = 0; j < priceMatches.length; j++) {
        if (usedPriceIndices.has(j)) continue

        const priceMatch = priceMatches[j]
        const priceIndex = priceMatch.index || 0
        const distance = Math.abs(priceIndex - yearIndex)

        // Look for prices within 2000 characters
        if (distance < 2000 && distance < minDistance) {
          const priceValue = this.parsePrice(priceMatch[1])
          if (priceValue >= 50000 && priceValue <= 5000000) {
            nearestPrice = { value: priceValue, index: j }
            minDistance = distance
          }
        }
      }

      if (nearestPrice) {
        usedPriceIndices.add(nearestPrice.index)

        // Find nearby URL - fallback to search page
        let listingUrl = this.buildSearchUrl(criteria)
        for (const urlMatch of urlMatches) {
          const urlIndex = urlMatch.index || 0
          if (Math.abs(urlIndex - yearIndex) < 3000) {
            listingUrl = `${this.baseUrl}${urlMatch[1]}`
            break
          }
        }

        // Find nearby image
        let imageUrl: string | undefined
        for (const imgMatch of imageMatches) {
          const imgIndex = imgMatch.index || 0
          if (Math.abs(imgIndex - yearIndex) < 3000) {
            imageUrl = imgMatch[1]
            break
          }
        }

        // Find nearby mileage
        let mileage: number | undefined
        for (const kmMatch of mileageMatches) {
          const kmIndex = kmMatch.index || 0
          if (Math.abs(kmIndex - yearIndex) < 2000) {
            mileage = this.parseMileage(kmMatch[1])
            break
          }
        }

        listings.push({
          externalId: `cf-${Date.now()}-${i}`,
          source: 'carfind',
          sourceUrl: listingUrl,
          make: criteria.make,
          model: criteria.model,
          year,
          price: nearestPrice.value,
          mileage,
          sellerType: 'dealer',
          imageUrl,
        })
      }
    }

    return listings
  }
}

// Export singleton
export const carfindScraper = new CarfindScraper()
