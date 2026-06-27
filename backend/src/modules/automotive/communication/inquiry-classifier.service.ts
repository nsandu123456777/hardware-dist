import type { FastifyRequest } from 'fastify'
import { prisma } from '../../../config/index.js'
import type { AutomotiveInquiryType, Vehicle, Prisma } from '../../../generated/prisma/client.js'

// ============================================
// Types
// ============================================

export interface ClassificationInput {
  message: string
  conversationHistory?: ConversationMessage[]
  tenantId: string
  branchId?: string
}

export interface ConversationMessage {
  sender: 'customer' | 'agent'
  content: string
  timestamp?: Date
}

export interface ExtractedEntities {
  vehicleMake?: string
  vehicleModel?: string
  vehicleVariant?: string
  vehicleYear?: number
  vehicleColor?: string
  stockNumber?: string
  budgetMin?: number
  budgetMax?: number
  monthlyBudget?: number
  tradeInMake?: string
  tradeInModel?: string
  tradeInYear?: number
  tradeInMileage?: number
  preferredDate?: string
  preferredTime?: string
  preferredBranch?: string
  contactName?: string
  contactPhone?: string
  contactEmail?: string
}

export interface IntentScore {
  type: AutomotiveInquiryType
  confidence: number
}

export type SentimentType = 'positive' | 'neutral' | 'negative'
export type UrgencyLevel = 'low' | 'medium' | 'high' | 'critical'

export interface ClassificationResult {
  intents: IntentScore[]
  primaryIntent: AutomotiveInquiryType
  confidence: number
  entities: ExtractedEntities
  sentiment: SentimentType
  urgency: UrgencyLevel
  suggestedActions: string[]
  matchedVehicle?: MatchedVehicle
}

export interface MatchedVehicle {
  id: string
  make: string
  model: string
  year: number
  stockNumber: string | null
  price: number | null
  matchScore: number
}

// ============================================
// Intent Patterns (Regex-based fallback)
// ============================================

const INTENT_PATTERNS: Record<AutomotiveInquiryType, RegExp[]> = {
  VEHICLE_INQUIRY: [
    /interested in/i,
    /tell me about/i,
    /more info/i,
    /is the .* available/i,
    /stock number/i,
    /looking at/i,
    /saw .* on your/i,
    /what can you tell me about/i,
  ],
  TEST_DRIVE_REQUEST: [
    /test drive/i,
    /come see/i,
    /view the/i,
    /can i see/i,
    /book a viewing/i,
    /when can i/i,
    /make an appointment/i,
    /schedule a visit/i,
  ],
  TRADE_IN_INQUIRY: [
    /trade.?in/i,
    /my current/i,
    /what.*(worth|value|get)/i,
    /swap/i,
    /part exchange/i,
    /sell my/i,
    /give me for/i,
  ],
  PRICE_INQUIRY: [
    /price/i,
    /cost/i,
    /how much/i,
    /afford/i,
    /monthly payment/i,
    /what.*pay/i,
    /best.*offer/i,
    /deal.*price/i,
  ],
  FINANCE_INQUIRY: [
    /finance/i,
    /loan/i,
    /credit/i,
    /payment plan/i,
    /balloon/i,
    /interest rate/i,
    /pre.?approv/i,
    /deposit/i,
    /instalment/i,
  ],
  AVAILABILITY_INQUIRY: [
    /do you have/i,
    /any .* in stock/i,
    /available/i,
    /looking for/i,
    /need a/i,
    /want a/i,
    /searching for/i,
  ],
  SERVICE_INQUIRY: [
    /service/i,
    /workshop/i,
    /repair/i,
    /maintenance/i,
    /book.*service/i,
    /problem with/i,
    /making.*noise/i,
    /check.*(engine|brake|oil)/i,
  ],
  PARTS_INQUIRY: [
    /spare.?part/i,
    /brake pad/i,
    /tire|tyre/i,
    /windscreen/i,
    /headlight/i,
    /battery/i,
    /need.*part/i,
    /replacement/i,
  ],
  COMPLAINT: [
    /unhappy/i,
    /terrible/i,
    /worst/i,
    /complaint/i,
    /unacceptable/i,
    /disgusted/i,
    /never again/i,
    /very disappointed/i,
    /lawyer|attorney|legal/i,
  ],
  NEGOTIATION: [
    /best price/i,
    /discount/i,
    /can you do/i,
    /cash.*deal/i,
    /make.*offer/i,
    /negotiate/i,
    /drop.*price/i,
    /throw in/i,
  ],
  READY_TO_BUY: [
    /i'll take it/i,
    /let's do it/i,
    /ready to buy/i,
    /want to purchase/i,
    /where do i sign/i,
    /when can i collect/i,
    /put down deposit/i,
    /make payment/i,
  ],
  FOLLOW_UP: [
    /any update/i,
    /following up/i,
    /haven't heard/i,
    /waiting for/i,
    /checking on/i,
    /what's happening/i,
    /status of/i,
  ],
  GENERAL_INQUIRY: [/opening hours/i, /where.*located/i, /address/i, /contact/i, /directions/i, /website/i],
  OTHER: [],
}

// Entity extraction patterns
const ENTITY_PATTERNS = {
  stockNumber: /\b(STK|stk)?\s*\d{4,6}\b/i,
  year: /\b(20[0-2]\d|19[89]\d)\b/,
  budget: /[rR]?\s?(\d{1,3}(?:[,.\s]?\d{3})*)\s*(?:k|K|000)?/g,
  mileage: /(\d{1,3}(?:[,.\s]?\d{3})*)\s*(?:km|kms|kilometers|kilometres)/i,
  phone: /(?:\+27|0)[\s.-]?\d{2}[\s.-]?\d{3}[\s.-]?\d{4}/,
  email: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/,
}

// Common vehicle makes (South African market)
const VEHICLE_MAKES = [
  'Toyota',
  'Volkswagen',
  'VW',
  'Ford',
  'BMW',
  'Mercedes',
  'Merc',
  'Mercedes-Benz',
  'Audi',
  'Hyundai',
  'Kia',
  'Nissan',
  'Mazda',
  'Honda',
  'Suzuki',
  'Renault',
  'Isuzu',
  'Mitsubishi',
  'Jeep',
  'Land Rover',
  'Range Rover',
  'Volvo',
  'Porsche',
  'Opel',
  'Haval',
  'GWM',
  'Chery',
  'JAC',
  'BAIC',
  'Mahindra',
]

// Common models by make
const VEHICLE_MODELS: Record<string, string[]> = {
  Toyota: ['Hilux', 'Fortuner', 'Corolla', 'RAV4', 'Land Cruiser', 'Starlet', 'Yaris', 'Prado', 'Quantum', 'Hi-Ace'],
  Volkswagen: ['Polo', 'Golf', 'Tiguan', 'T-Cross', 'Amarok', 'T-Roc', 'Touareg', 'Arteon', 'Caddy'],
  VW: ['Polo', 'Golf', 'Tiguan', 'T-Cross', 'Amarok', 'T-Roc', 'Touareg'],
  Ford: ['Ranger', 'Everest', 'Mustang', 'Focus', 'Fiesta', 'Puma', 'Kuga', 'Territory'],
  BMW: ['3 Series', 'X3', 'X5', '1 Series', '5 Series', 'X1', 'X6', 'M3', 'M4', 'iX'],
  Mercedes: ['C-Class', 'E-Class', 'A-Class', 'GLC', 'GLE', 'CLA', 'GLA', 'S-Class'],
  Hyundai: ['i20', 'Tucson', 'Creta', 'Venue', 'Santa Fe', 'Kona', 'Elantra'],
  Kia: ['Picanto', 'Seltos', 'Sportage', 'Sorento', 'Cerato', 'Rio', 'Carnival'],
  Nissan: ['Navara', 'X-Trail', 'Qashqai', 'Patrol', 'Almera', 'Micra', 'NP200', 'NP300'],
  Isuzu: ['D-Max', 'MU-X', 'KB'],
}

// ============================================
// Inquiry Classifier Service
// ============================================

export class InquiryClassifierService {
  /**
   * Classify an incoming message using pattern matching
   * Note: For production, this would use Claude Haiku API
   */
  async classify(input: ClassificationInput): Promise<ClassificationResult> {
    const { message, conversationHistory = [], tenantId } = input

    // Combine message with recent history for context
    const fullContext = this.buildContext(message, conversationHistory)

    // Pattern-based classification (fallback when AI not available)
    const intents = this.classifyIntents(message)
    const primaryIntent = intents[0]?.type || 'GENERAL_INQUIRY'
    const confidence = intents[0]?.confidence || 0.5

    // Extract entities
    const entities = this.extractEntities(message)

    // Analyze sentiment
    const sentiment = this.analyzeSentiment(message)

    // Determine urgency
    const urgency = this.determineUrgency(intents, sentiment)

    // Try to match vehicle in inventory
    let matchedVehicle: MatchedVehicle | undefined
    if (entities.vehicleMake || entities.vehicleModel || entities.stockNumber) {
      matchedVehicle = await this.matchVehicle(tenantId, entities)
    }

    // Generate suggested actions
    const suggestedActions = this.getSuggestedActions(primaryIntent, entities)

    return {
      intents,
      primaryIntent,
      confidence,
      entities,
      sentiment,
      urgency,
      suggestedActions,
      matchedVehicle,
    }
  }

  /**
   * Classify message using Claude Haiku (future implementation)
   */
  async classifyWithAI(input: ClassificationInput): Promise<ClassificationResult> {
    // For now, fall back to pattern matching
    // In production, this would call Claude Haiku API
    return this.classify(input)
  }

  /**
   * Store classification result in conversation context
   */
  async storeContext(conversationId: string, tenantId: string, result: ClassificationResult): Promise<void> {
    await prisma.conversationAutomotiveContext.upsert({
      where: { conversationId },
      create: {
        conversationId,
        tenantId,
        inquiryType: result.primaryIntent,
        confidence: result.confidence,
        interestedMake: result.entities.vehicleMake,
        interestedModel: result.entities.vehicleModel,
        budgetMin: result.entities.budgetMin,
        budgetMax: result.entities.budgetMax,
        hasTradeIn: !!result.entities.tradeInMake,
        tradeInMake: result.entities.tradeInMake,
        tradeInModel: result.entities.tradeInModel,
        tradeInYear: result.entities.tradeInYear,
        wantsTestDrive: result.primaryIntent === 'TEST_DRIVE_REQUEST',
        interestedVehicleId: result.matchedVehicle?.id,
      },
      update: {
        inquiryType: result.primaryIntent,
        confidence: result.confidence,
        interestedMake: result.entities.vehicleMake,
        interestedModel: result.entities.vehicleModel,
        budgetMin: result.entities.budgetMin,
        budgetMax: result.entities.budgetMax,
        hasTradeIn: !!result.entities.tradeInMake,
        tradeInMake: result.entities.tradeInMake,
        tradeInModel: result.entities.tradeInModel,
        tradeInYear: result.entities.tradeInYear,
        wantsTestDrive: result.primaryIntent === 'TEST_DRIVE_REQUEST',
        interestedVehicleId: result.matchedVehicle?.id,
        updatedAt: new Date(),
      },
    })
  }

  /**
   * Get existing context for a conversation
   */
  async getContext(conversationId: string) {
    return prisma.conversationAutomotiveContext.findUnique({
      where: { conversationId },
      include: {
        interestedVehicle: true,
        routedToBranch: true,
        routedToUser: true,
      },
    })
  }

  // ============================================
  // Private Methods
  // ============================================

  private buildContext(message: string, history: ConversationMessage[]): string {
    const recentMessages = history
      .slice(-5)
      .map((m) => `[${m.sender}]: ${m.content}`)
      .join('\n')

    return recentMessages ? `${recentMessages}\n[customer]: ${message}` : message
  }

  private classifyIntents(message: string): IntentScore[] {
    const scores: IntentScore[] = []

    for (const [intentType, patterns] of Object.entries(INTENT_PATTERNS)) {
      const matchCount = patterns.filter((p) => p.test(message)).length
      if (matchCount > 0) {
        const confidence = Math.min(0.95, 0.6 + matchCount * 0.1)
        scores.push({
          type: intentType as AutomotiveInquiryType,
          confidence,
        })
      }
    }

    // Default to GENERAL_INQUIRY if no matches
    if (scores.length === 0) {
      scores.push({ type: 'GENERAL_INQUIRY', confidence: 0.5 })
    }

    // Sort by confidence descending
    return scores.sort((a, b) => b.confidence - a.confidence)
  }

  private extractEntities(message: string): ExtractedEntities {
    const entities: ExtractedEntities = {}
    const upperMessage = message.toUpperCase()

    // Extract stock number
    const stockMatch = message.match(ENTITY_PATTERNS.stockNumber)
    if (stockMatch) {
      entities.stockNumber = stockMatch[0].toUpperCase().replace(/\s/g, '')
    }

    // Extract year
    const yearMatch = message.match(ENTITY_PATTERNS.year)
    if (yearMatch) {
      entities.vehicleYear = parseInt(yearMatch[1], 10)
    }

    // Extract vehicle make
    for (const make of VEHICLE_MAKES) {
      if (upperMessage.includes(make.toUpperCase())) {
        entities.vehicleMake = make === 'VW' ? 'Volkswagen' : make
        break
      }
    }

    // Extract vehicle model if make found
    if (entities.vehicleMake) {
      const makeKey = entities.vehicleMake === 'Volkswagen' ? 'VW' : entities.vehicleMake
      const models = VEHICLE_MODELS[makeKey] || VEHICLE_MODELS[entities.vehicleMake]
      if (models) {
        for (const model of models) {
          if (upperMessage.includes(model.toUpperCase())) {
            entities.vehicleModel = model
            break
          }
        }
      }
    }

    // Extract budget
    const budgetMatches = message.match(ENTITY_PATTERNS.budget)
    if (budgetMatches) {
      const budgets = budgetMatches
        .map((b) => {
          let value = parseFloat(b.replace(/[rR,.\s]/g, ''))
          if (b.toLowerCase().includes('k')) value *= 1000
          return value
        })
        .filter((v) => v > 10000 && v < 10000000) // Reasonable vehicle price range

      if (budgets.length >= 2) {
        entities.budgetMin = Math.min(...budgets)
        entities.budgetMax = Math.max(...budgets)
      } else if (budgets.length === 1) {
        entities.budgetMax = budgets[0]
      }
    }

    // Extract mileage (for trade-in context)
    const mileageMatch = message.match(ENTITY_PATTERNS.mileage)
    if (mileageMatch) {
      entities.tradeInMileage = parseInt(mileageMatch[1].replace(/[,.\s]/g, ''), 10)
    }

    // Extract contact info
    const phoneMatch = message.match(ENTITY_PATTERNS.phone)
    if (phoneMatch) {
      entities.contactPhone = phoneMatch[0]
    }

    const emailMatch = message.match(ENTITY_PATTERNS.email)
    if (emailMatch) {
      entities.contactEmail = emailMatch[0]
    }

    // Check for trade-in mentions and extract details
    if (/trade.?in|my current|swap|part exchange/i.test(message)) {
      // Try to find make/model for trade-in
      const tradeInSection = message.match(
        /(?:trade|swap|current|my)\s+(?:in\s+)?(?:my\s+)?(\d{4})?\s*([a-zA-Z]+)\s*([a-zA-Z0-9]+)?/i
      )
      if (tradeInSection) {
        if (tradeInSection[1]) entities.tradeInYear = parseInt(tradeInSection[1], 10)

        // Check if the extracted words are makes/models
        const word1 = tradeInSection[2]
        const word2 = tradeInSection[3]

        if (VEHICLE_MAKES.some((m) => m.toLowerCase() === word1?.toLowerCase())) {
          entities.tradeInMake = word1
          entities.tradeInModel = word2
        }
      }
    }

    return entities
  }

  private analyzeSentiment(message: string): SentimentType {
    const positiveWords = [
      'great',
      'love',
      'perfect',
      'excellent',
      'amazing',
      'wonderful',
      'excited',
      'happy',
      'thanks',
      'appreciate',
      'fantastic',
    ]
    const negativeWords = [
      'terrible',
      'awful',
      'hate',
      'disappointed',
      'unhappy',
      'angry',
      'frustrated',
      'worst',
      'bad',
      'horrible',
      'disgusted',
      'unacceptable',
    ]

    const lowerMessage = message.toLowerCase()
    const positiveCount = positiveWords.filter((w) => lowerMessage.includes(w)).length
    const negativeCount = negativeWords.filter((w) => lowerMessage.includes(w)).length

    if (negativeCount > positiveCount) return 'negative'
    if (positiveCount > negativeCount) return 'positive'
    return 'neutral'
  }

  private determineUrgency(intents: IntentScore[], sentiment: SentimentType): UrgencyLevel {
    const primaryIntent = intents[0]?.type

    // Critical urgency for complaints and ready-to-buy signals
    if (primaryIntent === 'COMPLAINT') return 'critical'
    if (primaryIntent === 'READY_TO_BUY') return 'critical'
    if (primaryIntent === 'NEGOTIATION' && sentiment === 'negative') return 'high'

    // High urgency for test drive requests (they're ready to come in)
    if (primaryIntent === 'TEST_DRIVE_REQUEST') return 'high'

    // Medium urgency for most inquiries
    if (['VEHICLE_INQUIRY', 'PRICE_INQUIRY', 'FINANCE_INQUIRY', 'TRADE_IN_INQUIRY'].includes(primaryIntent!)) {
      return 'medium'
    }

    return 'low'
  }

  private async matchVehicle(tenantId: string, entities: ExtractedEntities): Promise<MatchedVehicle | undefined> {
    const where: Prisma.VehicleWhereInput = {
      tenantId,
      status: 'IN_STOCK',
      deletedAt: null,
    }

    // Match by stock number first (exact match)
    if (entities.stockNumber) {
      where.stockNumber = { contains: entities.stockNumber, mode: 'insensitive' }
    } else {
      // Match by make/model
      if (entities.vehicleMake) {
        where.make = { contains: entities.vehicleMake, mode: 'insensitive' }
      }
      if (entities.vehicleModel) {
        where.model = { contains: entities.vehicleModel, mode: 'insensitive' }
      }
      if (entities.vehicleYear) {
        where.year = entities.vehicleYear
      }
    }

    const vehicles = await prisma.vehicle.findMany({
      where,
      take: 1,
      orderBy: { createdAt: 'desc' },
    })

    if (vehicles.length === 0) return undefined

    const vehicle = vehicles[0]
    let matchScore = 0.5
    if (entities.stockNumber && vehicle.stockNumber?.includes(entities.stockNumber)) matchScore = 1.0
    if (entities.vehicleMake && vehicle.make.toLowerCase() === entities.vehicleMake.toLowerCase()) matchScore += 0.2
    if (entities.vehicleModel && vehicle.model.toLowerCase() === entities.vehicleModel.toLowerCase()) matchScore += 0.2
    if (entities.vehicleYear && vehicle.year === entities.vehicleYear) matchScore += 0.1

    return {
      id: vehicle.id,
      make: vehicle.make,
      model: vehicle.model,
      year: vehicle.year,
      stockNumber: vehicle.stockNumber,
      price: vehicle.listPrice ? Number(vehicle.listPrice) : null,
      matchScore: Math.min(1, matchScore),
    }
  }

  private getSuggestedActions(intent: AutomotiveInquiryType, entities: ExtractedEntities): string[] {
    const actions: string[] = []

    switch (intent) {
      case 'VEHICLE_INQUIRY':
        actions.push('send_vehicle_info')
        actions.push('offer_test_drive')
        if (!entities.contactPhone) actions.push('request_contact_details')
        break

      case 'TEST_DRIVE_REQUEST':
        actions.push('schedule_test_drive')
        actions.push('confirm_availability')
        break

      case 'TRADE_IN_INQUIRY':
        actions.push('request_trade_in_photos')
        actions.push('schedule_appraisal')
        break

      case 'PRICE_INQUIRY':
      case 'FINANCE_INQUIRY':
        actions.push('send_quote')
        actions.push('calculate_finance_options')
        break

      case 'READY_TO_BUY':
        actions.push('prepare_deal')
        actions.push('escalate_to_sales_manager')
        break

      case 'COMPLAINT':
        actions.push('escalate_to_manager')
        actions.push('acknowledge_and_apologize')
        break

      case 'NEGOTIATION':
        actions.push('check_margin_availability')
        actions.push('escalate_if_needed')
        break

      default:
        actions.push('respond_promptly')
    }

    return actions
  }
}
