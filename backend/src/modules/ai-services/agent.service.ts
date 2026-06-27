/**
 * AI Brand Agent Service
 * Conversational AI assistant with tool use for marketing tasks
 */

import Anthropic from '@anthropic-ai/sdk'
import { prisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'
import { getBrandContext, generateBrandedImages, generateBrandedCopy } from './ai.service.js'
import { generateSubjectLines, generateVehicleDescription, checkBrandCompliance } from './claude.service.js'
import type { BrandContext, AgentMessage, LogoPlacement } from './ai.types.js'

// Agent model configuration
const AGENT_MODEL = 'claude-sonnet-4-20250514'

// Cost tracking
const AGENT_INPUT_COST_PER_MILLION = 3.0
const AGENT_OUTPUT_COST_PER_MILLION = 15.0

// Conversation limits to prevent token overflow
const MAX_CONVERSATION_MESSAGES = 20 // Keep last 20 messages (10 exchanges)
const MAX_MESSAGE_LENGTH = 10000 // Truncate individual messages if too long
const MAX_ESTIMATED_TOKENS = 150000 // Safety limit before sending to Claude

/**
 * Rough token estimation (1 token ≈ 4 chars for English text)
 */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4)
}

/**
 * Estimate total tokens for messages array
 */
function estimateMessagesTokens(messages: Anthropic.MessageParam[]): number {
  let total = 0
  for (const msg of messages) {
    if (typeof msg.content === 'string') {
      total += estimateTokens(msg.content)
    } else if (Array.isArray(msg.content)) {
      for (const block of msg.content) {
        if ('text' in block && typeof block.text === 'string') {
          total += estimateTokens(block.text)
        } else if ('content' in block && typeof block.content === 'string') {
          total += estimateTokens(block.content)
        }
      }
    }
  }
  return total
}

let anthropicClient: Anthropic | null = null

function getClient(): Anthropic {
  if (!anthropicClient) {
    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY environment variable is not set')
    }
    anthropicClient = new Anthropic({ apiKey })
  }
  return anthropicClient
}

// =====================================================
// TOOL DEFINITIONS
// =====================================================

const AGENT_TOOLS: Anthropic.Tool[] = [
  {
    name: 'generate_images',
    description:
      'Generate marketing images using AI. IMPORTANT: The prompt field should describe ONLY the image content (scene, subject, colors, style). Logo placement is handled separately via the logoPlacement parameter - NEVER include logo instructions in the prompt. When a brand is selected and has a logo, use logoPlacement to position it.',
    input_schema: {
      type: 'object' as const,
      properties: {
        prompt: {
          type: 'string',
          description:
            'Description of the image content ONLY. Describe the scene, subject, colors, mood, composition. Do NOT mention logos, branding, or watermarks here - those are handled by logoPlacement parameter.',
        },
        aspectRatio: {
          type: 'string',
          enum: ['1:1', '16:9', '9:16', '4:3', '3:4'],
          description: 'Aspect ratio for the image',
        },
        style: {
          type: 'string',
          description: 'Visual style (e.g., photorealistic, illustration, minimalist)',
        },
        numberOfImages: {
          type: 'number',
          description: 'Number of images to generate (1-4)',
        },
        logoPlacement: {
          type: 'string',
          enum: ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'center', 'none'],
          description:
            'Where to place the brand logo on the generated image. The actual logo file is composited onto the image after generation. Only works when a brand with a logo is selected. Use "none" to explicitly skip logo placement. If user asks for logo in the image, use this parameter instead of mentioning logo in the prompt.',
        },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'generate_copy',
    description:
      'Generate marketing copy, descriptions, or text content. Use this for email content, product descriptions, ad copy, etc.',
    input_schema: {
      type: 'object' as const,
      properties: {
        prompt: {
          type: 'string',
          description: 'Description of the copy to generate',
        },
        length: {
          type: 'string',
          enum: ['short', 'medium', 'long'],
          description: 'Length of the copy',
        },
        format: {
          type: 'string',
          enum: ['plain', 'html', 'markdown'],
          description: 'Output format',
        },
        variations: {
          type: 'number',
          description: 'Number of variations to generate (1-5)',
        },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'generate_subject_lines',
    description: 'Generate email subject lines for campaigns',
    input_schema: {
      type: 'object' as const,
      properties: {
        context: {
          type: 'string',
          description: 'Description of the email content or campaign',
        },
        count: {
          type: 'number',
          description: 'Number of subject lines to generate',
        },
      },
      required: ['context'],
    },
  },
  {
    name: 'generate_vehicle_description',
    description: 'Generate a marketing description for a vehicle listing',
    input_schema: {
      type: 'object' as const,
      properties: {
        make: { type: 'string', description: 'Vehicle make (e.g., Toyota)' },
        model: { type: 'string', description: 'Vehicle model (e.g., Camry)' },
        year: { type: 'number', description: 'Vehicle year' },
        trim: { type: 'string', description: 'Vehicle trim level' },
        color: { type: 'string', description: 'Vehicle color' },
        price: { type: 'number', description: 'Vehicle price' },
        mileage: { type: 'number', description: 'Vehicle mileage' },
        features: {
          type: 'array',
          items: { type: 'string' },
          description: 'List of vehicle features',
        },
        length: {
          type: 'string',
          enum: ['short', 'medium', 'long'],
          description: 'Description length',
        },
      },
      required: ['make', 'model', 'year'],
    },
  },
  {
    name: 'check_brand_compliance',
    description: 'Check if content follows brand guidelines',
    input_schema: {
      type: 'object' as const,
      properties: {
        content: {
          type: 'string',
          description: 'The content to check for brand compliance',
        },
      },
      required: ['content'],
    },
  },
  {
    name: 'get_brand_info',
    description: 'Get information about the current brand guidelines including colors, voice, and tone',
    input_schema: {
      type: 'object' as const,
      properties: {},
      required: [],
    },
  },
  {
    name: 'analyze_ab_test',
    description:
      'Analyze A/B test results and provide data-driven recommendations for improving email campaign performance',
    input_schema: {
      type: 'object' as const,
      properties: {
        testId: {
          type: 'string',
          description: 'The A/B test ID to analyze',
        },
      },
      required: ['testId'],
    },
  },
]

// =====================================================
// TOOL EXECUTION
// =====================================================

interface ToolContext {
  tenantId: string
  userId: string
  brandId?: string
  brandContext?: BrandContext
}

async function executeTool(
  toolName: string,
  toolInput: Record<string, unknown>,
  context: ToolContext
): Promise<unknown> {
  logger.info({ toolName, toolInput }, 'Executing agent tool')

  switch (toolName) {
    case 'generate_images': {
      // Determine logo placement: use tool input if provided, otherwise default to 'bottom-right' when brand has logo
      const requestedLogoPlacement = toolInput.logoPlacement as LogoPlacement | undefined
      // Only apply logo if brand is selected and has a logo - let generateBrandedImages handle the logic
      const logoPlacement =
        context.brandId && context.brandContext?.primaryLogo
          ? requestedLogoPlacement || 'bottom-right' // Default to bottom-right when brand has logo
          : undefined

      const result = await generateBrandedImages({
        tenantId: context.tenantId,
        userId: context.userId,
        request: {
          prompt: toolInput.prompt as string,
          aspectRatio: toolInput.aspectRatio as '1:1' | '16:9' | '9:16' | '4:3' | '3:4',
          style: toolInput.style as string,
          numberOfImages: toolInput.numberOfImages as number,
          brandId: context.brandId,
        },
        logoPlacement,
      })

      // Build response message based on whether logo was applied
      const logoApplied = logoPlacement && logoPlacement !== 'none' && context.brandContext?.primaryLogo
      const successMessage = logoApplied
        ? `Successfully generated ${result.images.length} image(s) with brand logo placed at ${logoPlacement}. The images are ready for the user to view.`
        : `Successfully generated ${result.images.length} image(s). The images are ready for the user to view.`

      // Return full result for frontend display
      // Note: The claudeSummary field is used when sending to Claude to avoid
      // including massive base64 URLs in the tool_result (which would be ~200K tokens)
      return {
        success: true,
        imageCount: result.images.length,
        generationId: result.generationId,
        images: result.images.map((img) => ({
          url: img.url,
          width: img.width,
          height: img.height,
        })),
        cost: result.cost,
        brandScore: result.brandScore,
        logoApplied: !!logoApplied,
        logoPlacement: logoApplied ? logoPlacement : undefined,
        // This summary is sent to Claude instead of the full result
        _claudeSummary: {
          success: true,
          imageCount: result.images.length,
          generationId: result.generationId,
          dimensions: result.images.map((img) => `${img.width}x${img.height}`),
          logoApplied: !!logoApplied,
          logoPlacement: logoApplied ? logoPlacement : undefined,
          message: successMessage,
        },
      }
    }

    case 'generate_copy': {
      const result = await generateBrandedCopy({
        tenantId: context.tenantId,
        userId: context.userId,
        request: {
          prompt: toolInput.prompt as string,
          length: toolInput.length as 'short' | 'medium' | 'long',
          format: toolInput.format as 'plain' | 'html' | 'markdown',
          variations: toolInput.variations as number,
          brandId: context.brandId,
        },
      })
      return {
        success: true,
        variationCount: result.variations.length,
        variations: result.variations,
        cost: result.cost,
        brandScore: result.brandScore,
      }
    }

    case 'generate_subject_lines': {
      const subjectLines = await generateSubjectLines(
        toolInput.context as string,
        context.brandContext,
        toolInput.count as number
      )
      return {
        success: true,
        subjectLines,
      }
    }

    case 'generate_vehicle_description': {
      const description = await generateVehicleDescription(
        {
          make: toolInput.make as string,
          model: toolInput.model as string,
          year: toolInput.year as number,
          trim: toolInput.trim as string,
          color: toolInput.color as string,
          price: toolInput.price as number,
          mileage: toolInput.mileage as number,
          features: toolInput.features as string[],
        },
        context.brandContext,
        toolInput.length as 'short' | 'medium' | 'long'
      )
      return {
        success: true,
        description,
      }
    }

    case 'check_brand_compliance': {
      if (!context.brandContext) {
        return {
          success: false,
          error: 'No brand context available. Please select a brand first.',
        }
      }
      const result = await checkBrandCompliance(toolInput.content as string, context.brandContext)
      return {
        success: true,
        ...result,
      }
    }

    case 'get_brand_info': {
      if (!context.brandContext) {
        return {
          success: false,
          error: 'No brand context available. Please select a brand first.',
        }
      }
      return {
        success: true,
        brand: {
          name: context.brandContext.name,
          colors: context.brandContext.colors,
          voice: context.brandContext.voice,
          taglines: context.brandContext.taglines,
        },
      }
    }

    case 'analyze_ab_test': {
      const testId = toolInput.testId as string

      // Fetch the A/B test with variants
      const test = await prisma.aBTest.findFirst({
        where: { id: testId, tenantId: context.tenantId },
        include: {
          variants: {
            orderBy: { createdAt: 'asc' },
          },
          campaign: {
            select: { name: true, totalRecipients: true },
          },
        },
      })

      if (!test) {
        return {
          success: false,
          error: 'A/B test not found',
        }
      }

      // Calculate rates for each variant
      const variantsWithRates = test.variants.map((v) => ({
        name: v.name,
        isControl: v.isControl,
        sent: v.sent,
        delivered: v.delivered,
        opened: v.opened,
        clicked: v.clicked,
        converted: v.converted,
        bounced: v.bounced,
        openRate: v.delivered > 0 ? (v.opened / v.delivered) * 100 : 0,
        clickRate: v.delivered > 0 ? (v.clicked / v.delivered) * 100 : 0,
        conversionRate: v.delivered > 0 ? (v.converted / v.delivered) * 100 : 0,
        bounceRate: v.sent > 0 ? (v.bounced / v.sent) * 100 : 0,
        subject: v.subject,
      }))

      // Find control and best performer
      const control = variantsWithRates.find((v) => v.isControl)
      const bestByOpenRate = [...variantsWithRates].sort((a, b) => b.openRate - a.openRate)[0]
      const bestByClickRate = [...variantsWithRates].sort((a, b) => b.clickRate - a.clickRate)[0]

      // Calculate improvements over control
      const improvements = control
        ? variantsWithRates
            .filter((v) => !v.isControl)
            .map((v) => ({
              name: v.name,
              openRateImprovement:
                control.openRate > 0 ? ((v.openRate - control.openRate) / control.openRate) * 100 : 0,
              clickRateImprovement:
                control.clickRate > 0 ? ((v.clickRate - control.clickRate) / control.clickRate) * 100 : 0,
            }))
        : []

      // Total stats
      const totalSent = variantsWithRates.reduce((sum, v) => sum + v.sent, 0)
      const totalDelivered = variantsWithRates.reduce((sum, v) => sum + v.delivered, 0)

      return {
        success: true,
        test: {
          id: test.id,
          name: test.name,
          hypothesis: test.hypothesis,
          status: test.status,
          primaryMetric: test.primaryMetric,
          campaignName: test.campaign.name,
          totalRecipients: test.campaign.totalRecipients,
          winnerId: test.winnerId,
        },
        variants: variantsWithRates,
        summary: {
          totalSent,
          totalDelivered,
          bestByOpenRate: bestByOpenRate?.name,
          bestByClickRate: bestByClickRate?.name,
          improvements,
          hasWinner: !!test.winnerId,
        },
        // Ask Claude to provide analysis based on this data
        _analysisPrompt: `Based on the A/B test data above:
1. Analyze which variant is performing better and why
2. Assess if there's statistical significance (consider sample sizes)
3. Provide specific recommendations for:
   - Subject line improvements
   - Content optimization
   - Timing considerations
4. Suggest what to test next`,
      }
    }

    default:
      return {
        success: false,
        error: `Unknown tool: ${toolName}`,
      }
  }
}

// =====================================================
// CONVERSATION MANAGEMENT
// =====================================================

interface ConversationContext {
  tenantId: string
  userId: string
  brandId?: string
  conversationId?: string
}

/**
 * Create or continue a conversation with the AI agent
 */
export async function sendAgentMessage(
  message: string,
  context: ConversationContext
): Promise<{
  response: string
  conversationId: string
  toolResults?: Array<{ name: string; result: unknown }>
  cost: number
}> {
  const client = getClient()

  // Get or create conversation
  let conversation
  if (context.conversationId) {
    conversation = await prisma.agentConversation.findUnique({
      where: { id: context.conversationId },
    })
  }

  if (!conversation) {
    conversation = await prisma.agentConversation.create({
      data: {
        tenantId: context.tenantId,
        userId: context.userId,
        contextType: context.brandId ? 'brand' : 'general',
        contextId: context.brandId || null,
        messages: [],
      },
    })
  }

  // Get brand context if available
  let brandContext: BrandContext | undefined
  if (context.brandId) {
    brandContext = (await getBrandContext(context.brandId)) || undefined
  }

  // Build messages from conversation history with limits to prevent token overflow
  const allMessages = (conversation.messages as unknown as AgentMessage[]) || []

  // Take only the most recent messages to stay within token limits
  const recentMessages = allMessages.slice(-MAX_CONVERSATION_MESSAGES)

  // Convert to API format, truncating very long messages
  const messages: Anthropic.MessageParam[] = recentMessages.map((msg) => {
    let content = msg.content
    if (typeof content === 'string' && content.length > MAX_MESSAGE_LENGTH) {
      content = content.slice(0, MAX_MESSAGE_LENGTH) + '\n\n[Message truncated due to length...]'
    }
    return {
      role: msg.role as 'user' | 'assistant',
      content,
    }
  })

  // Add new user message (also truncate if needed)
  const truncatedMessage =
    message.length > MAX_MESSAGE_LENGTH
      ? message.slice(0, MAX_MESSAGE_LENGTH) + '\n\n[Message truncated due to length...]'
      : message
  messages.push({ role: 'user', content: truncatedMessage })

  // Build system prompt
  let systemPrompt = `You are a helpful AI marketing assistant for a CRM platform. You help users create marketing content, manage brand assets, and run campaigns.

You have access to tools that can:
- Generate images for marketing materials
- Write marketing copy and descriptions
- Create email subject lines
- Generate vehicle listing descriptions (for automotive clients)
- Check content for brand compliance
- Analyze A/B test results and provide data-driven optimization recommendations

IMPORTANT - Image generation with logos:
When generating images, the prompt field should describe ONLY the image content (scene, subject, style, colors).
If the user wants a logo on the image, use the logoPlacement parameter - do NOT mention logos, branding, or watermarks in the prompt.
The brand's actual logo file will be composited onto the generated image automatically based on logoPlacement.
Example: User says "create a banner with logo in the corner" → prompt: "promotional banner with vibrant colors", logoPlacement: "bottom-right"`

  if (brandContext) {
    systemPrompt += `

You are currently working with the brand "${brandContext.name}".
Brand colors: Primary: ${brandContext.colors.primary}${brandContext.colors.secondary ? `, Secondary: ${brandContext.colors.secondary}` : ''}${brandContext.colors.accent ? `, Accent: ${brandContext.colors.accent}` : ''}
${brandContext.voice.tone?.length ? `Brand tone: ${brandContext.voice.tone.join(', ')}` : ''}
${brandContext.voice.personality?.length ? `Brand personality: ${brandContext.voice.personality.join(', ')}` : ''}
${brandContext.taglines?.length ? `Brand taglines: ${brandContext.taglines.join(' | ')}` : ''}
${brandContext.primaryLogo ? `Brand has a logo configured - use logoPlacement parameter when user wants logo on generated images.` : ''}

Always consider these brand guidelines when generating content.`
  }

  systemPrompt += `

Be helpful, concise, and professional. When using tools, explain what you're doing and present the results clearly.`

  const toolResults: Array<{ name: string; result: unknown }> = []
  let totalInputTokens = 0
  let totalOutputTokens = 0

  // Initial API call
  let response = await client.messages.create({
    model: AGENT_MODEL,
    max_tokens: 4096,
    system: systemPrompt,
    tools: AGENT_TOOLS,
    messages,
  })

  totalInputTokens += response.usage.input_tokens
  totalOutputTokens += response.usage.output_tokens

  // Handle tool use in a loop
  while (response.stop_reason === 'tool_use') {
    const toolUseBlocks = response.content.filter((block): block is Anthropic.ToolUseBlock => block.type === 'tool_use')

    const toolResultContents: Anthropic.ToolResultBlockParam[] = []

    for (const toolUse of toolUseBlocks) {
      const result = await executeTool(toolUse.name, toolUse.input as Record<string, unknown>, {
        tenantId: context.tenantId,
        userId: context.userId,
        brandId: context.brandId,
        brandContext,
      })

      toolResults.push({ name: toolUse.name, result })
      toolResultContents.push({
        type: 'tool_result',
        tool_use_id: toolUse.id,
        content: JSON.stringify(result),
      })
    }

    // Continue conversation with tool results
    messages.push({ role: 'assistant', content: response.content })
    messages.push({ role: 'user', content: toolResultContents })

    response = await client.messages.create({
      model: AGENT_MODEL,
      max_tokens: 4096,
      system: systemPrompt,
      tools: AGENT_TOOLS,
      messages,
    })

    totalInputTokens += response.usage.input_tokens
    totalOutputTokens += response.usage.output_tokens
  }

  // Extract final text response
  const textBlocks = response.content.filter((block): block is Anthropic.TextBlock => block.type === 'text')
  const finalResponse = textBlocks.map((block) => block.text).join('\n')

  // Calculate cost
  const cost =
    (totalInputTokens * AGENT_INPUT_COST_PER_MILLION) / 1_000_000 +
    (totalOutputTokens * AGENT_OUTPUT_COST_PER_MILLION) / 1_000_000

  // Update conversation with new messages
  const updatedMessages: AgentMessage[] = [
    ...allMessages,
    { role: 'user', content: message, timestamp: new Date() },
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
  await trackAgentUsage(context.tenantId, cost)

  logger.info({ conversationId: conversation.id, toolsUsed: toolResults.length, cost }, 'Agent message processed')

  return {
    response: finalResponse,
    conversationId: conversation.id,
    toolResults: toolResults.length > 0 ? toolResults : undefined,
    cost,
  }
}

/**
 * Get conversation history
 */
export async function getConversation(conversationId: string): Promise<{
  id: string
  messages: AgentMessage[]
  brandId: string | null
  createdAt: Date
  totalCost: number
} | null> {
  const conversation = await prisma.agentConversation.findUnique({
    where: { id: conversationId },
  })

  if (!conversation) {
    return null
  }

  return {
    id: conversation.id,
    messages: conversation.messages as unknown as AgentMessage[],
    brandId: conversation.contextType === 'brand' ? conversation.contextId : null,
    createdAt: conversation.createdAt,
    totalCost: Number(conversation.totalCost),
  }
}

/**
 * List conversations for a user
 */
export async function listConversations(
  tenantId: string,
  userId: string,
  options: { limit?: number; offset?: number } = {}
): Promise<{
  conversations: Array<{
    id: string
    brandId: string | null
    contextType: string
    messageCount: number
    createdAt: Date
    updatedAt: Date
  }>
  total: number
}> {
  const { limit = 20, offset = 0 } = options

  const [rawConversations, total] = await Promise.all([
    prisma.agentConversation.findMany({
      where: { tenantId, userId },
      select: {
        id: true,
        contextType: true,
        contextId: true,
        messages: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: 'desc' },
      take: limit,
      skip: offset,
    }),
    prisma.agentConversation.count({
      where: { tenantId, userId },
    }),
  ])

  // Transform to expected format
  const conversations = rawConversations.map((conv) => ({
    id: conv.id,
    brandId: conv.contextType === 'brand' ? conv.contextId : null,
    contextType: conv.contextType,
    messageCount: Array.isArray(conv.messages) ? conv.messages.length : 0,
    createdAt: conv.createdAt,
    updatedAt: conv.updatedAt,
  }))

  return { conversations, total }
}

/**
 * Archive (delete) a conversation
 */
export async function archiveConversation(conversationId: string): Promise<void> {
  await prisma.agentConversation.delete({
    where: { id: conversationId },
  })
}

/**
 * Stream agent messages in real-time using SSE
 */
export async function* streamAgentMessage(
  message: string,
  context: ConversationContext
): AsyncGenerator<{
  type: 'text' | 'tool_start' | 'tool_result' | 'done' | 'error'
  data: unknown
}> {
  const client = getClient()

  try {
    // Get or create conversation
    let conversation
    if (context.conversationId) {
      conversation = await prisma.agentConversation.findUnique({
        where: { id: context.conversationId },
      })
    }

    if (!conversation) {
      conversation = await prisma.agentConversation.create({
        data: {
          tenantId: context.tenantId,
          userId: context.userId,
          contextType: context.brandId ? 'brand' : 'general',
          contextId: context.brandId || null,
          messages: [],
        },
      })
    }

    // Get brand context if available
    let brandContext: BrandContext | undefined
    if (context.brandId) {
      brandContext = (await getBrandContext(context.brandId)) || undefined
    }

    // Build messages from conversation history with limits to prevent token overflow
    const allMessages = (conversation.messages as unknown as AgentMessage[]) || []

    // Debug: Log the raw messages size from database
    const rawMessagesJson = JSON.stringify(conversation.messages)
    const rawChars = rawMessagesJson.length
    logger.info(
      {
        conversationId: conversation.id,
        rawMessagesChars: rawChars,
        messageCount: allMessages.length,
        isProvidedConversationId: !!context.conversationId,
      },
      'Agent stream: loaded conversation from database'
    )

    // Take only the most recent messages to stay within token limits
    const recentMessages = allMessages.slice(-MAX_CONVERSATION_MESSAGES)

    // Convert to API format, truncating very long messages
    const messages: Anthropic.MessageParam[] = recentMessages.map((msg) => {
      let content = msg.content
      if (typeof content === 'string' && content.length > MAX_MESSAGE_LENGTH) {
        content = content.slice(0, MAX_MESSAGE_LENGTH) + '\n\n[Message truncated due to length...]'
      }
      return {
        role: msg.role as 'user' | 'assistant',
        content,
      }
    })

    // Add new user message (also truncate if needed)
    const truncatedMessage =
      message.length > MAX_MESSAGE_LENGTH
        ? message.slice(0, MAX_MESSAGE_LENGTH) + '\n\n[Message truncated due to length...]'
        : message
    messages.push({ role: 'user', content: truncatedMessage })

    // Build system prompt
    let systemPrompt = `You are a helpful AI marketing assistant for a CRM platform. You help users create marketing content, manage brand assets, and run campaigns.

You have access to tools that can:
- Generate images for marketing materials
- Write marketing copy and descriptions
- Create email subject lines
- Generate vehicle listing descriptions (for automotive clients)
- Check content for brand compliance

IMPORTANT - Image generation with logos:
When generating images, the prompt field should describe ONLY the image content (scene, subject, style, colors).
If the user wants a logo on the image, use the logoPlacement parameter - do NOT mention logos, branding, or watermarks in the prompt.
The brand's actual logo file will be composited onto the generated image automatically based on logoPlacement.
Example: User says "create a banner with logo in the corner" → prompt: "promotional banner with vibrant colors", logoPlacement: "bottom-right"`

    if (brandContext) {
      systemPrompt += `

You are currently working with the brand "${brandContext.name}".
Brand colors: Primary: ${brandContext.colors.primary}${brandContext.colors.secondary ? `, Secondary: ${brandContext.colors.secondary}` : ''}${brandContext.colors.accent ? `, Accent: ${brandContext.colors.accent}` : ''}
${brandContext.voice.tone?.length ? `Brand tone: ${brandContext.voice.tone.join(', ')}` : ''}
${brandContext.voice.personality?.length ? `Brand personality: ${brandContext.voice.personality.join(', ')}` : ''}
${brandContext.taglines?.length ? `Brand taglines: ${brandContext.taglines.join(' | ')}` : ''}
${brandContext.primaryLogo ? `Brand has a logo configured - use logoPlacement parameter when user wants logo on generated images.` : ''}

Always consider these brand guidelines when generating content.`
    }

    systemPrompt += `

Be helpful, concise, and professional. When using tools, explain what you're doing and present the results clearly.`

    const toolResults: Array<{ name: string; result: unknown }> = []
    let totalInputTokens = 0
    let totalOutputTokens = 0
    let fullResponse = ''

    // Safety check: estimate tokens before calling Claude
    const estimatedSystemTokens = estimateTokens(systemPrompt)
    const estimatedMessageTokens = estimateMessagesTokens(messages)
    const estimatedTotal = estimatedSystemTokens + estimatedMessageTokens

    logger.info(
      {
        conversationId: conversation.id,
        messageCount: messages.length,
        dbMessageCount: allMessages.length,
        estimatedSystemTokens,
        estimatedMessageTokens,
        estimatedTotal,
      },
      'Agent stream token estimate'
    )

    if (estimatedTotal > MAX_ESTIMATED_TOKENS) {
      logger.error(
        {
          conversationId: conversation.id,
          estimatedTotal,
          maxAllowed: MAX_ESTIMATED_TOKENS,
        },
        'Token estimate exceeds safety limit'
      )
      yield {
        type: 'error',
        data: { message: `Request too large (estimated ${estimatedTotal} tokens). Please start a new conversation.` },
      }
      return
    }

    // Create stream
    const stream = client.messages.stream({
      model: AGENT_MODEL,
      max_tokens: 4096,
      system: systemPrompt,
      tools: AGENT_TOOLS,
      messages,
    })

    // Process stream events
    for await (const event of stream) {
      // Text delta - stream to client
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        fullResponse += event.delta.text
        yield {
          type: 'text',
          data: { content: event.delta.text },
        }
      }

      // Message start - capture usage
      if (event.type === 'message_start') {
        totalInputTokens += event.message.usage.input_tokens
      }

      // Message delta - capture usage
      if (event.type === 'message_delta' && event.usage) {
        totalOutputTokens += event.usage.output_tokens
      }
    }

    // Get final message
    const finalMessage = await stream.finalMessage()

    // Check if we need to handle tool use
    if (finalMessage.stop_reason === 'tool_use') {
      const toolUseBlocks = finalMessage.content.filter(
        (block): block is Anthropic.ToolUseBlock => block.type === 'tool_use'
      )

      // Notify client about tool execution
      for (const toolUse of toolUseBlocks) {
        yield {
          type: 'tool_start',
          data: { name: toolUse.name, id: toolUse.id },
        }

        const result = await executeTool(toolUse.name, toolUse.input as Record<string, unknown>, {
          tenantId: context.tenantId,
          userId: context.userId,
          brandId: context.brandId,
          brandContext,
        })

        toolResults.push({ name: toolUse.name, result })

        yield {
          type: 'tool_result',
          data: { name: toolUse.name, id: toolUse.id, result },
        }
      }

      // Continue conversation with tool results (non-streaming for simplicity)
      // Use _claudeSummary if available to avoid sending large data (e.g., base64 images) to Claude
      const toolResultContents: Anthropic.ToolResultBlockParam[] = toolUseBlocks.map((toolUse) => {
        const toolResult = toolResults.find((tr) => tr.name === toolUse.name)
        const result = toolResult?.result as Record<string, unknown> | undefined
        // Use _claudeSummary if present, otherwise use full result
        const contentForClaude = result?._claudeSummary || result || {}
        return {
          type: 'tool_result',
          tool_use_id: toolUse.id,
          content: JSON.stringify(contentForClaude),
        }
      })

      messages.push({ role: 'assistant', content: finalMessage.content })
      messages.push({ role: 'user', content: toolResultContents })

      // Stream the final response after tool execution
      const finalStream = client.messages.stream({
        model: AGENT_MODEL,
        max_tokens: 4096,
        system: systemPrompt,
        tools: AGENT_TOOLS,
        messages,
      })

      for await (const event of finalStream) {
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          fullResponse += event.delta.text
          yield {
            type: 'text',
            data: { content: event.delta.text },
          }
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
      (totalInputTokens * AGENT_INPUT_COST_PER_MILLION) / 1_000_000 +
      (totalOutputTokens * AGENT_OUTPUT_COST_PER_MILLION) / 1_000_000

    // Update conversation with new messages
    const updatedMessages: AgentMessage[] = [
      ...allMessages,
      { role: 'user', content: message, timestamp: new Date() },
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

    // Track usage
    await trackAgentUsage(context.tenantId, cost)

    logger.info(
      { conversationId: conversation.id, toolsUsed: toolResults.length, cost },
      'Agent streaming message completed'
    )

    // Send completion event
    yield {
      type: 'done',
      data: {
        conversationId: conversation.id,
        cost,
        toolResults: toolResults.length > 0 ? toolResults : undefined,
      },
    }
  } catch (error) {
    logger.error({ error }, 'Error in streaming agent message')
    yield {
      type: 'error',
      data: {
        message: error instanceof Error ? error.message : 'An error occurred',
      },
    }
  }
}

/**
 * Track agent usage
 */
async function trackAgentUsage(tenantId: string, cost: number): Promise<void> {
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
