import Anthropic from '@anthropic-ai/sdk'
import { prisma } from '../../../config/index.js'
import { NotFoundError, BadRequestError } from '../../../utils/errors.js'
import { logger } from '../../../utils/logger.js'
import { FinanceCalculationService } from '../finance-application/finance-calculation.service.js'
import type {
  CopilotChatInput,
  CopilotChatResponse,
  ConversationContext,
  ContactContext,
  AutomotiveContext,
  MessageContext,
  SuggestedAction,
  MatchedVehicleInfo,
  CrossChannelContext,
  CrossChannelSummary,
  CrossChannelMessage,
} from './copilot.schema.js'

// ============================================
// Tool Definitions for Claude
// ============================================

const COPILOT_TOOLS: Anthropic.Tool[] = [
  {
    name: 'search_inventory',
    description:
      'Search available vehicles in inventory. Use this when the customer asks about vehicle availability, looking for specific makes/models, or wants suggestions.',
    input_schema: {
      type: 'object' as const,
      properties: {
        make: { type: 'string', description: 'Vehicle make (e.g., Toyota, BMW)' },
        model: { type: 'string', description: 'Vehicle model' },
        minPrice: { type: 'number', description: 'Minimum price' },
        maxPrice: { type: 'number', description: 'Maximum price' },
        minYear: { type: 'number', description: 'Minimum year' },
        maxYear: { type: 'number', description: 'Maximum year' },
        maxMileage: { type: 'number', description: 'Maximum mileage in km' },
        bodyType: { type: 'string', description: 'Body type (SUV, Sedan, Hatchback, etc.)' },
        fuelType: { type: 'string', description: 'Fuel type (Petrol, Diesel, Hybrid, Electric)' },
        limit: { type: 'number', description: 'Number of results to return (max 10)' },
      },
    },
  },
  {
    name: 'get_vehicle_details',
    description:
      'Get detailed information about a specific vehicle by stock number or ID. Use when customer asks about a specific vehicle.',
    input_schema: {
      type: 'object' as const,
      properties: {
        stockNumber: { type: 'string', description: 'Vehicle stock number' },
        vehicleId: { type: 'string', description: 'Vehicle ID (alternative to stock number)' },
      },
    },
  },
  {
    name: 'calculate_finance',
    description:
      'Calculate monthly payment and finance options for a vehicle purchase. Use when customer asks about affordability, payments, or finance.',
    input_schema: {
      type: 'object' as const,
      properties: {
        vehiclePrice: { type: 'number', description: 'Vehicle price in Rands' },
        deposit: { type: 'number', description: 'Deposit amount (optional)' },
        term: { type: 'number', description: 'Loan term in months (36, 48, 60, 72)' },
        balloon: { type: 'number', description: 'Balloon payment percentage (0-50)' },
        interestRate: { type: 'number', description: 'Annual interest rate (default 11.75)' },
      },
      required: ['vehiclePrice'],
    },
  },
  {
    name: 'get_contact_history',
    description:
      'Get customer history including previous deals, test drives, quotes, and interactions. Use to understand customer relationship.',
    input_schema: {
      type: 'object' as const,
      properties: {
        contactId: { type: 'string', description: 'Contact ID' },
      },
      required: ['contactId'],
    },
  },
]

// ============================================
// Copilot Service
// ============================================

export class CopilotService {
  private anthropic: Anthropic | null = null
  private financeService: FinanceCalculationService

  constructor() {
    this.financeService = new FinanceCalculationService()

    // Initialize Anthropic client if API key is available
    const apiKey = process.env.ANTHROPIC_API_KEY
    if (apiKey) {
      this.anthropic = new Anthropic({ apiKey })
    } else {
      logger.warn('ANTHROPIC_API_KEY not configured - Co-pilot will use fallback responses')
    }
  }

  /**
   * Main chat endpoint - process a user message and return AI response
   */
  async chat(
    tenantId: string,
    conversationId: string,
    userId: string,
    input: CopilotChatInput
  ): Promise<CopilotChatResponse> {
    // Build conversation context
    const context = await this.buildConversationContext(tenantId, conversationId)

    // Get tenant info for personalization
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true },
    })

    // If no API key, return a helpful fallback
    if (!this.anthropic) {
      return this.getFallbackResponse(input.message, context)
    }

    try {
      // Build system prompt with context
      const systemPrompt = this.buildSystemPrompt(tenant?.name || 'our dealership', context)

      // Build messages for Claude
      const messages: Anthropic.MessageParam[] = []

      // Add conversation history if requested
      if (input.includeHistory && context.recentMessages.length > 0) {
        // Add a summary of recent conversation
        const conversationSummary = context.recentMessages
          .slice(-5)
          .map((m) => `[${m.direction === 'inbound' ? 'Customer' : 'Agent'}]: ${m.content.substring(0, 200)}`)
          .join('\n')

        messages.push({
          role: 'user',
          content: `Here is the recent conversation for context:\n\n${conversationSummary}\n\n---\n\nNow, help me with this: ${input.message}`,
        })
      } else {
        messages.push({
          role: 'user',
          content: input.message,
        })
      }

      // Call Claude with tools
      const response = await this.anthropic.messages.create({
        model: process.env.AI_MODEL || 'claude-3-haiku-20240307',
        max_tokens: parseInt(process.env.AI_MAX_TOKENS || '1024', 10),
        system: systemPrompt,
        tools: COPILOT_TOOLS,
        messages,
      })

      // Process response and handle tool calls
      return await this.processResponse(response, tenantId, context)
    } catch (error) {
      logger.error({ error, conversationId }, 'Copilot chat error')

      // Return graceful fallback
      return {
        response: "I'm having trouble processing your request right now. Please try again or ask a different question.",
        suggestedActions: [
          {
            id: 'retry',
            label: 'Try Again',
            action: 'retry',
          },
        ],
      }
    }
  }

  /**
   * Execute a quick action (summarize, sentiment, etc.)
   */
  async quickAction(tenantId: string, conversationId: string, action: string): Promise<CopilotChatResponse> {
    const context = await this.buildConversationContext(tenantId, conversationId)

    const actionPrompts: Record<string, string> = {
      summarize: 'Provide a brief 2-3 sentence summary of this conversation so far.',
      sentiment: 'Analyze the customer sentiment in this conversation. Is it positive, negative, or neutral? Why?',
      about_contact: 'Tell me what we know about this customer based on the conversation and their history.',
      suggest_reply: "Suggest a professional reply to the customer's last message.",
      next_steps: 'Based on this conversation, what should be the next steps to move this lead forward?',
      suggest_vehicles:
        'Based on what the customer has mentioned, suggest some vehicles from our inventory that might interest them.',
      calculate_finance: 'If the customer has mentioned a vehicle or budget, calculate some finance options for them.',
    }

    const prompt = actionPrompts[action] || 'Help me with this conversation.'

    return this.chat(tenantId, conversationId, '', { message: prompt, includeHistory: true })
  }

  // ============================================
  // Tool Handlers
  // ============================================

  private async handleToolCall(toolName: string, toolInput: Record<string, any>, tenantId: string): Promise<string> {
    switch (toolName) {
      case 'search_inventory':
        return this.toolSearchInventory(tenantId, toolInput)
      case 'get_vehicle_details':
        return this.toolGetVehicleDetails(tenantId, toolInput)
      case 'calculate_finance':
        return this.toolCalculateFinance(toolInput)
      case 'get_contact_history':
        return this.toolGetContactHistory(tenantId, toolInput)
      default:
        return JSON.stringify({ error: `Unknown tool: ${toolName}` })
    }
  }

  private async toolSearchInventory(tenantId: string, input: Record<string, any>): Promise<string> {
    const where: any = {
      tenantId,
      status: 'IN_STOCK',
      deletedAt: null,
    }

    if (input.make) {
      where.make = { contains: input.make, mode: 'insensitive' }
    }
    if (input.model) {
      where.model = { contains: input.model, mode: 'insensitive' }
    }
    if (input.minPrice || input.maxPrice) {
      where.listPrice = {}
      if (input.minPrice) where.listPrice.gte = input.minPrice
      if (input.maxPrice) where.listPrice.lte = input.maxPrice
    }
    if (input.minYear || input.maxYear) {
      where.year = {}
      if (input.minYear) where.year.gte = input.minYear
      if (input.maxYear) where.year.lte = input.maxYear
    }
    if (input.maxMileage) {
      where.mileage = { lte: input.maxMileage }
    }
    if (input.bodyType) {
      where.bodyType = { equals: input.bodyType, mode: 'insensitive' }
    }
    if (input.fuelType) {
      where.fuelType = { equals: input.fuelType, mode: 'insensitive' }
    }

    const vehicles = await prisma.vehicle.findMany({
      where,
      take: Math.min(input.limit || 5, 10),
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        make: true,
        model: true,
        variant: true,
        year: true,
        stockNumber: true,
        listPrice: true,
        mileage: true,
        status: true,
        exteriorColor: true,
        fuelType: true,
        transmission: true,
      },
    })

    if (vehicles.length === 0) {
      return JSON.stringify({
        message: 'No vehicles found matching the criteria',
        count: 0,
        vehicles: [],
      })
    }

    return JSON.stringify({
      count: vehicles.length,
      vehicles: vehicles.map((v) => ({
        id: v.id,
        stockNumber: v.stockNumber,
        make: v.make,
        model: v.model,
        variant: v.variant,
        year: v.year,
        price: v.listPrice ? Number(v.listPrice) : null,
        mileage: v.mileage,
        color: v.exteriorColor,
        fuelType: v.fuelType,
        transmission: v.transmission,
      })),
    })
  }

  private async toolGetVehicleDetails(tenantId: string, input: Record<string, any>): Promise<string> {
    const where: any = { tenantId, deletedAt: null }

    if (input.stockNumber) {
      where.stockNumber = { contains: input.stockNumber, mode: 'insensitive' }
    } else if (input.vehicleId) {
      where.id = input.vehicleId
    } else {
      return JSON.stringify({ error: 'Either stockNumber or vehicleId is required' })
    }

    const vehicle = await prisma.vehicle.findFirst({
      where,
      include: {
        branch: { select: { name: true, address: true, phone: true } },
      },
    })

    if (!vehicle) {
      return JSON.stringify({ error: 'Vehicle not found' })
    }

    return JSON.stringify({
      id: vehicle.id,
      stockNumber: vehicle.stockNumber,
      make: vehicle.make,
      model: vehicle.model,
      variant: vehicle.variant,
      year: vehicle.year,
      price: vehicle.listPrice ? Number(vehicle.listPrice) : null,
      mileage: vehicle.mileage,
      color: vehicle.exteriorColor,
      fuelType: vehicle.fuelType,
      transmission: vehicle.transmission,
      engineSize: vehicle.engineSize,
      status: vehicle.status,
      condition: vehicle.condition,
      description: vehicle.description,
      branch: vehicle.branch
        ? { name: vehicle.branch.name, address: vehicle.branch.address, phone: vehicle.branch.phone }
        : null,
    })
  }

  private toolCalculateFinance(input: Record<string, any>): string {
    try {
      const result = this.financeService.calculatePayment({
        principal: input.vehiclePrice,
        interestRate: input.interestRate || 11.75,
        termMonths: input.term || 60,
        balloon: input.balloon || 0,
        deposit: input.deposit || 0,
      })

      // Also generate multiple scenarios
      const scenarios = this.financeService
        .generateFinanceOptions(input.vehiclePrice, input.deposit || 0, input.interestRate || 11.75)
        .slice(0, 6)

      return JSON.stringify({
        requestedOption: result,
        scenarios: scenarios.map((s) => ({
          term: s.term,
          deposit: s.deposit,
          depositPercent: s.depositPercent,
          balloon: s.balloonPercent,
          monthlyPayment: s.monthlyPayment,
          totalRepayment: s.totalRepayment,
        })),
      })
    } catch (error) {
      return JSON.stringify({ error: error instanceof Error ? error.message : 'Calculation error' })
    }
  }

  private async toolGetContactHistory(tenantId: string, input: Record<string, any>): Promise<string> {
    const contact = await prisma.contact.findFirst({
      where: { id: input.contactId, tenantId },
      include: {
        deals: {
          take: 5,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            name: true,
            value: true,
            isWon: true,
            isLost: true,
            createdAt: true,
            vehicle: { select: { make: true, model: true, year: true } },
          },
        },
        testDrives: {
          take: 5,
          orderBy: { startTime: 'desc' },
          select: {
            id: true,
            status: true,
            startTime: true,
            vehicle: { select: { make: true, model: true, year: true } },
          },
        },
        quotes: {
          take: 3,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            quoteNumber: true,
            total: true,
            status: true,
            createdAt: true,
          },
        },
      },
    })

    if (!contact) {
      return JSON.stringify({ error: 'Contact not found' })
    }

    return JSON.stringify({
      dealsCount: contact.deals.length,
      deals: contact.deals.map((d) => ({
        name: d.name,
        value: Number(d.value),
        status: d.isWon ? 'won' : d.isLost ? 'lost' : 'open',
        date: d.createdAt,
        vehicle: d.vehicle ? `${d.vehicle.year} ${d.vehicle.make} ${d.vehicle.model}` : null,
      })),
      testDrivesCount: contact.testDrives.length,
      testDrives: contact.testDrives.map((td) => ({
        status: td.status,
        date: td.startTime,
        vehicle: td.vehicle ? `${td.vehicle.year} ${td.vehicle.make} ${td.vehicle.model}` : null,
      })),
      quotesCount: contact.quotes.length,
      quotes: contact.quotes.map((q) => ({
        number: q.quoteNumber,
        total: Number(q.total),
        status: q.status,
        date: q.createdAt,
      })),
    })
  }

  // ============================================
  // Helper Methods
  // ============================================

  private async buildConversationContext(tenantId: string, conversationId: string): Promise<ConversationContext> {
    const conversation = await prisma.conversation.findFirst({
      where: { id: conversationId, tenantId, deletedAt: null },
      include: {
        contact: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,

            _count: {
              select: {
                deals: true,
                testDrives: true,
              },
            },
          },
        },
        messages: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            direction: true,
            content: true,
            createdAt: true,
            sender: { select: { firstName: true, lastName: true } },
          },
        },
        automotiveContext: true,
      },
    })

    if (!conversation) {
      throw new NotFoundError('Conversation', conversationId)
    }

    // Build contact context
    const contactContext = conversation.contact ? this.buildContactContextFromData(conversation.contact) : undefined

    // Build automotive context
    const automotiveContext = conversation.automotiveContext
      ? this.buildAutomotiveContextFromData(conversation.automotiveContext)
      : undefined

    // Build message context
    const recentMessages: MessageContext[] = conversation.messages.reverse().map((m) => ({
      direction: m.direction as 'inbound' | 'outbound',
      content: m.content || '',
      timestamp: m.createdAt,
      senderName: m.sender ? `${m.sender.firstName} ${m.sender.lastName}` : undefined,
    }))

    // Build cross-channel context if contact is linked
    const crossChannelContext = conversation.contactId
      ? await this.buildCrossChannelContext(tenantId, conversation.contactId, conversationId, conversation.channel)
      : undefined

    return {
      conversationId,
      channel: conversation.channel,
      subject: conversation.subject || undefined,
      messageCount: conversation.messages.length,
      lastMessageAt: conversation.lastMessageAt || undefined,
      contact: contactContext,
      automotiveContext,
      recentMessages,
      crossChannelContext,
    }
  }

  private buildContactContextFromData(contact: any): ContactContext {
    return {
      id: contact.id,
      name: `${contact.firstName} ${contact.lastName}`.trim(),
      email: contact.email || undefined,
      phone: contact.phone || undefined,
      company: contact.company?.name,
      previousDeals: contact._count.deals,
      previousTestDrives: contact._count.testDrives,
    }
  }

  private buildAutomotiveContextFromData(ac: any): AutomotiveContext {
    const tradeInDetails = ac.hasTradeIn
      ? {
          make: ac.tradeInMake || undefined,
          model: ac.tradeInModel || undefined,
          year: ac.tradeInYear || undefined,
        }
      : undefined

    const budgetRange =
      ac.budgetMin || ac.budgetMax
        ? {
            min: ac.budgetMin ? Number(ac.budgetMin) : undefined,
            max: ac.budgetMax ? Number(ac.budgetMax) : undefined,
          }
        : undefined

    return {
      inquiryType: ac.inquiryType || undefined,
      confidence: ac.confidence || undefined,
      hasTradeIn: ac.hasTradeIn,
      wantsTestDrive: ac.wantsTestDrive,
      tradeInDetails,
      budgetRange,
    }
  }

  /**
   * Build cross-channel context for a contact
   * Fetches conversations from other channels to give the AI full customer picture
   */
  private async buildCrossChannelContext(
    tenantId: string,
    contactId: string,
    currentConversationId: string,
    currentChannel: string
  ): Promise<CrossChannelContext | undefined> {
    // Get all other conversations for this contact
    const otherConversations = await prisma.conversation.findMany({
      where: {
        tenantId,
        contactId,
        id: { not: currentConversationId },
        deletedAt: null,
      },
      orderBy: { lastMessageAt: 'desc' },
      take: 10, // Limit to 10 most recent
      select: {
        id: true,
        channel: true,
        subject: true,
        status: true,
        lastMessageAt: true,
        messages: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 3, // Get 3 most recent messages per conversation
          select: {
            direction: true,
            content: true,
            createdAt: true,
          },
        },
      },
    })

    if (otherConversations.length === 0) {
      return undefined
    }

    // Build channel summaries
    const channelMap = new Map<string, { count: number; lastMessageAt?: Date; status: string }>()
    for (const conv of otherConversations) {
      const existing = channelMap.get(conv.channel)
      if (existing) {
        existing.count++
        if (conv.lastMessageAt && (!existing.lastMessageAt || conv.lastMessageAt > existing.lastMessageAt)) {
          existing.lastMessageAt = conv.lastMessageAt
          existing.status = conv.status
        }
      } else {
        channelMap.set(conv.channel, {
          count: 1,
          lastMessageAt: conv.lastMessageAt || undefined,
          status: conv.status,
        })
      }
    }

    const channels: CrossChannelSummary[] = Array.from(channelMap.entries()).map(([channel, data]) => ({
      channel,
      conversationCount: data.count,
      lastMessageAt: data.lastMessageAt,
      status: data.status,
    }))

    // Get recent messages from other channels (up to 10 most recent)
    const recentCrossChannelMessages: CrossChannelMessage[] = []
    for (const conv of otherConversations) {
      for (const msg of conv.messages) {
        recentCrossChannelMessages.push({
          channel: conv.channel,
          direction: msg.direction as 'inbound' | 'outbound',
          content: msg.content || '',
          timestamp: msg.createdAt,
          conversationSubject: conv.subject || undefined,
        })
      }
    }

    // Sort by timestamp and limit
    recentCrossChannelMessages.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
    const limitedMessages = recentCrossChannelMessages.slice(0, 10)

    return {
      hasOtherChannels: channels.some((c) => c.channel !== currentChannel),
      channels,
      totalConversations: otherConversations.length,
      recentCrossChannelMessages: limitedMessages,
    }
  }

  private buildSystemPrompt(dealershipName: string, context: ConversationContext): string {
    const parts: string[] = []

    parts.push(
      `You are an AI assistant for ${dealershipName}, a vehicle dealership. Help sales staff respond to customer inquiries efficiently and professionally.`
    )
    parts.push(
      `\nYou have access to tools to search inventory, get vehicle details, calculate finance options, and view customer history. Use them when helpful.`
    )

    this.addConversationContext(parts, context)
    this.addContactContext(parts, context)
    this.addAutomotiveContext(parts, context)
    this.addCrossChannelContext(parts, context)

    parts.push(`\nGuidelines:`)
    parts.push(`- Be helpful, professional, and concise`)
    parts.push(`- When suggesting vehicles, include stock numbers`)
    parts.push(`- Format prices as Rands (R) with thousands separators`)
    parts.push(`- If asked about finance, provide monthly payment estimates`)
    parts.push(`- Suggest relevant next steps when appropriate`)

    return parts.join('\n')
  }

  private addConversationContext(parts: string[], context: ConversationContext): void {
    parts.push(`\nConversation context:`)
    parts.push(`- Channel: ${context.channel}`)
    if (context.subject) {
      parts.push(`- Subject: ${context.subject}`)
    }
    parts.push(`- Messages: ${context.messageCount}`)
  }

  private addContactContext(parts: string[], context: ConversationContext): void {
    if (!context.contact) return

    parts.push(`\nCustomer information:`)
    parts.push(`- Name: ${context.contact.name}`)
    if (context.contact.email) {
      parts.push(`- Email: ${context.contact.email}`)
    }
    if (context.contact.phone) {
      parts.push(`- Phone: ${context.contact.phone}`)
    }
    if (context.contact.company) {
      parts.push(`- Company: ${context.contact.company}`)
    }
    if (context.contact.previousDeals) {
      parts.push(`- Previous deals: ${context.contact.previousDeals}`)
    }
    if (context.contact.previousTestDrives) {
      parts.push(`- Previous test drives: ${context.contact.previousTestDrives}`)
    }
  }

  private addAutomotiveContext(parts: string[], context: ConversationContext): void {
    if (!context.automotiveContext) return

    const ac = context.automotiveContext
    parts.push(`\nInquiry classification:`)

    if (ac.inquiryType) {
      const confidence = Math.round((ac.confidence || 0) * 100)
      parts.push(`- Type: ${ac.inquiryType} (${confidence}% confidence)`)
    }

    if (ac.hasTradeIn) {
      parts.push(`- Has trade-in: Yes`)
      if (ac.tradeInDetails) {
        const { year = '', make = '', model = '' } = ac.tradeInDetails
        const tradeInInfo = `${year} ${make} ${model}`.trim()
        if (tradeInInfo) {
          parts.push(`  - Trade-in: ${tradeInInfo}`)
        }
      }
    }

    if (ac.wantsTestDrive) {
      parts.push(`- Wants test drive: Yes`)
    }

    if (ac.budgetRange) {
      const { min, max } = ac.budgetRange
      if (min && max) {
        parts.push(`- Budget: R${min.toLocaleString()} - R${max.toLocaleString()}`)
      } else if (max) {
        parts.push(`- Budget: up to R${max.toLocaleString()}`)
      }
    }
  }

  private addCrossChannelContext(parts: string[], context: ConversationContext): void {
    if (!context.crossChannelContext || !context.crossChannelContext.hasOtherChannels) {
      return
    }

    const cc = context.crossChannelContext
    parts.push(`\n🔗 Cross-channel history (this customer has contacted us via multiple channels):`)
    parts.push(`- Total other conversations: ${cc.totalConversations}`)

    for (const ch of cc.channels) {
      const channelLabel = ch.channel.charAt(0).toUpperCase() + ch.channel.slice(1)
      const lastMsg = ch.lastMessageAt ? ` (last: ${ch.lastMessageAt.toLocaleDateString()})` : ''
      parts.push(`- ${channelLabel}: ${ch.conversationCount} conversation(s)${lastMsg} [${ch.status}]`)
    }

    if (cc.recentCrossChannelMessages.length > 0) {
      parts.push(`\nRecent messages from other channels:`)
      for (const msg of cc.recentCrossChannelMessages.slice(0, 5)) {
        const dir = msg.direction === 'inbound' ? 'Customer' : 'Agent'
        const channel = msg.channel.charAt(0).toUpperCase() + msg.channel.slice(1)
        const preview = msg.content.substring(0, 100) + (msg.content.length > 100 ? '...' : '')
        parts.push(`[${channel}] ${dir}: ${preview}`)
      }
    }

    parts.push(`\nNote: Use this cross-channel context to provide informed, consistent responses.`)
  }

  private async processResponse(
    response: Anthropic.Message,
    tenantId: string,
    context: ConversationContext
  ): Promise<CopilotChatResponse> {
    // Check for tool use
    const toolUseBlocks = response.content.filter(
      (block: Anthropic.ContentBlock): block is Anthropic.ToolUseBlock => block.type === 'tool_use'
    )

    if (toolUseBlocks.length > 0) {
      // Execute tools and get final response
      const toolResults: Anthropic.ToolResultBlockParam[] = []

      for (const toolUse of toolUseBlocks) {
        const result = await this.handleToolCall(toolUse.name, toolUse.input as Record<string, any>, tenantId)
        toolResults.push({
          type: 'tool_result',
          tool_use_id: toolUse.id,
          content: result,
        })
      }

      // Continue conversation with tool results
      const continuedResponse = await this.anthropic!.messages.create({
        model: process.env.AI_MODEL || 'claude-3-haiku-20240307',
        max_tokens: parseInt(process.env.AI_MAX_TOKENS || '1024', 10),
        messages: [
          { role: 'user', content: 'Continue based on the tool results' },
          { role: 'assistant', content: response.content },
          { role: 'user', content: toolResults },
        ],
      })

      // Extract text from continued response
      const textBlock = continuedResponse.content.find(
        (block: Anthropic.ContentBlock): block is Anthropic.TextBlock => block.type === 'text'
      )

      return {
        response: textBlock?.text || 'I processed your request but could not generate a response.',
        suggestedActions: this.generateSuggestedActions(context),
        crossChannelInfo: this.buildCrossChannelInfo(context),
      }
    }

    // No tool use - extract text response
    const textBlock = response.content.find(
      (block: Anthropic.ContentBlock): block is Anthropic.TextBlock => block.type === 'text'
    )

    return {
      response: textBlock?.text || 'I could not generate a response.',
      suggestedActions: this.generateSuggestedActions(context),
      crossChannelInfo: this.buildCrossChannelInfo(context),
    }
  }

  private buildCrossChannelInfo(context: ConversationContext): CopilotChatResponse['crossChannelInfo'] {
    const cc = context.crossChannelContext
    if (!cc || !cc.hasOtherChannels) {
      return undefined
    }

    return {
      hasOtherChannels: true,
      channelCount: cc.channels.length,
      channels: cc.channels.map((c) => c.channel),
    }
  }

  private generateSuggestedActions(context: ConversationContext): SuggestedAction[] {
    const actions: SuggestedAction[] = []

    // Always offer to suggest a reply
    actions.push({
      id: 'suggest_reply',
      label: 'Draft Reply',
      description: 'Generate a suggested response',
      action: 'suggest_reply',
    })

    // If there's automotive context, offer relevant actions
    if (context.automotiveContext) {
      if (context.automotiveContext.wantsTestDrive) {
        actions.push({
          id: 'schedule_test_drive',
          label: 'Schedule Test Drive',
          description: 'Create a test drive appointment',
          action: 'create_test_drive',
          params: { contactId: context.contact?.id },
        })
      }

      if (context.automotiveContext.inquiryType === 'READY_TO_BUY') {
        actions.push({
          id: 'create_deal',
          label: 'Create Deal',
          description: 'Start a new deal for this customer',
          action: 'create_deal',
          params: { contactId: context.contact?.id },
        })
      }
    }

    // Offer to search inventory
    actions.push({
      id: 'suggest_vehicles',
      label: 'Find Vehicles',
      description: 'Search for matching vehicles',
      action: 'suggest_vehicles',
    })

    return actions.slice(0, 4) // Max 4 actions
  }

  private getFallbackResponse(message: string, context: ConversationContext): CopilotChatResponse {
    const lowerMessage = message.toLowerCase()
    const baseResponse = "I'm here to help, but my AI capabilities are currently limited. "

    const response = this.generateFallbackResponse(lowerMessage, context, baseResponse)
    const suggestedActions = this.getFallbackActions()

    return { response, suggestedActions }
  }

  private generateFallbackResponse(lowerMessage: string, context: ConversationContext, baseResponse: string): string {
    if (lowerMessage.includes('summar')) {
      const contactInfo = context.contact ? ` with ${context.contact.name}` : ''
      return `${baseResponse}This conversation has ${context.messageCount} messages${contactInfo}.`
    }

    if (lowerMessage.includes('sentiment') || lowerMessage.includes('feeling')) {
      return `${baseResponse}To analyze sentiment, I would need my full AI capabilities enabled.`
    }

    if (lowerMessage.includes('vehicle') || lowerMessage.includes('car')) {
      return `${baseResponse}You can search our inventory using the vehicle search feature.`
    }

    if (lowerMessage.includes('finance') || lowerMessage.includes('payment')) {
      return `${baseResponse}Use the finance calculator in the deal detail page for payment estimates.`
    }

    return `${baseResponse}Please try using the quick action buttons above, or contact support if you need help.`
  }

  private getFallbackActions(): SuggestedAction[] {
    return [
      { id: 'summarize', label: 'Summarize', action: 'summarize' },
      { id: 'suggest_vehicles', label: 'Find Vehicles', action: 'suggest_vehicles' },
    ]
  }
}
