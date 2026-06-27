// Base types
export interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  avatar?: string
  isActive: boolean
}

export interface TenantUser {
  tenant: {
    id: string
    name: string
    slug?: string
    type?: string
    isActive?: boolean
  }
  role: string | { id: string; name: string }
  isOwner?: boolean
  branchIds?: string[]
  branches?: Branch[]
}

export interface Branch {
  id: string
  name: string
  address?: string
  phone?: string
}

// Auth
export interface LoginRequest {
  email: string
  password: string
}

export interface LoginResponse {
  user: User
  tenants: TenantUser[]
  accessToken: string
  refreshToken: string
}

export interface AuthState {
  user: User | null
  tenants: TenantUser[]
  currentTenantId: string | null
  isAuthenticated: boolean
  isLoading: boolean
}

// Contact
export interface Contact {
  id: string
  firstName: string
  lastName: string
  email?: string
  phone?: string
  mobile?: string
  lifecycleStage: ContactStatus
  // Alias for compatibility
  status?: ContactStatus
  leadScore?: number
  source?: string
  ownerId?: string
  owner?: User
  assignedToId?: string
  assignedTo?: User
  companyId?: string
  company?: Company
  tags?: Tag[]
  lastActivityAt?: string
  createdAt: string
  updatedAt: string
}

export type ContactStatus = 'lead' | 'qualified' | 'opportunity' | 'customer' | 'churned'

export interface Company {
  id: string
  name: string
  website?: string
  industry?: string
}

export interface Tag {
  id: string
  name: string
  color?: string
}

// Deal
export interface Deal {
  id: string
  name: string
  amount: number
  probability?: number
  expectedCloseDate?: string
  notes?: string
  contactId: string
  contact?: Contact
  pipelineId: string
  pipeline?: Pipeline
  stageId: string
  stage?: PipelineStage
  assignedToId?: string
  assignedTo?: User
  vehicleId?: string
  vehicle?: Vehicle
  tradeInId?: string
  tradeIn?: TradeIn
  createdAt: string
  updatedAt: string
}

export interface Pipeline {
  id: string
  name: string
  isDefault?: boolean
  stages: PipelineStage[]
}

export interface PipelineStage {
  id: string
  name: string
  order: number
  color?: string
}

// Conversation (Inbox)
export interface Conversation {
  id: string
  channel: Channel
  status: ConversationStatus
  subject?: string
  contactId?: string
  contact?: Contact
  senderName?: string
  senderEmail?: string
  senderPhone?: string
  unreadCount: number
  lastMessageAt: string
  lastMessagePreview?: string
  messages?: { id: string; content: string; direction: string; createdAt: string }[]
  assignedToId?: string
  assignedTo?: User
  intentType?: IntentType
  intentConfidence?: number
  createdAt: string
}

export type Channel = 'email' | 'sms' | 'whatsapp' | 'chat' | 'facebook' | 'instagram' | 'telegram'
export type ConversationStatus = 'pending' | 'open' | 'closed' | 'archived'
export type IntentType =
  | 'VEHICLE_INQUIRY'
  | 'TEST_DRIVE_REQUEST'
  | 'TRADE_IN_INQUIRY'
  | 'READY_TO_BUY'
  | 'FINANCE_INQUIRY'
  | 'SERVICE_REQUEST'
  | 'GENERAL'

// Message
export interface Message {
  id: string
  conversationId: string
  direction: 'inbound' | 'outbound'
  content: string
  sentBy?: string
  sender?: User
  attachments?: Attachment[]
  isPrivate?: boolean
  createdAt: string
}

export interface Attachment {
  name: string
  size: number
  contentType: string
  url: string
}

// Activity
export interface Activity {
  id: string
  type: ActivityType
  subject: string
  description?: string
  priority?: Priority
  dueDate?: string
  completedAt?: string
  contactId?: string
  contact?: Contact
  dealId?: string
  deal?: Deal
  assignedToId?: string
  assignedTo?: User
  // Completion criteria fields
  completionType?: CompletionType
  requiredDocumentLabel?: string
  completionEmailTo?: string
  // Recurrence fields
  recurrenceFrequency: RecurrenceFrequency
  recurrenceDayOfWeek?: number | null
  recurrenceDayOfMonth?: number | null
  recurrenceInterval?: number | null
  recurrenceUnit?: RecurrenceUnit | null
  recurrenceEndDate?: string | null
  recurrenceParentId?: string | null
  recurrenceIndex?: number | null
  isRecurring: boolean
  createdAt: string
  updatedAt: string
}

export type ActivityType = 'task' | 'note' | 'call' | 'meeting' | 'email'
export type Priority = 'low' | 'medium' | 'high' | 'urgent'
export type CompletionType = 'manual' | 'document_upload'
export type RecurrenceFrequency = 'none' | 'daily' | 'weekly' | 'monthly' | 'custom'
export type RecurrenceUnit = 'days' | 'weeks' | 'months'

export const DAYS_OF_WEEK = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
] as const

export interface CreateActivityData {
  type: ActivityType
  subject: string
  description?: string
  dueDate?: string
  priority?: Priority
  contactId?: string
  companyId?: string
  dealId?: string
  assignedToId?: string
  // Completion criteria fields
  completionType?: CompletionType
  requiredDocumentLabel?: string
  completionEmailTo?: string
  // Recurrence fields
  recurrenceFrequency?: RecurrenceFrequency
  recurrenceDayOfWeek?: number
  recurrenceDayOfMonth?: number
  recurrenceInterval?: number
  recurrenceUnit?: RecurrenceUnit
  recurrenceEndDate?: string
}

// Test Drive
export interface TestDrive {
  id: string
  tenantId: string
  branchId: string
  vehicleId: string
  status: TestDriveStatus
  startTime: string
  endTime: string
  duration: number
  contactId?: string
  contact?: Contact
  guestName: string
  guestEmail: string
  guestPhone?: string
  guestNotes?: string
  salesRepId?: string
  salesRep?: User
  dealId?: string
  deal?: { id: string; name: string }
  internalNotes?: string
  outcome?: string
  cancelledAt?: string
  cancellationReason?: string
  vehicle?: Vehicle
  branch?: {
    id: string
    name: string
    code?: string
  }
  createdAt: string
  updatedAt: string
}

export type TestDriveStatus = 'SCHEDULED' | 'COMPLETED' | 'NO_SHOW' | 'CANCELLED' | 'RESCHEDULED'

// Trade-In
export interface TradeIn {
  id: string
  branchId: string
  branch?: {
    id: string
    name: string
    code?: string
  }
  contactId?: string
  contact?: Contact
  year: number
  make: string
  model: string
  variant?: string
  vin?: string
  registrationNo?: string
  mileage: number
  mileageUnit?: string
  exteriorColor?: string
  interiorColor?: string
  exteriorCondition?: TradeInConditionRating
  interiorCondition?: TradeInConditionRating
  mechanicalCondition?: TradeInConditionRating
  overallCondition?: TradeInConditionRating
  hasServiceHistory?: boolean
  hasDamage?: boolean
  damageDescription?: string
  marketValue?: number
  offeredValue?: number
  acceptedValue?: number
  currency?: string
  status: TradeInStatusType
  notes?: string
  photos?: TradeInPhoto[]
  dealId?: string
  deal?: { id: string; name: string }
  createdAt: string
  updatedAt: string
}

export type TradeInConditionRating = 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR'
export type TradeInStatusType =
  | 'PENDING'
  | 'APPRAISED'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'COMPLETED'
  | 'CANCELLED'

export interface TradeInPhoto {
  id: string
  type: 'front' | 'rear' | 'left' | 'right' | 'dashboard' | 'engine' | 'interior' | 'other'
  url: string
}

// Vehicle
export interface Vehicle {
  id: string
  year: number
  make: string
  model: string
  variant?: string
  vin?: string
  stockNumber?: string
  price: number
  status: VehicleStatus
  color?: string
  mileage?: number
  transmission?: string
  fuelType?: string
  thumbnailUrl?: string
  images?: string[]
}

export type VehicleStatus = 'IN_STOCK' | 'RESERVED' | 'SOLD' | 'IN_TRANSIT' | 'IN_WORKSHOP'

// Quote
export type QuoteStatus = 'draft' | 'sent' | 'viewed' | 'accepted' | 'rejected' | 'expired'

export interface QuoteLineItem {
  id?: string
  description: string
  quantity: number
  unitPrice: number
  discount?: number
  tax?: number
  total: number
  vehicleId?: string
  productId?: string
}

export interface Quote {
  id: string
  quoteNumber: string
  contactId: string
  contact?: Contact
  status: QuoteStatus
  title?: string
  validUntil?: string
  subtotal: number
  discount: number
  tax: number
  total: number
  currency: string
  notes?: string
  terms?: string
  lineItems: QuoteLineItem[]
  vehicleId?: string
  vehicle?: Vehicle
  tradeInId?: string
  tradeInValue?: number
  pdfUrl?: string
  publicToken?: string
  sentAt?: string
  viewedAt?: string
  acceptedAt?: string
  rejectedAt?: string
  createdAt: string
  updatedAt: string
}

// Invoice
export type InvoiceStatus = 'draft' | 'finalized' | 'sent' | 'paid' | 'partially_paid' | 'overdue' | 'cancelled'

export interface InvoiceLineItem {
  id?: string
  description: string
  quantity: number
  unitPrice: number
  discount?: number
  tax?: number
  total: number
  vehicleId?: string
  productId?: string
}

export interface InvoicePayment {
  id: string
  amount: number
  method: string
  reference?: string
  notes?: string
  paidAt: string
  createdAt: string
}

export interface Invoice {
  id: string
  invoiceNumber: string
  contactId: string
  contact?: Contact
  status: InvoiceStatus
  title?: string
  dueDate?: string
  subtotal: number
  discount: number
  tax: number
  total: number
  amountPaid: number
  amountDue: number
  currency: string
  notes?: string
  terms?: string
  lineItems: InvoiceLineItem[]
  payments?: InvoicePayment[]
  vehicleId?: string
  vehicle?: Vehicle
  quoteId?: string
  pdfUrl?: string
  publicToken?: string
  sentAt?: string
  finalizedAt?: string
  paidAt?: string
  cancelledAt?: string
  createdAt: string
  updatedAt: string
}

// Notification
export interface Notification {
  id: string
  type: NotificationType
  title: string
  message: string
  link?: string
  isRead: boolean
  metadata?: Record<string, unknown>
  createdAt: string
}

export type NotificationType =
  | 'task_assigned'
  | 'task_due'
  | 'deal_won'
  | 'deal_stage_changed'
  | 'conversation_assigned'
  | 'email_received'
  | 'meeting_booked'
  | 'test_drive_reminder'
  | 'trade_in_submitted'
  | 'trade_in_approved'
  | 'channel_message'
  | 'direct_message'
  | 'system'

// Dashboard
export interface DashboardSummary {
  greeting: {
    name: string
    timeOfDay: string
  }
  summary: {
    overdueCount: number
    todayCount: number
    meetingsToday: number
    unreadInbox: number
  }
  actionItems: ActionItem[]
  todaySchedule: ScheduleItem[]
}

export interface ActionItem {
  type: 'task' | 'conversation' | 'quote' | 'deal' | 'booking'
  priority: 'overdue' | 'today' | 'this_week'
  id: string
  title: string
  dueDate?: string
  relatedEntity?: {
    id: string
    name?: string
    email?: string
  }
}

export interface ScheduleItem {
  id: string
  type: 'test_drive' | 'meeting' | 'task'
  title: string
  time: string
  contact?: {
    id: string
    name: string
  }
  vehicle?: {
    id: string
    name: string
  }
}

// API Response Types
export interface ApiResponse<T> {
  success: boolean
  data: T
}

export interface PaginatedResponse<T> {
  success: boolean
  data: T[]
  pagination: {
    offset: number
    limit: number
    total: number
    hasMore: boolean
  }
}

export interface ApiError {
  success: false
  error: {
    code: string
    message: string
    details?: Record<string, unknown>
  }
}
