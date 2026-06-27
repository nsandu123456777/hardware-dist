import { z } from 'zod'

// ============================================
// Input Schemas
// ============================================

export const helpdeskChatInputSchema = z.object({
  message: z.string().min(1).max(5000),
  conversationId: z.string().uuid().optional(),
})

export const helpdeskQuickActionSchema = z.object({
  action: z.enum(['search_inventory', 'calculate_finance', 'find_vehicle', 'help']),
  params: z.record(z.unknown()).optional(),
})

export const listHelpdeskConversationsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
  offset: z.coerce.number().int().min(0).optional().default(0),
})

// ============================================
// Types
// ============================================

export type HelpdeskChatInput = z.infer<typeof helpdeskChatInputSchema>
export type HelpdeskQuickAction = z.infer<typeof helpdeskQuickActionSchema>

export interface HelpdeskMessage {
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  toolCalls?: Array<{
    name: string
    arguments: Record<string, unknown>
    result: unknown
  }>
}

export interface SuggestedAction {
  id: string
  label: string
  description?: string
  action: string
  params?: Record<string, unknown>
}

export interface HelpdeskChatResponse {
  response: string
  conversationId: string
  suggestedActions?: SuggestedAction[]
  toolResults?: Array<{ name: string; result: unknown }>
  cost?: number
}

export interface MatchedVehicle {
  id: string
  stockNumber: string | null
  make: string
  model: string
  variant: string | null
  year: number
  price: number | null
  mileage: number | null
  color: string | null
  fuelType: string | null
  transmission: string | null
  status: string
}

export interface FinanceCalculation {
  monthlyPayment: number
  totalRepayment: number
  interestTotal: number
  term: number
  deposit: number
  balloon: number
  interestRate: number
}

export interface HelpdeskConversation {
  id: string
  messages: HelpdeskMessage[]
  createdAt: Date
  updatedAt: Date
  totalCost: number
}
