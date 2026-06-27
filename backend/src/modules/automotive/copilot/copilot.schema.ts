import { z } from 'zod'

// ============================================
// Schemas
// ============================================

export const copilotChatInputSchema = z.object({
  message: z.string().min(1).max(2000),
  includeHistory: z.boolean().optional().default(true),
})

export const copilotQuickActionSchema = z.object({
  action: z.enum([
    'summarize',
    'sentiment',
    'about_contact',
    'suggest_reply',
    'next_steps',
    'suggest_vehicles',
    'calculate_finance',
  ]),
})

// ============================================
// Types
// ============================================

export type CopilotChatInput = z.infer<typeof copilotChatInputSchema>
export type CopilotQuickAction = z.infer<typeof copilotQuickActionSchema>

export interface CopilotMessage {
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}

export interface SuggestedAction {
  id: string
  label: string
  description?: string
  action: string
  params?: Record<string, any>
}

export interface CopilotChatResponse {
  response: string
  suggestedActions?: SuggestedAction[]
  matchedVehicles?: MatchedVehicleInfo[]
  financeOptions?: FinanceOption[]
  crossChannelInfo?: {
    hasOtherChannels: boolean
    channelCount: number
    channels: string[]
  }
}

export interface MatchedVehicleInfo {
  id: string
  make: string
  model: string
  variant?: string
  year: number
  stockNumber: string | null
  price: number | null
  mileage?: number
  status: string
  matchReason: string
}

export interface FinanceOption {
  term: number
  deposit: number
  balloon: number
  monthlyPayment: number
  totalRepayment: number
  interestRate: number
}

export interface ConversationContext {
  conversationId: string
  channel: string
  subject?: string
  messageCount: number
  lastMessageAt?: Date
  contact?: ContactContext
  automotiveContext?: AutomotiveContext
  recentMessages: MessageContext[]
  crossChannelContext?: CrossChannelContext
}

export interface CrossChannelContext {
  hasOtherChannels: boolean
  channels: CrossChannelSummary[]
  totalConversations: number
  recentCrossChannelMessages: CrossChannelMessage[]
}

export interface CrossChannelSummary {
  channel: string
  conversationCount: number
  lastMessageAt?: Date
  status: string
}

export interface CrossChannelMessage {
  channel: string
  direction: 'inbound' | 'outbound'
  content: string
  timestamp: Date
  conversationSubject?: string
}

export interface ContactContext {
  id: string
  name: string
  email?: string
  phone?: string
  company?: string
  previousDeals?: number
  previousTestDrives?: number
  lastPurchaseDate?: Date
}

export interface AutomotiveContext {
  inquiryType?: string
  confidence?: number
  interestedVehicle?: {
    id: string
    make: string
    model: string
    year: number
    stockNumber?: string
    price?: number
  }
  hasTradeIn: boolean
  tradeInDetails?: {
    make?: string
    model?: string
    year?: number
    mileage?: number
  }
  wantsTestDrive: boolean
  budgetRange?: {
    min?: number
    max?: number
  }
}

export interface MessageContext {
  direction: 'inbound' | 'outbound'
  content: string
  timestamp: Date
  senderName?: string
}
