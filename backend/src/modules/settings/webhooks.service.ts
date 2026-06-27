/**
 * Webhooks Service (STUB)
 *
 * This service requires WebhookEndpoint/WebhookDelivery Prisma models that
 * are not yet added to the schema. All functions throw NotImplemented errors.
 */

export const WEBHOOK_EVENT_TYPES = {
  'contact.created': { description: 'When a contact is created' },
  'contact.updated': { description: 'When a contact is updated' },
  'contact.deleted': { description: 'When a contact is deleted' },
  'deal.created': { description: 'When a deal is created' },
  'deal.updated': { description: 'When a deal is updated' },
  'deal.stage_changed': { description: 'When a deal stage changes' },
  'deal.won': { description: 'When a deal is marked as won' },
  'deal.lost': { description: 'When a deal is marked as lost' },
  'invoice.created': { description: 'When an invoice is created' },
  'invoice.sent': { description: 'When an invoice is sent' },
  'invoice.paid': { description: 'When an invoice is paid' },
  'invoice.overdue': { description: 'When an invoice becomes overdue' },
  'task.created': { description: 'When a task is created' },
  'task.completed': { description: 'When a task is completed' },
  'sequence.started': { description: 'When a sequence starts for a contact' },
  'sequence.completed': { description: 'When a sequence completes' },
  'sequence.error': { description: 'When a sequence step fails' },
} as const

export type WebhookEventType = keyof typeof WEBHOOK_EVENT_TYPES

export const WEBHOOK_EVENT_CATEGORIES = {
  contacts: ['contact.created', 'contact.updated', 'contact.deleted'],
  deals: ['deal.created', 'deal.updated', 'deal.stage_changed', 'deal.won', 'deal.lost'],
  invoices: ['invoice.created', 'invoice.sent', 'invoice.paid', 'invoice.overdue'],
  tasks: ['task.created', 'task.completed'],
  sequences: ['sequence.started', 'sequence.completed', 'sequence.error'],
} as const

export interface CreateWebhookInput {
  url: string
  description?: string
  events: string[]
}

const NOT_IMPLEMENTED = new Error('Webhooks service not implemented - missing Prisma models')

export async function createWebhook(_tenantId: string, _userId: string, _input: CreateWebhookInput): Promise<never> {
  throw NOT_IMPLEMENTED
}

export async function listWebhooks(_tenantId: string): Promise<never> {
  throw NOT_IMPLEMENTED
}

export async function getWebhook(_tenantId: string, _id: string): Promise<null> {
  return null
}

export async function updateWebhook(
  _tenantId: string,
  _id: string,
  _input: Partial<CreateWebhookInput & { isActive: boolean }>
): Promise<never> {
  throw NOT_IMPLEMENTED
}

export async function deleteWebhook(_tenantId: string, _id: string): Promise<never> {
  throw NOT_IMPLEMENTED
}

export async function rotateSecret(_tenantId: string, _id: string): Promise<never> {
  throw NOT_IMPLEMENTED
}

export async function getDeliveries(_endpointId: string, _limit = 50): Promise<never> {
  throw NOT_IMPLEMENTED
}

export async function dispatch(_tenantId: string, _eventType: WebhookEventType, _payload: unknown): Promise<[]> {
  // No-op when webhooks are not implemented
  return []
}

export async function processQueue(): Promise<void> {
  // No-op when webhooks are not implemented
}

export async function testWebhook(_tenantId: string, _id: string): Promise<never> {
  throw NOT_IMPLEMENTED
}
