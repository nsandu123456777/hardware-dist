/* eslint-disable @typescript-eslint/no-empty-object-type -- Semantic Partial<T> aliases for Update operations */

// ============================================
// User & Auth Types
// ============================================

/**
 * User preferences stored in the database
 */
export interface UserPreferences {
  theme?: 'light' | 'dark' | 'system'
}

export interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  avatar?: string | null
  isActive: boolean
  lastLoginAt?: string | null
  createdAt: string
  preferences: UserPreferences
}

export interface Tenant {
  id: string
  name: string
  slug: string
  type: 'platform' | 'partner' | 'client'
  isActive: boolean
  companyName: string | null
  featureFlags?: Record<string, unknown>
  branding?: {
    logo?: string
    primaryColor?: string
  }
}

export interface TenantUserSettings {
  defaultPipelineId?: string | null
}

/**
 * Branch position info for TenantMembership
 * Represents user's position at a specific branch
 */
export interface BranchPositionInfo {
  branchId: string
  positionId: string
  positionCode: string
  positionName: string
  positionLevel: number
  departmentId: string
  departmentCode: string
  departmentName: string
  isPrimary: boolean
}

export interface TenantMembership {
  tenantId?: string
  tenant: Tenant
  role: {
    id: string
    name: string
  }
  isOwner: boolean
  isCorporate: boolean // Explicit corporate flag on TenantUser
  effectiveCorporate: boolean // Computed: isOwner || isCorporate || director-level position
  primaryBranchId: string | null // Primary branch from BranchStaff
  branchIds: string[] // All assigned branch IDs
  maxPositionLevel: number | null // Highest position level across branch assignments
  branchPositions: BranchPositionInfo[] // Position info for each branch assignment
  settings: TenantUserSettings
}

export interface AuthTokens {
  accessToken: string
  refreshToken: string
}

export interface RegisterData {
  email: string
  password: string
  firstName: string
  lastName: string
  tenantName: string
  tenantSlug?: string
}

export interface LoginData {
  email: string
  password: string
}

export interface RegisterResponse {
  user: User
  tenant: Tenant
  accessToken: string
  refreshToken: string
}

export interface LoginResponse {
  user: User
  tenants: TenantMembership[]
  accessToken: string
  refreshToken: string
}

// ============================================
// Contact Types
// ============================================

export type LifecycleStage = 'lead' | 'mql' | 'sql' | 'opportunity' | 'customer' | 'evangelist' | 'churned'

/** Discriminator for what kind of person a Contact represents. */
export type ContactType = 'client' | 'contractor' | 'lead' | 'vendor' | 'other'

// Lead Score Breakdown from automated scoring algorithm
export interface LeadScoreBreakdown {
  intent: number
  engagement: number
  fit: number
  value: number
  recency: number
  negative: number
  total: number
  signals: string[]
  calculatedAt: string
}

export interface Contact {
  id: string
  firstName: string
  lastName: string
  email?: string | null
  phone?: string | null
  mobile?: string | null
  jobTitle?: string | null
  department?: string | null
  addressLine1?: string | null
  addressLine2?: string | null
  city?: string | null
  state?: string | null
  postalCode?: string | null
  country?: string | null
  linkedinUrl?: string | null
  twitterHandle?: string | null
  lifecycleStage: LifecycleStage
  contactType?: ContactType | null
  leadScore: number
  leadScoreBreakdown?: LeadScoreBreakdown | null
  leadScoreUpdatedAt?: string | null
  source?: string | null
  company?: {
    id: string
    name: string
  } | null
  owner: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  tags: string[]
  customFields: Record<string, unknown>
  lastActivityAt?: string | null
  createdAt: string
  updatedAt: string
  groups?: ContactGroupRef[] // Optional: included when includeGroups=true

  // Financial Metrics (denormalized cache fields)
  totalRevenue?: number | null
  outstandingBalance?: number | null
  quoteValuePending?: number | null
  paidBookingsTotal?: number | null
  dealPipelineValue?: number | null
  activeSequencesCount?: number

  // Email Consent
  doNotCall?: boolean
  doNotEmail?: boolean
  emailConsent?: boolean
  emailConsentDate?: string | null
  unsubscribedAt?: string | null
  unsubscribeReason?: string | null
  bounceCount?: number
  lastBouncedAt?: string | null

  // Metadata
  financialMetricsUpdatedAt?: string | null

  // Automotive extension
  primaryBranchId?: string | null
  primaryBranch?: {
    id: string
    name: string
    code: string
  }

  // Customer Profile (automotive - for converted leads who have purchased)
  customerSince?: string | null
  currentVehicleId?: string | null
  currentVehicle?: {
    id: string
    make: string
    model: string
    variant?: string | null
    year: number
    registrationNo?: string | null
    mileage: number
    mileageUnit: string
    exteriorColor?: string | null
    soldDate?: string | null
  } | null
}

export interface CreateContactData {
  firstName: string
  lastName: string
  email?: string
  phone?: string
  mobile?: string
  jobTitle?: string
  department?: string
  companyId?: string
  ownerId?: string
  lifecycleStage?: LifecycleStage
  leadScore?: number
  source?: string
  tags?: string[]
  customFields?: Record<string, unknown>
  addressLine1?: string
  addressLine2?: string
  city?: string
  state?: string
  postalCode?: string
  country?: string
  linkedinUrl?: string
  twitterHandle?: string
  primaryBranchId?: string | null
}

export interface UpdateContactData extends Partial<CreateContactData> {}

export interface ContactListParams {
  page?: number
  limit?: number
  search?: string
  lifecycleStage?: LifecycleStage
  contactType?: ContactType
  ownerId?: string
  companyId?: string
  groupId?: string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
  includeGroups?: boolean
  branchId?: string
}

// Minimal group reference for contact list display
export interface ContactGroupRef {
  id: string
  name: string
  color: string
}

// ============================================
// Contact Group Types
// ============================================

// Smart Group Filter Types
export type ContactGroupType = 'static' | 'smart'

export type SmartGroupField =
  | 'lifecycleStage'
  | 'leadScore'
  | 'ownerId'
  | 'tags'
  | 'emailConsent'
  | 'doNotEmail'
  | 'doNotCall'
  | 'city'
  | 'state'
  | 'country'
  | 'source'
  | 'createdAt'
  | 'lastActivityAt'

export type SmartGroupOperator =
  | 'equals'
  | 'notEquals'
  | 'greaterThan'
  | 'lessThan'
  | 'greaterThanOrEqual'
  | 'lessThanOrEqual'
  | 'contains'
  | 'notContains'
  | 'isEmpty'
  | 'isNotEmpty'
  | 'hasSome'
  | 'hasAll'
  | 'hasNone'
  | 'daysAgo'
  | 'daysFromNow'

export interface SmartGroupCondition {
  field: SmartGroupField
  operator: SmartGroupOperator
  value?: string | number | boolean | string[]
}

export interface SmartGroupFilterCriteria {
  logic: 'AND' | 'OR'
  conditions: SmartGroupCondition[]
}

export interface ContactGroup {
  id: string
  name: string
  description?: string | null
  color: string
  order: number
  type: ContactGroupType
  filterCriteria?: SmartGroupFilterCriteria | null
  memberCount?: number
  createdAt: string
  updatedAt: string
}

export interface ContactGroupMember {
  id: string
  contactId: string
  addedAt: string
  addedBy: string | null
  contact: {
    id: string
    firstName: string
    lastName: string
    email: string | null
    phone: string | null
    jobTitle: string | null
    lifecycleStage: LifecycleStage
    leadScore: number | null
    tags: string[]
    emailConsent: boolean | null
    doNotEmail: boolean | null
    totalRevenue: number | null
    outstandingBalance: number | null
    quoteValuePending: number | null
    dealPipelineValue: number | null
    activeSequencesCount: number | null
    company: {
      id: string
      name: string
    } | null
    owner: {
      id: string
      firstName: string
      lastName: string
    } | null
  }
}

export interface ContactGroupWithMembers extends ContactGroup {
  type: ContactGroupType
  filterCriteria: SmartGroupFilterCriteria | null
  members: ContactGroupMember[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface CreateContactGroupData {
  name: string
  description?: string | null
  color?: string
  type?: ContactGroupType
  filterCriteria?: SmartGroupFilterCriteria | null
}

export interface UpdateContactGroupData {
  name?: string
  description?: string | null
  color?: string
  filterCriteria?: SmartGroupFilterCriteria | null
}

// ============================================
// Company Types
// ============================================

export interface Company {
  id: string
  name: string
  domain?: string | null
  description?: string | null
  industry?: string | null
  size?: string | null
  type?: string | null
  revenue?: string | null
  addressLine1?: string | null
  addressLine2?: string | null
  city?: string | null
  state?: string | null
  postalCode?: string | null
  country?: string | null
  phone?: string | null
  website?: string | null
  linkedinUrl?: string | null
  twitterHandle?: string | null
  owner: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  tags: string[]
  customFields: Record<string, unknown>
  createdAt: string
  updatedAt: string
  _count?: {
    contacts: number
    deals: number
  }
  totalDealValue?: number
}

export interface CreateCompanyData {
  name: string
  domain?: string
  description?: string
  industry?: string
  size?: string
  type?: string
  revenue?: string
  ownerId?: string
  tags?: string[]
  customFields?: Record<string, unknown>
  phone?: string
  website?: string
  address?: string
  addressLine1?: string
  addressLine2?: string
  city?: string
  state?: string
  postalCode?: string
  country?: string
  linkedinUrl?: string
  twitterHandle?: string
}

export interface UpdateCompanyData extends Partial<CreateCompanyData> {}

export interface CompanyListParams {
  page?: number
  limit?: number
  search?: string
  industry?: string
  type?: string
  ownerId?: string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

// ============================================
// Pipeline & Stage Types
// ============================================

export interface PipelineStage {
  id: string
  name: string
  order: number
  probability: number
  color: string
  isWon: boolean
  isLost: boolean
  createdAt: string
  updatedAt: string
  dealsCount?: number
  totalValue?: number
}

export interface Pipeline {
  id: string
  name: string
  description?: string | null
  isDefault: boolean
  isActive: boolean
  stages?: PipelineStage[]
  createdAt: string
  updatedAt: string
  dealsCount?: number
  totalValue?: number
}

export interface CreatePipelineData {
  name: string
  description?: string
  isDefault?: boolean
  stages: {
    name: string
    order?: number
    probability?: number
    color?: string
    isWon?: boolean
    isLost?: boolean
  }[]
}

export interface UpdatePipelineData {
  name?: string
  description?: string
  isDefault?: boolean
  isActive?: boolean
}

export interface CreateStageData {
  name: string
  order?: number
  probability?: number
  color?: string
  isWon?: boolean
  isLost?: boolean
}

export interface UpdateStageData {
  name?: string
  order?: number
  probability?: number
  color?: string
}

// ============================================
// Deal Types
// ============================================

// Multi-contact and multi-assignee support types
export interface DealContactInput {
  contactId: string
  role?: string | null
  isPrimary?: boolean
}

export interface DealAssigneeInput {
  userId: string
  role?: string | null
  isPrimary?: boolean
}

export interface DealContactResponse {
  id: string
  contactId: string
  role: string | null
  isPrimary: boolean
  contact: {
    id: string
    firstName: string
    lastName: string
    email: string | null
  }
}

export interface DealAssigneeResponse {
  id: string
  userId: string
  role: string | null
  isPrimary: boolean
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
}

export interface DealTradeIn {
  id: string
  tradeInId: string
  isPrimary: boolean
  tradeIn: {
    id: string
    vin: string | null
    registrationNo: string | null
    make: string
    model: string
    year: number
    mileage: number
    offeredValue: number | null
    acceptedValue: number | null
    status: string
  }
}

export interface Deal {
  id: string
  name: string
  description?: string | null
  value: number
  currency: string
  pipelineId: string
  stageId: string
  expectedCloseDate?: string | null
  actualCloseDate?: string | null
  probability?: number | null
  isWon?: boolean | null
  isLost?: boolean | null
  lostReason?: string | null
  contactId?: string | null
  companyId?: string | null
  productId?: string | null
  ownerId: string
  stageEnteredAt: string
  tags: string[]
  customFields: Record<string, unknown>
  pipelineFields?: Record<string, unknown>
  createdAt: string
  updatedAt: string
  // Product configuration for dynamic products
  productQuantity?: number | null
  productVariableValues?: Record<string, unknown> | null
  productCalculation?: Record<string, unknown> | null
  // R.12 commercial chain (NSA fork) — Invoice whose payment created this Job
  sourceInvoiceId?: string | null
  sourceInvoice?: { id: string; invoiceNumber: string } | null
  // Automotive extensions
  vehicleId?: string | null
  branchId?: string | null
  vehicle?: {
    id: string
    stockNumber: string
    make: string
    model: string
    year: number
    listPrice: number
  }
  branch?: {
    id: string
    name: string
    code: string
  }
  stage?: {
    id: string
    name: string
    color: string
    probability: number
  }
  pipeline?: {
    id: string
    name: string
  }
  contact?: {
    id: string
    firstName: string
    lastName: string
    email?: string | null
  } | null
  company?: {
    id: string
    name: string
  } | null
  product?: {
    id: string
    name: string
    price: number
    sku?: string | null
  } | null
  owner?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  // Multi-contact and multi-assignee support
  contacts?: DealContactResponse[]
  assignees?: DealAssigneeResponse[]
  // Trade-in integration
  tradeIns: DealTradeIn[]
  tradeInTotal: number
  netDealValue: number
}

export interface CreateDealData {
  name: string
  description?: string
  value?: number
  currency?: string
  pipelineId: string
  stageId: string
  expectedCloseDate?: string
  probability?: number
  // Legacy single contact/owner fields (backward compatible)
  contactId?: string
  companyId?: string
  ownerId?: string
  productId?: string | null
  tags?: string[]
  customFields?: Record<string, unknown>
  pipelineFields?: Record<string, unknown>
  notes?: string
  // Product configuration for dynamic products
  productQuantity?: number | null
  productVariableValues?: Record<string, unknown> | null
  productCalculation?: Record<string, unknown> | null
  // Automotive extensions
  vehicleId?: string | null
  branchId?: string | null
  // Multi-contact and multi-assignee support
  contacts?: DealContactInput[]
  assignees?: DealAssigneeInput[]
}

export interface UpdateDealData extends Partial<Omit<CreateDealData, 'pipelineId'>> {}

export interface DealListParams {
  page?: number
  limit?: number
  pipelineId?: string
  stageId?: string
  ownerId?: string
  contactId?: string
  companyId?: string
  vehicleId?: string
  branchId?: string
  isWon?: boolean
  isLost?: boolean
  search?: string
  minValue?: number
  maxValue?: number
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export interface KanbanStage extends PipelineStage {
  deals: Deal[]
}

export interface KanbanColumn {
  id: string
  name: string
  order: number
  color: string
  probability: number
  isWon: boolean
  isLost: boolean
  deals: Deal[]
  totalValue: number
  dealsCount: number
}

export interface KanbanResponse {
  pipeline: {
    id: string
    name: string
  }
  stages: KanbanColumn[]
  summary: {
    totalDeals: number
    totalValue: number
    weightedValue: number
  }
}

export interface StageHistory {
  id: string
  fromStage: { id: string; name: string } | null
  toStage: { id: string; name: string }
  movedBy: { id: string; firstName: string; lastName: string }
  movedAt: string
  duration: number | null
}

// ============================================
// Activity Types
// ============================================

export type ActivityType = 'task' | 'note' | 'call' | 'meeting' | 'email'
export type Priority = 'low' | 'medium' | 'high' | 'urgent'
export type CallDirection = 'inbound' | 'outbound'
export type MeetingStatus = 'scheduled' | 'completed' | 'cancelled' | 'no_show'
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

export interface ActivityAttachment {
  key: string
  name: string
  contentType: string
  size: number
  url: string
}

export interface Activity {
  id: string
  type: ActivityType
  subject: string
  description?: string | null
  dueDate?: string | null
  priority?: Priority | null
  completedAt?: string | null
  // Completion criteria
  completionType: CompletionType
  requiredDocumentLabel?: string | null
  completionEmailTo?: string | null
  attachments: ActivityAttachment[]
  callDirection?: CallDirection | null
  callDuration?: number | null
  callOutcome?: string | null
  phoneNumber?: string | null
  meetingStartTime?: string | null
  meetingEndTime?: string | null
  meetingLocation?: string | null
  meetingLink?: string | null
  meetingStatus?: MeetingStatus | null
  contact?: {
    id: string
    firstName: string
    lastName: string
    email?: string | null
  } | null
  company?: {
    id: string
    name: string
  } | null
  deal?: {
    id: string
    name: string
  } | null
  owner: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  assignedTo?: {
    id: string
    firstName: string
    lastName: string
    email: string
  } | null
  conversationId?: string | null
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

export interface CreateActivityData {
  type: ActivityType
  subject: string
  description?: string
  dueDate?: string
  priority?: Priority
  // Completion criteria
  completionType?: CompletionType
  requiredDocumentLabel?: string
  completionEmailTo?: string
  callDirection?: CallDirection
  callDuration?: number
  callOutcome?: string
  phoneNumber?: string
  meetingStartTime?: string
  meetingEndTime?: string
  meetingLocation?: string
  meetingLink?: string
  meetingStatus?: MeetingStatus
  contactId?: string
  companyId?: string
  dealId?: string
  conversationId?: string
  assignedToId?: string
  // Recurrence fields
  recurrenceFrequency?: RecurrenceFrequency
  recurrenceDayOfWeek?: number
  recurrenceDayOfMonth?: number
  recurrenceInterval?: number
  recurrenceUnit?: RecurrenceUnit
  recurrenceEndDate?: string
}

export interface UpdateActivityData extends Partial<CreateActivityData> {
  completedAt?: string | null
}

export interface ActivityListParams {
  page?: number
  limit?: number
  type?: ActivityType
  contactId?: string
  companyId?: string
  dealId?: string
  conversationId?: string
  ownerId?: string
  assignedToId?: string
  completed?: 'true' | 'false'
  overdue?: 'true' | 'false'
  sortBy?: 'createdAt' | 'dueDate' | 'subject' | 'type'
  sortOrder?: 'asc' | 'desc'
}

// ============================================
// Timeline Types (Unified Deal Timeline)
// ============================================

export type TimelineItemType = 'activity' | 'stage_change' | 'quote_event'
export type QuoteEventType = 'sent' | 'viewed' | 'accepted' | 'rejected' | 'comment'

export interface TimelineNavigation {
  type: 'inbox' | 'quote' | 'deal' | 'contact' | 'company' | 'external'
  path: string
  params?: Record<string, string>
}

export interface TimelineActivity {
  id: string
  type: 'task' | 'note' | 'call' | 'meeting' | 'email'
  subject: string
  description: string | null
  dueDate: string | null
  priority: string | null
  completedAt: string | null
  callDirection: string | null
  callDuration: number | null
  callOutcome: string | null
  meetingStartTime: string | null
  meetingEndTime: string | null
  meetingLocation: string | null
  meetingStatus: string | null
  owner: { id: string; firstName: string; lastName: string }
  assignedTo: { id: string; firstName: string; lastName: string } | null
  contact: { id: string; firstName: string; lastName: string } | null
  company: { id: string; name: string } | null
}

export interface TimelineStageChange {
  id: string
  fromStage: { id: string; name: string; color: string } | null
  toStage: { id: string; name: string; color: string }
  movedBy: { id: string; firstName: string; lastName: string }
  duration: number | null // seconds in previous stage
}

export interface TimelineQuoteEvent {
  id: string
  eventType: QuoteEventType
  quoteId: string
  quoteNumber: string
  quoteName: string | null
  quoteValue: number
  recipientEmail: string | null
  performedBy: { id: string; firstName: string; lastName: string } | null
}

export interface TimelineItem {
  id: string
  itemType: TimelineItemType
  timestamp: string // ISO datetime for sorting

  // Type-specific data (only one will be present)
  activity?: TimelineActivity
  stageChange?: TimelineStageChange
  quoteEvent?: TimelineQuoteEvent

  // Navigation context
  navigation?: TimelineNavigation
}

export interface TimelineResponse {
  items: TimelineItem[]
  hasMore: boolean
}

// ============================================
// Product Types
// ============================================

export type ProductCategory = 'services' | 'software' | 'hardware' | 'subscription' | 'other'
export type ProductBillingType = 'one_time' | 'recurring'

// Variable types for dynamic pricing
export type ProductVariableType = 'number' | 'select' | 'boolean'
export type ProductImpactType = 'modifier' | 'per_unit_cost' | 'addon' | 'percentage' | 'discount'

export interface ProductSelectOption {
  value: string
  label: string
  impactValue?: number
  cost?: number // Cost for this option (for margin calculation)
}

export interface ProductValidationRules {
  min?: number
  max?: number
  step?: number
}

// Enhanced condition operators (Phase 1 Pricing Enhancements)
export type ConditionOperator = 'equals' | 'not_equals' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'not_in'

// Variable condition types with enhanced operators
export interface ConditionMatch {
  variableName: string
  operator?: ConditionOperator // Defaults to 'equals' for backward compatibility
  value?: string | number | boolean | (string | number)[] // New field for operator-based conditions
  equals?: string | number | boolean // Legacy support
}

export interface MinMaxCondition extends ConditionMatch {
  thenMin?: number
  thenMax?: number
}

export interface VariableConditions {
  showIf?: ConditionMatch
  requiredIf?: ConditionMatch
  minValueIf?: MinMaxCondition
  maxValueIf?: MinMaxCondition
}

// Quantity tier pricing (Phase 1 Pricing Enhancements)
export type QuantityTierMode = 'per_unit' | 'graduated'

export interface QuantityTier {
  minQty: number
  maxQty: number | null
  unitPrice: number
  label?: string
}

// Percentage targeting
export type PercentageAppliesTo = 'subtotal' | 'base_only' | 'addons_only' | 'before_discounts'

export interface ProductVariable {
  id: string
  productId: string
  name: string
  label: string
  description?: string | null
  variableType: ProductVariableType
  impactType: ProductImpactType
  isRequired: boolean
  defaultValue?: unknown
  options?: ProductSelectOption[] | null
  validationRules?: ProductValidationRules | null
  impactValue?: number | null
  cost?: number | null // Cost for margin calculation
  isQuantityMultiplier: boolean
  appliesTo?: PercentageAppliesTo | null
  conditions?: VariableConditions | null
  displayOrder: number
  helpText?: string | null
  placeholder?: string | null
  createdAt: string
  updatedAt: string
}

// Unified Product interface (supports both simple and dynamic products)
export interface Product {
  id: string
  name: string
  sku?: string | null
  description?: string | null
  category: ProductCategory
  billingType: ProductBillingType
  // Pricing fields (renamed from price to basePrice for dynamic products)
  basePrice: number
  cost: number
  taxRate: number
  currency: string
  // Unit fields (for dynamic products)
  primaryUnit: string
  perUnit?: string | null
  // Quantity constraints (for dynamic products)
  minimumQuantity: number
  maximumQuantity?: number | null
  quantityStep: number
  minimumTotal?: number | null
  maximumTotal?: number | null
  // Quantity tier pricing (Phase 1 Pricing Enhancements)
  quantityTiers?: QuantityTier[] | null
  quantityTierMode?: QuantityTierMode | null
  // Common fields
  isActive: boolean
  imageUrl?: string | null
  customFields: Record<string, unknown>
  // Variables for dynamic pricing (empty array for simple products)
  variables: ProductVariable[]
  createdBy: string
  createdAt: string
  updatedAt: string
}

// Helper type to determine if a product is dynamic (has variables)
export type ProductType = 'simple' | 'dynamic'
export function getProductType(product: Product): ProductType {
  return product.variables.length > 0 ? 'dynamic' : 'simple'
}

export interface ProductStats {
  timesSold: number
  revenue: number
  avgDealSize: number
  margin: number
  thisMonth: {
    count: number
    revenue: number
  }
  thisQuarter: {
    count: number
    revenue: number
  }
  thisYear: {
    count: number
    revenue: number
  }
}

export interface ProductDeal {
  id: string
  name: string
  company: {
    id: string
    name: string
  } | null
  value: number
  stage: {
    id: string
    name: string
  }
  isWon: boolean | null
  isLost: boolean | null
  quantity: number
  lineItemTotal: number
  createdAt: string
}

export interface ProductActivity {
  id: string
  action: string
  dealName: string | null
  dealId: string | null
  quoteName: string | null
  quoteId: string | null
  createdAt: string
}

export interface CreateProductVariableData {
  name: string
  label: string
  description?: string | null
  variableType: ProductVariableType
  impactType: ProductImpactType
  isRequired?: boolean
  defaultValue?: unknown
  options?: ProductSelectOption[] | null
  validationRules?: ProductValidationRules | null
  impactValue?: number | null
  cost?: number | null // Cost for margin calculation
  isQuantityMultiplier?: boolean
  appliesTo?: PercentageAppliesTo | null
  conditions?: VariableConditions | null
  displayOrder?: number
  helpText?: string | null
  placeholder?: string | null
}

export interface UpdateProductVariableData extends Partial<CreateProductVariableData> {}

export interface CreateProductData {
  name: string
  sku?: string
  description?: string
  category?: ProductCategory
  billingType?: ProductBillingType
  basePrice?: number
  cost?: number
  taxRate?: number
  currency?: string
  primaryUnit?: string
  perUnit?: string | null
  minimumQuantity?: number
  maximumQuantity?: number | null
  quantityStep?: number
  minimumTotal?: number | null
  maximumTotal?: number | null
  isActive?: boolean
  imageUrl?: string | null
  customFields?: Record<string, unknown>
  variables?: CreateProductVariableData[]
}

export interface UpdateProductData extends Partial<Omit<CreateProductData, 'variables'>> {}

export interface ProductListParams {
  page?: number
  limit?: number
  search?: string
  category?: ProductCategory
  billingType?: ProductBillingType
  isActive?: boolean
  type?: 'simple' | 'dynamic' | 'all' // Filter by product type
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

// ============================================
// Price Calculation Types (for dynamic products)
// ============================================

export interface CalculationBreakdownItem {
  label: string
  type: 'base' | 'modifier' | 'per_unit_cost' | 'addon' | 'percentage' | 'discount'
  variableName?: string
  value: number
  calculation: string
}

// Cost breakdown for margin calculation
export interface CostBreakdown {
  baseCost: number
  variableCosts: number
  totalCost: number
  totalCostForQuantity: number
}

// Margin information
export interface MarginInfo {
  amount: number
  percentage: number
}

export interface CalculatePriceResult {
  productId: string
  productName: string
  quantity: number
  primaryUnit: string
  perUnit?: string | null
  basePrice: number
  modifiedBase: number
  perUnitCosts: number
  addons: number
  subtotal: number
  discountAmount: number
  discountedSubtotal: number
  percentageAdjustments: number
  total: number
  taxAmount: number
  grandTotal: number
  costBreakdown: CostBreakdown
  margin: MarginInfo
  breakdown: CalculationBreakdownItem[]
  variableValues: Record<string, unknown>
  minimumApplied: boolean
  maximumApplied: boolean
}

export interface VariableValueInput {
  variableName: string
  value: number | string | boolean
}

export interface CalculatePriceInput {
  productId: string
  quantity: number
  variableValues?: VariableValueInput[]
}

export interface BulkCalculatePriceResult {
  results: CalculatePriceResult[]
  combinedTotal: number
  combinedTaxAmount: number
  combinedGrandTotal: number
}

// ============================================
// Backward Compatibility Aliases (deprecated - use Product types instead)
// ============================================

/** @deprecated Use Product instead */
export type CatalogItem = Product
/** @deprecated Use ProductVariable instead */
export type CatalogVariable = ProductVariable
/** @deprecated Use CreateProductData instead */
export type CreateCatalogItemData = CreateProductData
/** @deprecated Use UpdateProductData instead */
export type UpdateCatalogItemData = UpdateProductData
/** @deprecated Use ProductVariableType instead */
export type CatalogVariableType = ProductVariableType
/** @deprecated Use ProductImpactType instead */
export type CatalogImpactType = ProductImpactType
/** @deprecated Use ProductSelectOption instead */
export type CatalogSelectOption = ProductSelectOption
/** @deprecated Use ProductValidationRules instead */
export type CatalogValidationRules = ProductValidationRules
/** @deprecated Use CreateProductVariableData instead */
export type CreateCatalogVariableData = CreateProductVariableData
/** @deprecated Use UpdateProductVariableData instead */
export type UpdateCatalogVariableData = UpdateProductVariableData
/** @deprecated Use ProductListParams instead */
export type CatalogItemListParams = ProductListParams

// ============================================
// Quote Types
// ============================================

export type QuoteStatus = 'draft' | 'sent' | 'viewed' | 'accepted' | 'rejected' | 'expired' | 'converted'

export const QUOTE_STATUS_CONFIG: Record<
  QuoteStatus,
  {
    label: string
    color: string
    bgColor: string
  }
> = {
  draft: {
    label: 'Draft',
    color: 'text-muted-foreground',
    bgColor: 'bg-muted',
  },
  sent: {
    label: 'Sent',
    color: 'text-blue-700 dark:text-blue-400',
    bgColor: 'bg-blue-100 dark:bg-blue-900/30',
  },
  viewed: {
    label: 'Viewed',
    color: 'text-purple-700 dark:text-purple-400',
    bgColor: 'bg-purple-100 dark:bg-purple-900/30',
  },
  accepted: {
    label: 'Accepted',
    color: 'text-green-700 dark:text-green-400',
    bgColor: 'bg-green-100 dark:bg-green-900/30',
  },
  rejected: {
    label: 'Rejected',
    color: 'text-red-700 dark:text-red-400',
    bgColor: 'bg-red-100 dark:bg-red-900/30',
  },
  expired: {
    label: 'Expired',
    color: 'text-orange-700 dark:text-orange-400',
    bgColor: 'bg-orange-100 dark:bg-orange-900/30',
  },
  converted: {
    label: 'Converted',
    color: 'text-teal-700 dark:text-teal-400',
    bgColor: 'bg-teal-100 dark:bg-teal-900/30',
  },
}

// Invoice type for automotive transactions
export type InvoiceType = 'vehicle_sale' | 'service' | 'general'

// Line item type for automotive categorization (extended with part, sublet, discount)
export type LineItemType =
  | 'vehicle'
  | 'addon'
  | 'trade_in_allowance'
  | 'warranty'
  | 'service'
  | 'fee'
  | 'part'
  | 'sublet'
  | 'discount'

// Fulfillment status for parts sourced from other branches
export type FulfillmentStatus = 'available' | 'pending_transfer' | 'in_transit' | 'received' | 'fulfilled'

export interface QuoteLineItem {
  id: string
  productId?: string | null // Reference to Product (simple or dynamic)
  description: string
  quantity: number
  unitPrice: number
  discount: number
  taxRate: number
  total: number
  sortOrder: number
  itemType?: LineItemType // Automotive categorization (defaults to 'addon')
  originalQuantity?: number | null // User-entered quantity before configured package pattern (qty=1)
  primaryUnit?: string | null // Unit type from the product (e.g., "hour", "guard", "day")
  variableValues?: Record<string, unknown> | null // Variable values for dynamic products
  calculationBreakdown?: CalculatePriceResult | null // Full calculation breakdown for dynamic products
  product?: {
    id: string
    name: string
    sku: string | null
  } | null
  // Automotive extensions for parts and service
  partId?: string | null
  sourceBranchId?: string | null
  fulfillmentStatus?: FulfillmentStatus | null
  laborHours?: number | null
  laborRate?: number | null
  sourceBranch?: { id: string; name: string; code: string } | null
}

// Template branding embedded in quote response
// Re-exported from centralized branding types
export type { QuoteTemplateBranding } from '@/types/branding'
import type { QuoteTemplateBranding } from '@/types/branding'

// Template data embedded in quote response for preview
export interface QuoteTemplateEmbed {
  id: string
  name: string
  pdfLayout: 'standard' | 'modern' | 'minimal'
  branding: QuoteTemplateBranding
  defaultCurrency: string
  defaultTaxRate: number
}

export interface Quote {
  id: string
  quoteNumber: string
  status: QuoteStatus
  validUntil?: string | null
  subtotal: number
  taxAmount: number
  discount: number
  total: number
  currency: string
  terms?: string | null
  notes?: string | null
  sentAt?: string | null
  viewedAt?: string | null
  respondedAt?: string | null
  ownerId: string
  createdAt: string
  updatedAt: string
  // Price locking
  priceLocked?: boolean
  priceLockedAt?: string | null
  priceLockedBy?: string | null
  lastPriceChange?: string | null // P2.4: Track when prices were last modified
  // Response tracking
  rejectionReason?: string | null
  rejectionCategory?: RejectionCategory | null
  respondedByEmail?: string | null
  respondedByName?: string | null
  conversationId?: string | null
  // Invoice reference (when quote is converted to invoice)
  invoiceId?: string | null
  // Template for preview (from getById)
  templateId?: string | null
  template?: QuoteTemplateEmbed | null
  // Automotive extensions (optional - null for standard CRM quotes)
  type?: InvoiceType | null // Reuses InvoiceType: vehicle_sale | service | general
  vehicleId?: string | null
  branchId?: string | null
  vehicle?: {
    id: string
    stockNumber: string
    make: string
    model: string
    year: number
    variant?: string | null
    listPrice?: number | null
  } | null
  branch?: {
    id: string
    name: string
    code: string
    phone?: string | null
    email?: string | null
    supportEmail?: string | null
    billingEmail?: string | null
  } | null
  tenant?: {
    companyName: string | null
    name: string
    phone?: string | null
    supportEmail?: string | null
    billingEmail?: string | null
  } | null
  deal?: { id: string; name: string } | null
  company?: { id: string; name: string } | null
  contact?: { id: string; firstName: string; lastName: string; email: string | null } | null
  lineItems: QuoteLineItem[]
  comments?: QuoteComment[]
}

// Rejection categories for analytics and follow-up
export type RejectionCategory =
  | 'price_too_high'
  | 'timeline_doesnt_work'
  | 'chose_competitor'
  | 'project_cancelled'
  | 'scope_changed'
  | 'other'

export const REJECTION_CATEGORY_LABELS: Record<RejectionCategory, string> = {
  price_too_high: 'Price is too high',
  timeline_doesnt_work: "Timeline doesn't work",
  chose_competitor: 'Chose another vendor',
  project_cancelled: 'Project cancelled',
  scope_changed: 'Scope has changed',
  other: 'Other reason',
}

export interface QuoteComment {
  id: string
  quoteId: string
  authorEmail: string
  authorName: string | null
  content: string
  isInternal: boolean
  createdAt: string
}

// Extended quote with response tracking fields (returned by public endpoints)
export interface QuoteExtended extends Quote {
  rejectionReason: string | null
  rejectionCategory: RejectionCategory | null
  respondedByEmail: string | null
  respondedByName: string | null
  conversationId: string | null
  comments?: QuoteComment[]
}

// Public quote response input types
export interface PublicAcceptQuoteInput {
  message?: string
  respondentName?: string
}

export interface PublicRejectQuoteInput {
  category: RejectionCategory
  reason?: string
  respondentName?: string
}

export interface PublicCommentInput {
  content: string
  authorName?: string
}

export interface CreateQuoteLineItem {
  productId?: string // Reference to Product (simple or dynamic)
  description: string
  quantity?: number
  unitPrice: number
  discount?: number
  taxRate?: number
  sortOrder?: number
  itemType?: LineItemType // Automotive categorization
  variableValues?: Record<string, unknown> | null // Variable values for dynamic products
  calculationBreakdown?: CalculatePriceResult | null // Full calculation breakdown for dynamic products
  // Automotive extensions for parts and service
  partId?: string | null
  sourceBranchId?: string | null
  fulfillmentStatus?: FulfillmentStatus | null
  laborHours?: number | null
  laborRate?: number | null
}

export interface CreateQuoteData {
  dealId?: string
  companyId?: string
  contactId?: string
  validUntil?: string
  currency?: string
  terms?: string
  notes?: string
  lineItems?: CreateQuoteLineItem[]
  // Automotive extensions
  type?: InvoiceType // Reuses InvoiceType: vehicle_sale | service | general
  vehicleId?: string | null
  branchId?: string | null
}

export interface UpdateQuoteData extends Partial<CreateQuoteData> {
  status?: QuoteStatus
}

export interface QuoteListParams {
  page?: number
  limit?: number
  search?: string
  status?: QuoteStatus
  dealId?: string
  companyId?: string
  contactId?: string
  // Automotive filters
  type?: InvoiceType
  branchId?: string
  vehicleId?: string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

// ============================================
// Role Types
// ============================================

export interface Role {
  id: string
  name: string
  description?: string | null
  permissions: Record<string, string[]>
  isSystem: boolean
  createdAt: string
  updatedAt: string
}

export interface CreateRoleData {
  name: string
  description?: string
  permissions: Record<string, string[]>
}

export interface UpdateRoleData extends Partial<CreateRoleData> {}

// ============================================
// Tenant Member Types
// ============================================

export interface TenantMember {
  id: string
  user: User
  role: Role
  isOwner: boolean
  createdAt: string
}

// ============================================
// Dashboard Types
// ============================================

export interface DashboardCounts {
  contacts: number
  companies: number
  activeDeals: number
  pipelineValue: number
}

export interface DashboardTask {
  id: string
  subject: string
  description: string | null
  dueDate: string | null
  priority: Priority | null
  completedAt: string | null
  contact: {
    id: string
    firstName: string
    lastName: string
    email: string | null
  } | null
  owner: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
}

export interface DashboardDeal {
  id: string
  name: string
  value: number
  probability: number | null
  stage: {
    id: string
    name: string
    color: string
  } | null
  contact: {
    id: string
    firstName: string
    lastName: string
  } | null
  company: {
    id: string
    name: string
  } | null
}

export interface DashboardActivity {
  id: string
  type: ActivityType
  subject: string
  description: string | null
  createdAt: string
  owner: {
    id: string
    firstName: string
    lastName: string
  }
}

export interface DashboardPipelineStage {
  id: string
  name: string
  color: string
  order: number
  dealsCount: number
  totalValue: number
}

export interface DashboardPipeline {
  id: string
  name: string
  stages: DashboardPipelineStage[]
}

export interface DashboardData {
  counts: DashboardCounts
  tasks: DashboardTask[]
  topDeals: DashboardDeal[]
  recentActivity: DashboardActivity[]
  pipeline: DashboardPipeline | null
}

// ============================================
// Dashboard V2 Types (Action Queue)
// ============================================

export type ActionItemType = 'task' | 'inbox' | 'quote' | 'deal' | 'booking'
export type UrgencyTier = 'overdue' | 'today' | 'this_week'

export interface ActionItemMetadata {
  priority?: Priority | null
  channel?: string | null
  value?: number | null
  stage?: string | null
  duration?: number | null
  meetingLink?: string | null
  quoteNumber?: string | null
  contactName?: string | null
  companyName?: string | null
}

export interface ActionItem {
  id: string
  type: ActionItemType
  title: string
  subtitle: string | null
  urgencyTier: UrgencyTier
  urgencyLabel: string
  timestamp: string
  metadata: ActionItemMetadata
  href: string
}

export interface DashboardV2Summary {
  overdueCount: number
  todayCount: number
  meetingsToday: number
}

export interface PipelinePulse {
  closingThisMonth: number
  monthlyGoal: number | null
  goalProgress: number | null
  stalledDeals: number
  activeDeals: number
}

export interface DashboardV2Data {
  greeting: {
    name: string
    timeOfDay: 'morning' | 'afternoon' | 'evening'
  }
  summary: DashboardV2Summary
  actionItems: ActionItem[]
  pipelinePulse: PipelinePulse | null
}

// ============================================
// API Response Types
// ============================================

export interface ApiResponse<T> {
  success: boolean
  data: T
}

export interface ApiErrorResponse {
  success: false
  error: {
    code: string
    message: string
    details?: unknown
  }
}

export interface PaginatedResponse<T> {
  success: boolean
  data: T[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

// ============================================
// Promotion Types (Phase 1 Pricing Enhancements)
// ============================================

export type PromotionType = 'percentage' | 'fixed_amount'

export interface Promotion {
  id: string
  tenantId: string
  code: string
  name: string
  description?: string | null
  type: PromotionType
  value: number
  minPurchase?: number | null
  maxDiscount?: number | null
  startsAt: string
  endsAt?: string | null
  usageLimit?: number | null
  usageCount: number
  perCustomerLimit?: number | null
  productIds: string[]
  isActive: boolean
  createdBy: string
  createdAt: string
  updatedAt: string
}

export interface CreatePromotionData {
  code: string
  name: string
  description?: string | null
  type: PromotionType
  value: number
  minPurchase?: number | null
  maxDiscount?: number | null
  startsAt: string
  endsAt?: string | null
  usageLimit?: number | null
  perCustomerLimit?: number | null
  productIds?: string[]
  isActive?: boolean
}

export interface UpdatePromotionData extends Partial<CreatePromotionData> {}

export interface PromotionListParams {
  page?: number
  limit?: number
  search?: string
  isActive?: boolean
  type?: PromotionType
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export interface ValidatePromotionCodeInput {
  code: string
  contactId?: string
  productIds?: string[]
  subtotal: number
}

export type PromotionValidationErrorCode =
  | 'NOT_FOUND'
  | 'INACTIVE'
  | 'EXPIRED'
  | 'NOT_STARTED'
  | 'USAGE_LIMIT'
  | 'CUSTOMER_LIMIT'
  | 'MIN_PURCHASE'
  | 'PRODUCT_RESTRICTED'

export interface ValidatePromotionResult {
  valid: boolean
  promotion?: Promotion
  discountAmount?: number
  errorCode?: PromotionValidationErrorCode
  errorMessage?: string
}

export interface ApplyPromotionInput {
  code: string
  contactId?: string
  quoteId?: string
  invoiceId?: string
  bookingId?: string
  discountAmount: number
}

export interface PromotionUsage {
  id: string
  promotionId: string
  contactId?: string | null
  quoteId?: string | null
  invoiceId?: string | null
  bookingId?: string | null
  discountAmount: number
  usedAt: string
}

export interface UpdateQuantityTiersInput {
  tiers: QuantityTier[]
  mode?: QuantityTierMode
}

// Quantity tier applied during calculation
export interface QuantityTierApplied {
  tierIndex: number
  minQty: number
  maxQty: number | null
  unitPrice: number
  label?: string
  quantity: number
  amount: number
}

// ============================================
// Invoice Types (Phase 2A)
// ============================================

export type InvoiceStatus =
  | 'draft'
  | 'pending'
  | 'sent'
  | 'viewed'
  | 'paid'
  | 'partially_paid'
  | 'overdue'
  | 'cancelled'
  | 'written_off'

export type PaymentMethod = 'bank_transfer' | 'card' | 'cash' | 'payfast' | 'eft' | 'cheque' | 'other'

export type PaymentTransactionStatus = 'pending' | 'completed' | 'failed' | 'refunded'

export type InvoiceRecipientType = 'to' | 'cc' | 'bcc'

export interface InvoiceLineItem {
  id: string
  productId?: string | null
  description: string
  quantity: number
  unitPrice: number
  discount: number
  taxRate: number
  total: number
  sortOrder: number
  itemType?: LineItemType // Automotive categorization (defaults to 'addon')
  originalQuantity?: number | null
  primaryUnit?: string | null
  variableValues?: Record<string, unknown> | null
  calculationBreakdown?: CalculatePriceResult | null
  product?: {
    id: string
    name: string
    sku: string | null
  } | null
  // Automotive extensions for parts and service
  partId?: string | null
  sourceBranchId?: string | null
  fulfillmentStatus?: FulfillmentStatus | null
  laborHours?: number | null
  laborRate?: number | null
  sourceBranch?: { id: string; name: string; code: string } | null
}

export interface InvoiceRecipient {
  id: string
  email: string
  type: InvoiceRecipientType
  viewedAt?: string | null
  viewCount: number
  lastViewedAt?: string | null
}

export interface PaymentTransaction {
  id: string
  invoiceId?: string | null
  bookingId?: string | null
  amount: number
  currency: string
  paymentMethod: PaymentMethod
  reference?: string | null
  status: PaymentTransactionStatus
  paidAt: string
  notes?: string | null
  externalId?: string | null
  recordedBy: string
  createdAt: string
  updatedAt: string
}

export interface Invoice {
  id: string
  tenantId: string
  invoiceNumber: string
  // Source references
  quoteId?: string | null
  bookingId?: string | null
  dealId?: string | null
  // Customer
  companyId?: string | null
  contactId?: string | null
  company?: { id: string; name: string } | null
  contact?: {
    id: string
    firstName: string
    lastName: string
    email?: string | null
  } | null
  deal?: { id: string; name: string } | null
  quote?: { id: string; quoteNumber: string } | null
  // R.12 commercial chain (NSA fork) — source quote + the Job created on payment
  sourceQuote?: { id: string; quoteNumber: string } | null
  createdJob?: { id: string; name: string; stageName: string } | null
  // Automotive extensions (optional - null for standard CRM invoices)
  type?: InvoiceType | null
  vehicleId?: string | null
  branchId?: string | null
  repairOrderId?: string | null // Link to service RO
  mileageIn?: number | null // Vehicle mileage at service check-in
  mileageOut?: number | null // Vehicle mileage at service completion
  technicianId?: string | null // Primary technician (for service invoices)
  vehicle?: {
    id: string
    stockNumber: string
    make: string
    model: string
    year: number
    variant?: string | null
  } | null
  branch?: {
    id: string
    name: string
    code: string
    phone?: string | null
    email?: string | null
    supportEmail?: string | null
    billingEmail?: string | null
  } | null
  // Tenant for public responses (vendor contact info)
  tenant?: {
    companyName: string | null
    name: string
    phone?: string | null
    supportEmail?: string | null
    billingEmail?: string | null
  } | null
  // Billing details
  billingName: string
  billingEmail: string
  billingAddress?: string | null
  // Status
  status: InvoiceStatus
  // Dates
  issueDate: string
  dueDate: string
  paidAt?: string | null
  sentAt?: string | null
  viewedAt?: string | null
  finalizedAt?: string | null
  // Amounts
  subtotal: number
  taxAmount: number
  discount: number
  total: number
  currency: string
  amountPaid: number
  amountDue: number
  // Promotion
  promotionId?: string | null
  promotionCode?: string | null
  promotionDiscount?: number | null
  // Content
  notes?: string | null
  internalNotes?: string | null
  terms?: string | null
  paymentInstructions?: string | null
  // Public access
  publicToken?: string | null
  publicTokenExpiresAt?: string | null
  // PDF
  pdfKey?: string | null
  pdfGeneratedAt?: string | null
  // Overdue tracking
  lastReminderSentAt?: string | null
  reminderCount: number
  // Line items and payments
  lineItems: InvoiceLineItem[]
  recipients?: InvoiceRecipient[]
  payments?: PaymentTransaction[]
  // Payment gateway availability (public invoices)
  paymentAvailable?: boolean
  paymentProvider?: 'payfast' | 'native'
  // Audit
  ownerId: string
  owner?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  createdBy: string
  createdAt: string
  updatedAt: string
}

export interface CreateInvoiceLineItem {
  productId?: string
  description: string
  quantity?: number
  unitPrice: number
  discount?: number
  taxRate?: number
  sortOrder?: number
  itemType?: LineItemType // Automotive categorization
  variableValues?: Record<string, unknown> | null
  calculationBreakdown?: CalculatePriceResult | null
  // Automotive extensions for parts and service
  partId?: string | null
  sourceBranchId?: string | null
  fulfillmentStatus?: FulfillmentStatus | null
  laborHours?: number | null
  laborRate?: number | null
}

export interface CreateInvoiceData {
  companyId?: string
  contactId?: string
  dealId?: string
  billingName?: string
  billingEmail?: string
  billingAddress?: string
  issueDate?: string
  dueDate?: string
  currency?: string
  notes?: string
  internalNotes?: string
  terms?: string
  paymentInstructions?: string
  // Automotive extensions
  type?: InvoiceType
  vehicleId?: string | null
  branchId?: string | null
  repairOrderId?: string | null
  mileageIn?: number | null
  mileageOut?: number | null
  technicianId?: string | null
  lineItems: CreateInvoiceLineItem[]
}

export interface UpdateInvoiceData extends Partial<Omit<CreateInvoiceData, 'lineItems'>> {
  lineItems?: CreateInvoiceLineItem[]
}

export interface InvoiceListParams {
  page?: number
  limit?: number
  search?: string
  status?: InvoiceStatus
  companyId?: string
  contactId?: string
  dealId?: string
  quoteId?: string
  overdue?: boolean
  // Automotive filters
  type?: InvoiceType
  branchId?: string
  vehicleId?: string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export interface RecordPaymentData {
  amount: number
  paymentMethod: PaymentMethod
  reference?: string
  paidAt?: string
  notes?: string
}

export interface SendInvoiceOptions {
  to?: string[]
  cc?: string[]
  bcc?: string[]
  greeting?: string
  message?: string
  signoff?: string
  subject?: string
  includePublicLink?: boolean
  linkExpiresInDays?: number
}

export interface SendInvoiceResult {
  invoice: Invoice
  emailSent: boolean
  publicUrl?: string
}

export interface ConvertQuoteToInvoiceResult {
  invoiceId: string
  invoiceNumber: string
}

// ============================================
// Tenant Billing Settings Types (Phase 2A)
// ============================================

export type InvoiceNumberFormat = 'prefix_year_seq' | 'prefix_seq' | 'year_seq' | 'seq_only'

export interface TenantBillingSettings {
  id: string
  tenantId: string
  // Legal/Tax
  vatNumber?: string | null
  companyRegistration?: string | null
  taxExempt: boolean
  defaultTaxRate: number
  // Bank details
  bankName?: string | null
  bankAccountName?: string | null
  bankAccountNumber?: string | null
  bankBranchCode?: string | null
  bankSwiftCode?: string | null
  // Invoice defaults
  defaultPaymentTermsDays: number
  defaultInvoiceNotes?: string | null
  defaultPaymentInstructions?: string | null
  // Numbering
  invoiceNumberPrefix: string
  invoiceNumberFormat: InvoiceNumberFormat
  invoiceNumberPadding: number
  nextInvoiceSequence: number
  // Overdue settings
  overdueReminderEnabled: boolean
  overdueReminderDays: number[]
  // Timestamps
  createdAt: string
  updatedAt: string
}

export interface UpdateTenantBillingSettingsData {
  vatNumber?: string | null
  companyRegistration?: string | null
  taxExempt?: boolean
  bankName?: string | null
  bankAccountName?: string | null
  bankAccountNumber?: string | null
  bankBranchCode?: string | null
  bankSwiftCode?: string | null
  defaultPaymentTermsDays?: number
  defaultInvoiceNotes?: string | null
  defaultPaymentInstructions?: string | null
  invoiceNumberPrefix?: string
  invoiceNumberFormat?: InvoiceNumberFormat
  invoiceNumberPadding?: number
  overdueReminderEnabled?: boolean
  overdueReminderDays?: number[]
}

// ============================================
// Invoice Status Configuration
// ============================================

export const INVOICE_STATUS_CONFIG: Record<
  InvoiceStatus,
  {
    label: string
    color: string
    bgColor: string
  }
> = {
  draft: {
    label: 'Draft',
    color: 'text-muted-foreground',
    bgColor: 'bg-muted',
  },
  pending: {
    label: 'Pending',
    color: 'text-yellow-700 dark:text-yellow-400',
    bgColor: 'bg-yellow-100 dark:bg-yellow-900/30',
  },
  sent: {
    label: 'Sent',
    color: 'text-blue-700 dark:text-blue-400',
    bgColor: 'bg-blue-100 dark:bg-blue-900/30',
  },
  viewed: {
    label: 'Viewed',
    color: 'text-purple-700 dark:text-purple-400',
    bgColor: 'bg-purple-100 dark:bg-purple-900/30',
  },
  paid: {
    label: 'Paid',
    color: 'text-green-700 dark:text-green-400',
    bgColor: 'bg-green-100 dark:bg-green-900/30',
  },
  partially_paid: {
    label: 'Partially Paid',
    color: 'text-teal-700 dark:text-teal-400',
    bgColor: 'bg-teal-100 dark:bg-teal-900/30',
  },
  overdue: {
    label: 'Overdue',
    color: 'text-red-700 dark:text-red-400',
    bgColor: 'bg-red-100 dark:bg-red-900/30',
  },
  cancelled: {
    label: 'Cancelled',
    color: 'text-gray-700 dark:text-gray-400',
    bgColor: 'bg-gray-100 dark:bg-gray-900/30',
  },
  written_off: {
    label: 'Written Off',
    color: 'text-gray-500 dark:text-gray-500',
    bgColor: 'bg-gray-50 dark:bg-gray-900/20',
  },
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  bank_transfer: 'Bank Transfer',
  card: 'Card',
  cash: 'Cash',
  payfast: 'PayFast',
  eft: 'EFT',
  cheque: 'Cheque',
  other: 'Other',
}

// ============================================
// Automotive Invoice Configuration
// ============================================

export const INVOICE_TYPE_CONFIG: Record<
  InvoiceType,
  {
    label: string
    color: string
    bgColor: string
    description: string
  }
> = {
  vehicle_sale: {
    label: 'Vehicle Sale',
    color: 'text-blue-700 dark:text-blue-400',
    bgColor: 'bg-blue-100 dark:bg-blue-900/30',
    description: 'Complete vehicle transaction',
  },
  service: {
    label: 'Service',
    color: 'text-orange-700 dark:text-orange-400',
    bgColor: 'bg-orange-100 dark:bg-orange-900/30',
    description: 'Workshop repair/maintenance',
  },
  general: {
    label: 'General',
    color: 'text-gray-700 dark:text-gray-400',
    bgColor: 'bg-gray-100 dark:bg-gray-900/30',
    description: 'Standard invoice',
  },
}

export const LINE_ITEM_TYPE_CONFIG: Record<
  LineItemType,
  {
    label: string
    icon: string // Icon name from lucide-react
    color: string
  }
> = {
  vehicle: {
    label: 'Vehicle',
    icon: 'Car',
    color: 'text-blue-600',
  },
  addon: {
    label: 'Add-on',
    icon: 'Sparkles',
    color: 'text-purple-600',
  },
  trade_in_allowance: {
    label: 'Trade-In',
    icon: 'ArrowLeftRight',
    color: 'text-green-600',
  },
  warranty: {
    label: 'Warranty',
    icon: 'ShieldCheck',
    color: 'text-teal-600',
  },
  service: {
    label: 'Service',
    icon: 'Wrench',
    color: 'text-orange-600',
  },
  fee: {
    label: 'Fee',
    icon: 'FileText',
    color: 'text-gray-600',
  },
  part: {
    label: 'Part',
    icon: 'Package',
    color: 'text-indigo-600',
  },
  sublet: {
    label: 'Sublet',
    icon: 'Users',
    color: 'text-pink-600',
  },
  discount: {
    label: 'Discount',
    icon: 'Percent',
    color: 'text-red-600',
  },
}

export const FULFILLMENT_STATUS_CONFIG: Record<
  FulfillmentStatus,
  {
    label: string
    color: string
    bgColor: string
  }
> = {
  available: {
    label: 'Available',
    color: 'text-green-700 dark:text-green-400',
    bgColor: 'bg-green-100 dark:bg-green-900/30',
  },
  pending_transfer: {
    label: 'Pending Transfer',
    color: 'text-yellow-700 dark:text-yellow-400',
    bgColor: 'bg-yellow-100 dark:bg-yellow-900/30',
  },
  in_transit: {
    label: 'In Transit',
    color: 'text-blue-700 dark:text-blue-400',
    bgColor: 'bg-blue-100 dark:bg-blue-900/30',
  },
  received: {
    label: 'Received',
    color: 'text-purple-700 dark:text-purple-400',
    bgColor: 'bg-purple-100 dark:bg-purple-900/30',
  },
  fulfilled: {
    label: 'Fulfilled',
    color: 'text-green-700 dark:text-green-400',
    bgColor: 'bg-green-100 dark:bg-green-900/30',
  },
}
