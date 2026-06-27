/**
 * AI Helpdesk Service
 * General-purpose AI assistant with RAG capabilities for inventory, finance, and customer data
 */

import Anthropic from '@anthropic-ai/sdk'
import { prisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'
import { FinanceCalculationService } from '../automotive/finance-application/finance-calculation.service.js'
import type { HelpdeskChatInput, HelpdeskChatResponse, HelpdeskMessage, SuggestedAction } from './helpdesk.schema.js'

// ============================================
// Configuration
// ============================================

const HELPDESK_MODEL = process.env.HELPDESK_MODEL || 'claude-sonnet-4-20250514'
const HELPDESK_INPUT_COST_PER_MILLION = 3.0
const HELPDESK_OUTPUT_COST_PER_MILLION = 15.0

// Conversation limits
const MAX_CONVERSATION_MESSAGES = 20
const MAX_MESSAGE_LENGTH = 8000
const MAX_ESTIMATED_TOKENS = 100000

// ============================================
// Tool Definitions
// ============================================

const HELPDESK_TOOLS: Anthropic.Tool[] = [
  {
    name: 'search_inventory',
    description:
      'Search available vehicles in inventory. Use when customer asks about vehicle availability, specific makes/models, or wants recommendations.',
    input_schema: {
      type: 'object' as const,
      properties: {
        make: { type: 'string', description: 'Vehicle make (e.g., Toyota, BMW)' },
        model: { type: 'string', description: 'Vehicle model' },
        minPrice: { type: 'number', description: 'Minimum price in Rands' },
        maxPrice: { type: 'number', description: 'Maximum price in Rands' },
        minYear: { type: 'number', description: 'Minimum year' },
        maxYear: { type: 'number', description: 'Maximum year' },
        maxMileage: { type: 'number', description: 'Maximum mileage in km' },
        bodyType: { type: 'string', description: 'Body type (SUV, Sedan, Hatchback, Bakkie, etc.)' },
        fuelType: { type: 'string', description: 'Fuel type (Petrol, Diesel, Hybrid, Electric)' },
        transmission: { type: 'string', description: 'Transmission type (Automatic, Manual)' },
        limit: { type: 'number', description: 'Number of results (default 5, max 10)' },
      },
    },
  },
  {
    name: 'get_vehicle_details',
    description: 'Get detailed information about a specific vehicle by stock number or ID.',
    input_schema: {
      type: 'object' as const,
      properties: {
        stockNumber: { type: 'string', description: 'Vehicle stock number' },
        vehicleId: { type: 'string', description: 'Vehicle ID (UUID)' },
      },
    },
  },
  {
    name: 'calculate_finance',
    description:
      'Calculate monthly payment and finance options for a vehicle purchase. Use when discussing affordability or payment plans.',
    input_schema: {
      type: 'object' as const,
      properties: {
        vehiclePrice: { type: 'number', description: 'Vehicle price in Rands' },
        deposit: { type: 'number', description: 'Deposit amount (default 0)' },
        term: { type: 'number', description: 'Loan term in months (36, 48, 60, 72). Default 60' },
        balloon: { type: 'number', description: 'Balloon payment percentage (0-50). Default 0' },
        interestRate: { type: 'number', description: 'Annual interest rate. Default 11.75' },
      },
      required: ['vehiclePrice'],
    },
  },
  {
    name: 'get_contact_info',
    description: 'Look up a customer by name, email, or phone number to see their history.',
    input_schema: {
      type: 'object' as const,
      properties: {
        searchTerm: { type: 'string', description: 'Name, email, or phone to search for' },
      },
      required: ['searchTerm'],
    },
  },
  {
    name: 'get_inventory_stats',
    description: 'Get summary statistics about current inventory (counts by make, price ranges, etc.)',
    input_schema: {
      type: 'object' as const,
      properties: {},
    },
  },
  {
    name: 'get_branch_info',
    description: 'Get information about dealership branches including addresses and contact details.',
    input_schema: {
      type: 'object' as const,
      properties: {
        branchId: { type: 'string', description: 'Specific branch ID (optional - returns all if not provided)' },
      },
    },
  },
]

// ============================================
// Helpdesk Service Class
// ============================================

export class HelpdeskService {
  private anthropic: Anthropic | null = null
  private financeService: FinanceCalculationService

  constructor() {
    this.financeService = new FinanceCalculationService()

    const apiKey = process.env.ANTHROPIC_API_KEY
    if (apiKey) {
      this.anthropic = new Anthropic({ apiKey })
    } else {
      logger.warn('ANTHROPIC_API_KEY not configured - Helpdesk will use fallback responses')
    }
  }

  // ============================================
  // Main Chat Method
  // ============================================

  async chat(tenantId: string, userId: string, input: HelpdeskChatInput): Promise<HelpdeskChatResponse> {
    // Get or create conversation
    let conversation
    if (input.conversationId) {
      conversation = await prisma.agentConversation.findFirst({
        where: { id: input.conversationId, tenantId, userId },
      })
    }

    if (!conversation) {
      conversation = await prisma.agentConversation.create({
        data: {
          tenantId,
          userId,
          contextType: 'helpdesk',
          contextId: null,
          messages: [],
        },
      })
    }

    // Get tenant info for context
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true },
    })

    // If no API key, return fallback
    if (!this.anthropic) {
      return this.getFallbackResponse(input.message, conversation.id)
    }

    try {
      // Build conversation history
      const allMessages = (conversation.messages as unknown as HelpdeskMessage[]) || []
      const recentMessages = allMessages.slice(-MAX_CONVERSATION_MESSAGES)

      const messages: Anthropic.MessageParam[] = recentMessages.map((msg) => {
        let content = msg.content
        if (content.length > MAX_MESSAGE_LENGTH) {
          content = content.slice(0, MAX_MESSAGE_LENGTH) + '\n[truncated]'
        }
        return { role: msg.role as 'user' | 'assistant', content }
      })

      // Add new message
      const truncatedMessage =
        input.message.length > MAX_MESSAGE_LENGTH
          ? input.message.slice(0, MAX_MESSAGE_LENGTH) + '\n[truncated]'
          : input.message
      messages.push({ role: 'user', content: truncatedMessage })

      // Build system prompt
      const systemPrompt = this.buildSystemPrompt(tenant?.name || 'our dealership')

      // Call Claude
      const toolResults: Array<{ name: string; result: unknown }> = []
      let totalInputTokens = 0
      let totalOutputTokens = 0

      let response = await this.anthropic.messages.create({
        model: HELPDESK_MODEL,
        max_tokens: 2048,
        system: systemPrompt,
        tools: HELPDESK_TOOLS,
        messages,
      })

      totalInputTokens += response.usage.input_tokens
      totalOutputTokens += response.usage.output_tokens

      // Handle tool use loop
      while (response.stop_reason === 'tool_use') {
        const toolUseBlocks = response.content.filter(
          (block): block is Anthropic.ToolUseBlock => block.type === 'tool_use'
        )

        const toolResultContents: Anthropic.ToolResultBlockParam[] = []

        for (const toolUse of toolUseBlocks) {
          const result = await this.executeTool(toolUse.name, toolUse.input as Record<string, unknown>, tenantId)
          toolResults.push({ name: toolUse.name, result })
          toolResultContents.push({
            type: 'tool_result',
            tool_use_id: toolUse.id,
            content: JSON.stringify(result),
          })
        }

        messages.push({ role: 'assistant', content: response.content })
        messages.push({ role: 'user', content: toolResultContents })

        response = await this.anthropic.messages.create({
          model: HELPDESK_MODEL,
          max_tokens: 2048,
          system: systemPrompt,
          tools: HELPDESK_TOOLS,
          messages,
        })

        totalInputTokens += response.usage.input_tokens
        totalOutputTokens += response.usage.output_tokens
      }

      // Extract text response
      const textBlocks = response.content.filter((block): block is Anthropic.TextBlock => block.type === 'text')
      const finalResponse = textBlocks.map((b) => b.text).join('\n')

      // Calculate cost
      const cost =
        (totalInputTokens * HELPDESK_INPUT_COST_PER_MILLION) / 1_000_000 +
        (totalOutputTokens * HELPDESK_OUTPUT_COST_PER_MILLION) / 1_000_000

      // Update conversation
      const updatedMessages: HelpdeskMessage[] = [
        ...allMessages,
        { role: 'user', content: input.message, timestamp: new Date() },
        {
          role: 'assistant',
          content: finalResponse,
          timestamp: new Date(),
          toolCalls:
            toolResults.length > 0
              ? toolResults.map((tr) => ({
                  name: tr.name,
                  arguments: {},
                  result: tr.result,
                }))
              : undefined,
        },
      ]

      await prisma.agentConversation.update({
        where: { id: conversation.id },
        data: {
          messages: updatedMessages as unknown as object[],
          totalTokens: { increment: totalInputTokens + totalOutputTokens },
          totalCost: { increment: cost },
        },
      })

      // Track usage
      await this.trackUsage(tenantId, cost)

      logger.info(
        { conversationId: conversation.id, toolsUsed: toolResults.length, cost },
        'Helpdesk message processed'
      )

      return {
        response: finalResponse,
        conversationId: conversation.id,
        suggestedActions: this.generateSuggestedActions(toolResults),
        toolResults: toolResults.length > 0 ? toolResults : undefined,
        cost,
      }
    } catch (error) {
      logger.error({ error }, 'Helpdesk chat error')
      return {
        response: "I'm having trouble right now. Please try again or ask a different question.",
        conversationId: conversation.id,
        suggestedActions: [{ id: 'retry', label: 'Try Again', action: 'retry' }],
      }
    }
  }

  // ============================================
  // Streaming Chat Method
  // ============================================

  async *streamChat(
    tenantId: string,
    userId: string,
    input: HelpdeskChatInput
  ): AsyncGenerator<{
    type: 'text' | 'tool_start' | 'tool_result' | 'done' | 'error'
    data: unknown
  }> {
    if (!this.anthropic) {
      yield {
        type: 'error',
        data: { message: 'AI service not configured' },
      }
      return
    }

    try {
      // Get or create conversation
      let conversation
      if (input.conversationId) {
        conversation = await prisma.agentConversation.findFirst({
          where: { id: input.conversationId, tenantId, userId },
        })
      }

      if (!conversation) {
        conversation = await prisma.agentConversation.create({
          data: {
            tenantId,
            userId,
            contextType: 'helpdesk',
            contextId: null,
            messages: [],
          },
        })
      }

      // Get tenant info
      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { name: true },
      })

      // Build messages
      const allMessages = (conversation.messages as unknown as HelpdeskMessage[]) || []
      const recentMessages = allMessages.slice(-MAX_CONVERSATION_MESSAGES)

      const messages: Anthropic.MessageParam[] = recentMessages.map((msg) => {
        let content = msg.content
        if (content.length > MAX_MESSAGE_LENGTH) {
          content = content.slice(0, MAX_MESSAGE_LENGTH) + '\n[truncated]'
        }
        return { role: msg.role as 'user' | 'assistant', content }
      })

      const truncatedMessage =
        input.message.length > MAX_MESSAGE_LENGTH
          ? input.message.slice(0, MAX_MESSAGE_LENGTH) + '\n[truncated]'
          : input.message
      messages.push({ role: 'user', content: truncatedMessage })

      const systemPrompt = this.buildSystemPrompt(tenant?.name || 'our dealership')

      const toolResults: Array<{ name: string; result: unknown }> = []
      let totalInputTokens = 0
      let totalOutputTokens = 0
      let fullResponse = ''

      // Create stream
      const stream = this.anthropic.messages.stream({
        model: HELPDESK_MODEL,
        max_tokens: 2048,
        system: systemPrompt,
        tools: HELPDESK_TOOLS,
        messages,
      })

      // Process stream
      for await (const event of stream) {
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          fullResponse += event.delta.text
          yield { type: 'text', data: { content: event.delta.text } }
        }

        if (event.type === 'message_start') {
          totalInputTokens += event.message.usage.input_tokens
        }

        if (event.type === 'message_delta' && event.usage) {
          totalOutputTokens += event.usage.output_tokens
        }
      }

      const finalMessage = await stream.finalMessage()

      // Handle tool use
      if (finalMessage.stop_reason === 'tool_use') {
        const toolUseBlocks = finalMessage.content.filter(
          (block): block is Anthropic.ToolUseBlock => block.type === 'tool_use'
        )

        for (const toolUse of toolUseBlocks) {
          yield { type: 'tool_start', data: { name: toolUse.name, id: toolUse.id } }

          const result = await this.executeTool(toolUse.name, toolUse.input as Record<string, unknown>, tenantId)

          toolResults.push({ name: toolUse.name, result })
          yield { type: 'tool_result', data: { name: toolUse.name, id: toolUse.id, result } }
        }

        // Continue with tool results
        const toolResultContents: Anthropic.ToolResultBlockParam[] = toolUseBlocks.map((toolUse) => {
          const toolResult = toolResults.find((tr) => tr.name === toolUse.name)
          return {
            type: 'tool_result',
            tool_use_id: toolUse.id,
            content: JSON.stringify(toolResult?.result || {}),
          }
        })

        messages.push({ role: 'assistant', content: finalMessage.content })
        messages.push({ role: 'user', content: toolResultContents })

        // Stream final response
        const finalStream = this.anthropic.messages.stream({
          model: HELPDESK_MODEL,
          max_tokens: 2048,
          system: systemPrompt,
          tools: HELPDESK_TOOLS,
          messages,
        })

        for await (const event of finalStream) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            fullResponse += event.delta.text
            yield { type: 'text', data: { content: event.delta.text } }
          }

          if (event.type === 'message_start') {
            totalInputTokens += event.message.usage.input_tokens
          }

          if (event.type === 'message_delta' && event.usage) {
            totalOutputTokens += event.usage.output_tokens
          }
        }
      }

      // Calculate cost
      const cost =
        (totalInputTokens * HELPDESK_INPUT_COST_PER_MILLION) / 1_000_000 +
        (totalOutputTokens * HELPDESK_OUTPUT_COST_PER_MILLION) / 1_000_000

      // Save conversation
      const updatedMessages: HelpdeskMessage[] = [
        ...allMessages,
        { role: 'user', content: input.message, timestamp: new Date() },
        {
          role: 'assistant',
          content: fullResponse,
          timestamp: new Date(),
          toolCalls:
            toolResults.length > 0
              ? toolResults.map((tr) => ({
                  name: tr.name,
                  arguments: {},
                  result: tr.result,
                }))
              : undefined,
        },
      ]

      await prisma.agentConversation.update({
        where: { id: conversation.id },
        data: {
          messages: updatedMessages as unknown as object[],
          totalTokens: { increment: totalInputTokens + totalOutputTokens },
          totalCost: { increment: cost },
        },
      })

      await this.trackUsage(tenantId, cost)

      logger.info(
        { conversationId: conversation.id, toolsUsed: toolResults.length, cost },
        'Helpdesk streaming completed'
      )

      yield {
        type: 'done',
        data: {
          conversationId: conversation.id,
          cost,
          toolResults: toolResults.length > 0 ? toolResults : undefined,
        },
      }
    } catch (error) {
      logger.error({ error }, 'Helpdesk streaming error')
      yield {
        type: 'error',
        data: { message: error instanceof Error ? error.message : 'An error occurred' },
      }
    }
  }

  // ============================================
  // Conversation Management
  // ============================================

  async getConversation(conversationId: string, tenantId: string, userId: string) {
    const conversation = await prisma.agentConversation.findFirst({
      where: { id: conversationId, tenantId, userId, contextType: 'helpdesk' },
    })

    if (!conversation) return null

    return {
      id: conversation.id,
      messages: conversation.messages as unknown as HelpdeskMessage[],
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
      totalCost: Number(conversation.totalCost),
    }
  }

  async listConversations(tenantId: string, userId: string, options: { limit?: number; offset?: number } = {}) {
    const { limit = 20, offset = 0 } = options

    const [conversations, total] = await Promise.all([
      prisma.agentConversation.findMany({
        where: { tenantId, userId, contextType: 'helpdesk' },
        select: {
          id: true,
          messages: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.agentConversation.count({
        where: { tenantId, userId, contextType: 'helpdesk' },
      }),
    ])

    return {
      conversations: conversations.map((c) => ({
        id: c.id,
        messageCount: Array.isArray(c.messages) ? c.messages.length : 0,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      })),
      total,
    }
  }

  async deleteConversation(conversationId: string, tenantId: string, userId: string) {
    await prisma.agentConversation.deleteMany({
      where: { id: conversationId, tenantId, userId, contextType: 'helpdesk' },
    })
  }

  // ============================================
  // Tool Execution
  // ============================================

  private async executeTool(toolName: string, input: Record<string, unknown>, tenantId: string): Promise<unknown> {
    logger.info({ toolName, input }, 'Executing helpdesk tool')

    switch (toolName) {
      case 'search_inventory':
        return this.toolSearchInventory(tenantId, input)
      case 'get_vehicle_details':
        return this.toolGetVehicleDetails(tenantId, input)
      case 'calculate_finance':
        return this.toolCalculateFinance(input)
      case 'get_contact_info':
        return this.toolGetContactInfo(tenantId, input)
      case 'get_inventory_stats':
        return this.toolGetInventoryStats(tenantId)
      case 'get_branch_info':
        return this.toolGetBranchInfo(tenantId, input)
      default:
        return { error: `Unknown tool: ${toolName}` }
    }
  }

  private async toolSearchInventory(tenantId: string, input: Record<string, unknown>): Promise<unknown> {
    const where: Record<string, unknown> = {
      tenantId,
      status: 'IN_STOCK',
      deletedAt: null,
    }

    if (input.make) {
      where.make = { contains: input.make as string, mode: 'insensitive' }
    }
    if (input.model) {
      where.model = { contains: input.model as string, mode: 'insensitive' }
    }
    if (input.minPrice || input.maxPrice) {
      where.listPrice = {}
      if (input.minPrice) (where.listPrice as Record<string, unknown>).gte = input.minPrice
      if (input.maxPrice) (where.listPrice as Record<string, unknown>).lte = input.maxPrice
    }
    if (input.minYear || input.maxYear) {
      where.year = {}
      if (input.minYear) (where.year as Record<string, unknown>).gte = input.minYear
      if (input.maxYear) (where.year as Record<string, unknown>).lte = input.maxYear
    }
    if (input.maxMileage) {
      where.mileage = { lte: input.maxMileage }
    }
    if (input.bodyType) {
      where.bodyType = { equals: input.bodyType as string, mode: 'insensitive' }
    }
    if (input.fuelType) {
      where.fuelType = { equals: input.fuelType as string, mode: 'insensitive' }
    }
    if (input.transmission) {
      where.transmission = { equals: input.transmission as string, mode: 'insensitive' }
    }

    const vehicles = await prisma.vehicle.findMany({
      where,
      take: Math.min((input.limit as number) || 5, 10),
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
        branch: { select: { name: true } },
      },
    })

    if (vehicles.length === 0) {
      return {
        message: 'No vehicles found matching those criteria',
        count: 0,
        vehicles: [],
      }
    }

    return {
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
        branch: v.branch?.name,
      })),
    }
  }

  private async toolGetVehicleDetails(tenantId: string, input: Record<string, unknown>): Promise<unknown> {
    const where: Record<string, unknown> = { tenantId, deletedAt: null }

    if (input.stockNumber) {
      where.stockNumber = { contains: input.stockNumber as string, mode: 'insensitive' }
    } else if (input.vehicleId) {
      where.id = input.vehicleId
    } else {
      return { error: 'Provide stockNumber or vehicleId' }
    }

    const vehicle = await prisma.vehicle.findFirst({
      where,
      include: {
        branch: { select: { name: true, address: true, phone: true } },
      },
    })

    if (!vehicle) {
      return { error: 'Vehicle not found' }
    }

    return {
      id: vehicle.id,
      stockNumber: vehicle.stockNumber,
      make: vehicle.make,
      model: vehicle.model,
      variant: vehicle.variant,
      year: vehicle.year,
      price: vehicle.listPrice ? Number(vehicle.listPrice) : null,
      mileage: vehicle.mileage,
      color: vehicle.exteriorColor,
      interiorColor: vehicle.interiorColor,
      fuelType: vehicle.fuelType,
      transmission: vehicle.transmission,
      engineSize: vehicle.engineSize,
      status: vehicle.status,
      condition: vehicle.condition,
      description: vehicle.description,
      vin: vehicle.vin,
      registrationNo: vehicle.registrationNo,
      branch: vehicle.branch,
    }
  }

  private toolCalculateFinance(input: Record<string, unknown>): unknown {
    try {
      const vehiclePrice = input.vehiclePrice as number
      const deposit = (input.deposit as number) || 0
      const term = (input.term as number) || 60
      const balloon = (input.balloon as number) || 0
      const interestRate = (input.interestRate as number) || 11.75

      const result = this.financeService.calculatePayment({
        principal: vehiclePrice,
        interestRate,
        termMonths: term,
        balloon,
        deposit,
      })

      // Generate multiple scenarios
      const scenarios = this.financeService.generateFinanceOptions(vehiclePrice, deposit, interestRate).slice(0, 6)

      return {
        requestedOption: {
          vehiclePrice,
          deposit,
          financeAmount: vehiclePrice - deposit,
          term,
          interestRate,
          balloon,
          monthlyPayment: result.monthlyPayment,
          totalRepayment: result.totalRepayment,
          interestTotal: result.totalInterest,
          balloonAmount: result.balloonAmount,
        },
        scenarios: scenarios.map((s) => ({
          term: s.term,
          deposit: s.deposit,
          depositPercent: s.depositPercent,
          balloon: s.balloonPercent,
          monthlyPayment: s.monthlyPayment,
          totalRepayment: s.totalRepayment,
        })),
      }
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'Calculation error' }
    }
  }

  private async toolGetContactInfo(tenantId: string, input: Record<string, unknown>): Promise<unknown> {
    const searchTerm = input.searchTerm as string

    const contacts = await prisma.contact.findMany({
      where: {
        tenantId,
        deletedAt: null,
        OR: [
          { firstName: { contains: searchTerm, mode: 'insensitive' } },
          { lastName: { contains: searchTerm, mode: 'insensitive' } },
          { email: { contains: searchTerm, mode: 'insensitive' } },
          { phone: { contains: searchTerm, mode: 'insensitive' } },
        ],
      },
      take: 5,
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
            quotes: true,
          },
        },
      },
    })

    if (contacts.length === 0) {
      return { message: 'No contacts found matching that search', contacts: [] }
    }

    return {
      count: contacts.length,
      contacts: contacts.map((c) => ({
        id: c.id,
        name: `${c.firstName} ${c.lastName}`.trim(),
        email: c.email,
        phone: c.phone,
        dealsCount: c._count.deals,
        testDrivesCount: c._count.testDrives,
        quotesCount: c._count.quotes,
      })),
    }
  }

  private async toolGetInventoryStats(tenantId: string): Promise<unknown> {
    const [totalCount, byMake, priceStats] = await Promise.all([
      prisma.vehicle.count({
        where: { tenantId, status: 'IN_STOCK', deletedAt: null },
      }),
      prisma.vehicle.groupBy({
        by: ['make'],
        where: { tenantId, status: 'IN_STOCK', deletedAt: null },
        _count: true,
        orderBy: { _count: { make: 'desc' } },
        take: 10,
      }),
      prisma.vehicle.aggregate({
        where: { tenantId, status: 'IN_STOCK', deletedAt: null },
        _min: { listPrice: true },
        _max: { listPrice: true },
        _avg: { listPrice: true },
      }),
    ])

    return {
      totalVehicles: totalCount,
      byMake: byMake.map((m) => ({ make: m.make, count: m._count })),
      priceRange: {
        min: priceStats._min.listPrice ? Number(priceStats._min.listPrice) : null,
        max: priceStats._max.listPrice ? Number(priceStats._max.listPrice) : null,
        average: priceStats._avg.listPrice ? Number(priceStats._avg.listPrice) : null,
      },
    }
  }

  private async toolGetBranchInfo(tenantId: string, input: Record<string, unknown>): Promise<unknown> {
    const where: Record<string, unknown> = { tenantId, deletedAt: null }
    if (input.branchId) {
      where.id = input.branchId
    }

    const branches = await prisma.branch.findMany({
      where,
      select: {
        id: true,
        name: true,
        code: true,
        address: true,
        city: true,
        province: true,
        phone: true,
        email: true,
        _count: {
          select: { vehicles: { where: { status: 'IN_STOCK', deletedAt: null } } },
        },
      },
    })

    return {
      count: branches.length,
      branches: branches.map((b) => ({
        id: b.id,
        name: b.name,
        code: b.code,
        address: b.address,
        city: b.city,
        province: b.province,
        phone: b.phone,
        email: b.email,
        vehicleCount: b._count.vehicles,
      })),
    }
  }

  // ============================================
  // Helper Methods
  // ============================================

  private buildSystemPrompt(dealershipName: string): string {
    return `You are a helpful AI assistant for ${dealershipName}, an automotive dealership. You help staff with:

- Finding vehicles in inventory (search by make, model, price, etc.)
- Calculating finance options and monthly payments
- Looking up customer information
- Answering questions about inventory and dealership operations

You have access to tools that let you search the database in real-time. Use them when helpful.

Guidelines:
- Be helpful, professional, and concise
- Format prices as Rands (R) with thousands separators
- Include stock numbers when mentioning specific vehicles
- When showing finance options, highlight monthly payments clearly
- Suggest relevant follow-up actions when appropriate

If you don't have enough information to use a tool effectively, ask clarifying questions first.`
  }

  private generateSuggestedActions(toolResults: Array<{ name: string; result: unknown }>): SuggestedAction[] {
    const actions: SuggestedAction[] = []

    // Based on tool results, suggest relevant follow-ups
    const usedTools = toolResults.map((t) => t.name)

    if (usedTools.includes('search_inventory')) {
      actions.push({
        id: 'refine_search',
        label: 'Refine Search',
        description: 'Narrow down results',
        action: 'refine_search',
      })
      actions.push({
        id: 'calculate_finance',
        label: 'Calculate Finance',
        description: 'Get payment options',
        action: 'calculate_finance',
      })
    }

    if (usedTools.includes('get_vehicle_details')) {
      actions.push({
        id: 'calculate_finance',
        label: 'Calculate Finance',
        description: 'Get payment options for this vehicle',
        action: 'calculate_finance',
      })
    }

    // Always offer these
    if (!usedTools.includes('search_inventory')) {
      actions.push({
        id: 'search_inventory',
        label: 'Search Inventory',
        description: 'Find vehicles',
        action: 'search_inventory',
      })
    }

    return actions.slice(0, 4)
  }

  private getFallbackResponse(message: string, conversationId: string): HelpdeskChatResponse {
    return {
      response: "I'm currently operating in limited mode. Please try again later or contact support.",
      conversationId,
      suggestedActions: [
        { id: 'search', label: 'Search Inventory', action: 'search_inventory' },
        { id: 'finance', label: 'Calculate Finance', action: 'calculate_finance' },
      ],
    }
  }

  private async trackUsage(tenantId: string, cost: number): Promise<void> {
    const now = new Date()
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1)
    const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0)

    let usage = await prisma.aIUsage.findFirst({
      where: {
        tenantId,
        periodStart: { gte: periodStart, lt: periodEnd },
      },
    })

    if (!usage) {
      usage = await prisma.aIUsage.create({
        data: { tenantId, periodStart, periodEnd },
      })
    }

    await prisma.aIUsage.update({
      where: { id: usage.id },
      data: {
        agentMessages: { increment: 1 },
        agentCost: { increment: cost },
        totalCost: { increment: cost },
      },
    })
  }
}

// Export singleton instance
export const helpdeskService = new HelpdeskService()
