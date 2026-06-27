/**
 * Marketing Hub Types
 * Type definitions for the Marketing Hub module
 */

// ============================================
// Research Agents Types
// ============================================

export type InsightType =
  | 'stale_inventory'
  | 'price_adjustment'
  | 'service_reminder'
  | 'lease_expiry'
  | 'trade_in_opportunity'
  | 'cross_sell'
  | 'market_trend'
  | 'competitive_insight'

export type InsightPriority = 'low' | 'medium' | 'high' | 'critical'
export type InsightStatus = 'new' | 'reviewed' | 'actioned' | 'dismissed' | 'expired'
export type TargetType = 'vehicle' | 'contact' | 'market'

export interface AgentMetadata {
  id: string
  name: string
  description: string
  supportedInsightTypes: InsightType[]
}

export type AgentRunStatus = 'pending' | 'running' | 'completed' | 'failed'

export interface AgentRun {
  id: string
  runId: string
  agentId: string
  agentName: string
  tenantId: string
  branchId: string | null
  userId: string | null
  status: AgentRunStatus
  insightsGenerated: number
  itemsAnalyzed: number
  duration: number | null
  error: string | null
  metadata: Record<string, unknown>
  createdAt: string
  completedAt: string | null
}

export interface ResearchStats {
  totalRuns: number
  totalInsights: number
  byAgent: Record<string, { runs: number; insights: number }>
  lastRunAt: string | null
}

// ============================================
// Insights Types
// ============================================

export interface DataPoint {
  label: string
  value: number | string
  unit?: string
  trend?: 'up' | 'down' | 'stable'
}

export interface SuggestedAction {
  type: string
  parameters: Record<string, unknown>
}

export interface Insight {
  id: string
  tenantId: string
  branchId: string | null
  type: InsightType
  priority: InsightPriority
  status: InsightStatus
  targetType: TargetType
  targetId: string | null
  title: string
  description: string
  reasoning: string | null
  confidence: number
  suggestedAction: SuggestedAction | null
  sourceAgentId: string
  sourceRunId: string | null
  dataPoints: DataPoint[]
  priorityScore?: number
  createdAt: string
  reviewedAt: string | null
  reviewedBy: string | null
  actionedAt: string | null
  expiresAt: string | null
}

export interface InsightFilter {
  type?: InsightType
  priority?: InsightPriority
  status?: InsightStatus
  targetType?: TargetType
  targetId?: string
  sourceAgentId?: string
  createdAfter?: string
  createdBefore?: string
  limit?: number
  offset?: number
}

export interface InsightStats {
  total: number
  byStatus: Record<InsightStatus, number>
  byPriority: Record<InsightPriority, number>
  byType: Record<InsightType, number>
}

// ============================================
// Promotions Types
// ============================================

export type OfferType =
  | 'percentage_discount'
  | 'fixed_discount'
  | 'trade_in_bonus'
  | 'finance_special'
  | 'service_package'
  | 'accessory_bundle'
  | 'cash_back'
  | 'loyalty_reward'

export type PromotionStatus = 'draft' | 'pending_approval' | 'approved' | 'active' | 'paused' | 'expired' | 'rejected'

export interface OfferDetails {
  type: OfferType
  value: number
  description: string
  terms: string
  restrictions?: string[]
  minimumPurchase?: number
  maximumDiscount?: number
  applicableVehicleIds?: string[]
  applicableCategories?: string[]
  combinableWith?: string[]
  excludesWith?: string[]
}

export interface TargetingCriteria {
  vehicleTypes?: string[]
  priceRange?: { min?: number; max?: number }
  customerSegments?: string[]
  demographics?: {
    ageRange?: { min?: number; max?: number }
    locations?: string[]
  }
  behaviors?: {
    hasVisitedRecently?: boolean
    hasTradeIn?: boolean
    needsFinancing?: boolean
  }
}

export interface Promotion {
  id: string
  tenantId: string
  branchId: string | null
  name: string
  description?: string
  type: OfferType
  status: PromotionStatus
  targetAudience: TargetingCriteria
  targetVehicles: Record<string, unknown> | null
  targetContacts: Record<string, unknown> | null
  discountType: string | null
  discountValue: number | null
  discountPercent: number | null
  minPurchase: number | null
  maxDiscount: number | null
  validFrom: string
  validUntil: string
  termsConditions: string | null
  redemptionLimit: number | null
  redemptionCount: number
  requiresApproval: boolean
  createdBy: string
  approvedBy: string | null
  approvedAt: string | null
  sourceInsightId: string | null
  sourceInsight?: { id: string; type: string; title: string } | null
  creator?: { id: string; firstName: string; lastName: string; email: string } | null
  approver?: { id: string; firstName: string; lastName: string; email: string } | null
  createdAt: string
  updatedAt: string
}

export interface CreatePromotionInput {
  name: string
  branchId?: string
  description?: string
  offerDetails: OfferDetails
  targeting?: TargetingCriteria
  validFrom: string
  validUntil: string
  maxRedemptions?: number
  priority?: number
  autoApprove?: boolean
}

export interface PromotionFilter {
  branchId?: string
  status?: PromotionStatus
  offerType?: OfferType
  active?: 'true' | 'false'
  page?: number
  limit?: number
  sortBy?: 'createdAt' | 'validFrom' | 'validUntil' | 'priority' | 'name'
  sortOrder?: 'asc' | 'desc'
}

// ============================================
// Inquiries Types
// ============================================

export type InquirySource =
  | 'website_form'
  | 'facebook_leads'
  | 'autotrader'
  | 'cars_coza'
  | 'email'
  | 'whatsapp'
  | 'phone'
  | 'walk_in'
  | 'referral'
  | 'other'

export type InquiryChannel = 'email' | 'sms' | 'whatsapp' | 'phone' | 'web' | 'social'

export type InquiryIntent =
  | 'purchase_inquiry'
  | 'trade_in_inquiry'
  | 'finance_inquiry'
  | 'test_drive_request'
  | 'price_inquiry'
  | 'availability_inquiry'
  | 'service_inquiry'
  | 'parts_inquiry'
  | 'complaint'
  | 'general_inquiry'

export type InquiryStatus =
  | 'new'
  | 'classifying'
  | 'classified'
  | 'routing'
  | 'assigned'
  | 'in_progress'
  | 'responded'
  | 'converted'
  | 'closed'
  | 'spam'

export type Sentiment = 'positive' | 'neutral' | 'negative'
export type Urgency = 'low' | 'medium' | 'high' | 'critical'

export interface ClassificationResult {
  intent: InquiryIntent
  sentiment: Sentiment
  urgency: Urgency
  confidence: number
  keywords?: string[]
  vehicleInterest?: {
    make?: string
    model?: string
    year?: number
    stockNumber?: string
  }
  suggestedResponseType?: 'acknowledgment' | 'detailed' | 'escalation'
}

export interface InquiryContact {
  firstName?: string
  lastName?: string
  email?: string
  phone?: string
  preferredContact?: InquiryChannel
}

export interface Inquiry {
  id: string
  tenantId: string
  branchId: string | null
  source: InquirySource
  channel: InquiryChannel
  sourceId: string | null
  status: InquiryStatus
  contactId: string | null
  contactEmail: string | null
  contactPhone: string | null
  contactName: string | null
  vehicleId: string | null
  subject: string | null
  message: string
  intent: InquiryIntent | null
  intentConfidence: number | null
  sentiment: Sentiment | null
  urgency: Urgency | null
  classificationModel: string | null
  classificationReasoning: string | null
  assignedTo: string | null
  dealId: string | null
  rawData: unknown
  resolutionNotes?: string | null
  createdAt: string
  assignedAt: string | null
  resolvedAt: string | null
  convertedAt: string | null
  updatedAt: string
  contact?: { id: string; firstName: string; lastName: string; email: string | null } | null
  vehicle?: { id: string; make: string | null; model: string | null; year: number | null } | null
  assignee?: { id: string; firstName: string; lastName: string } | null
  deal?: { id: string; name: string } | null
  branch?: { id: string; name: string } | null
}

export interface InquiryFilter {
  source?: InquirySource
  channel?: InquiryChannel
  status?: InquiryStatus
  intent?: InquiryIntent
  urgency?: Urgency
  assignedToId?: string
  unassigned?: boolean
  vehicleId?: string
  contactId?: string
  createdAfter?: string
  createdBefore?: string
  search?: string
  limit?: number
  offset?: number
}

export interface InquiryStats {
  total: number
  byStatus: Record<InquiryStatus, number>
  bySource: Record<InquirySource, number>
  byUrgency: Record<Urgency, number>
  responseMetrics: {
    averageResponseMinutes: number
    respondedWithin1Hour: number
    respondedWithin24Hours: number
  }
  conversionRate: number
}

export interface ApprovalItem {
  id: string
  inquiryId: string
  responseType: string
  subject: string
  body: string
  status: 'pending' | 'approved' | 'rejected'
  createdAt: string
  inquiry?: Inquiry
}

export interface ApprovalStats {
  pendingCount: number
  pendingByType: Record<string, number>
  avgTimeInQueue: number
}

// ============================================
// Analytics Types
// ============================================

export type Granularity = 'hour' | 'day' | 'week' | 'month' | 'quarter' | 'year'

export type Dimension =
  | 'branch'
  | 'campaign'
  | 'source'
  | 'channel'
  | 'intent'
  | 'urgency'
  | 'sales_rep'
  | 'vehicle_make'
  | 'offer_type'

export interface DateRange {
  start: string
  end: string
}

export interface CampaignAnalyticsMetrics {
  campaigns_sent: number
  emails_delivered: number
  emails_opened: number
  open_rate: number
  links_clicked: number
  click_rate: number
  unsubscribes: number
  bounces: number
  complaints: number
}

export interface InquiryAnalyticsMetrics {
  inquiries_received: number
  inquiries_classified: number
  inquiries_assigned: number
  inquiries_responded: number
  inquiries_converted: number
  inquiries_closed: number
  avg_response_time: number
  first_response_time: number
  response_rate: number
}

export interface InsightAnalyticsMetrics {
  insightsGenerated: number
  insightsActioned: number
  insightsDismissed: number
  avgConfidence: number
  byType: Record<string, number>
}

export interface AIUsageMetrics {
  ai_classifications: number
  ai_responses_generated: number
  ai_responses_approved: number
  ai_cost: number
  approvalRate: number
}

export interface FunnelStage {
  stage: string
  count: number
  conversionRate: number
  dropoffRate: number
}

export interface FunnelAnalysis {
  funnel: FunnelStage[]
  overallConversionRate: number
  bottleneckStage: string | null
}

export interface ROIMetrics {
  totalInvestment: number
  totalRevenue: number
  roi: number
  costPerLead: number
  costPerConversion: number
}

export interface ChannelROI {
  channel: string
  investment: number
  revenue: number
  roi: number
  costPerLead: number
  leads: number
  deals: number
}

export interface SalesRepPerformance {
  repId: string
  repName: string
  inquiriesHandled: number
  conversionRate: number
  avgResponseTime: number
  avgDealValue: number
}

export interface ExecutiveDashboard {
  kpis: {
    totalInquiries: number
    conversionRate: number
    totalRevenue: number
    roi: number
  }
  trends: Array<{ period: string; value: number }>
  topPerformers: Array<{ name: string; value: number }>
}

export interface Recommendation {
  id: string
  category: string
  title: string
  description: string
  expectedImpact: number
  priority: 'high' | 'medium' | 'low'
  action: {
    type: string
    parameters: Record<string, unknown>
  }
}

// ============================================
// Reports Types
// ============================================

export interface ReportSection {
  id: string
  title: string
  type: 'kpi' | 'chart' | 'table' | 'funnel' | 'text'
  metrics?: string[]
  dimensions?: string[]
  config?: Record<string, unknown>
}

export interface ReportTemplate {
  id: string
  name: string
  description: string
  sections: ReportSection[]
  schedulable: boolean
}

export interface GeneratedReport {
  reportId: string
  templateId: string
  generatedAt: string
  status: 'pending' | 'processing' | 'ready' | 'expired'
  data?: Record<string, unknown>
  downloadUrl?: string
}

export interface ReportSchedule {
  scheduleId: string
  templateId: string
  frequency: 'daily' | 'weekly' | 'monthly'
  dayOfWeek?: number
  dayOfMonth?: number
  hour: number
  timezone: string
  recipients: string[]
  isActive: boolean
  nextRun: string
}

export interface CreateScheduleInput {
  templateId: string
  frequency: 'daily' | 'weekly' | 'monthly'
  dayOfWeek?: number
  dayOfMonth?: number
  hour: number
  timezone: string
  recipients: string[]
}

// ============================================
// Market Intelligence Types
// ============================================

export type MarketSource = 'autotrader' | 'cars_co_za' | 'facebook_marketplace' | 'gumtree' | 'other'
export type PricePosition = 'below' | 'average' | 'above'

export interface MarketListing {
  id: string
  source: MarketSource
  sourceUrl: string
  make: string
  model: string
  variant: string | null
  year: number
  price: number
  mileage: number | null
  transmission: string | null
  fuelType: string | null
  bodyType: string | null
  color: string | null
  condition: string | null
  sellerType: 'dealer' | 'private'
  sellerName: string | null
  location: string | null
  imageUrl: string | null
  listingDate: string | null
  scrapedAt: string
}

export interface MatchedListing {
  listing: MarketListing
  relevanceScore: number
  adjustments: string[]
  priceDifference: number
}

export interface VehicleMarketComparison {
  id: string
  vehicleId: string
  vehiclePrice: number
  marketAverage: number
  marketMedian: number
  marketLow: number
  marketHigh: number
  listingsCount: number
  priceDeviation: number
  pricePosition: PricePosition
  matchedListings: MatchedListing[]
  aiAnalysis: string | null
  aiRecommendation: string | null
  suggestedPrice: number | null
  aiConfidence: number | null
  comparedAt: string
  validUntil: string
}

export interface MarketStats {
  totalComparisons: number
  totalListings: number
  avgPriceDeviation: number
  vehiclesAboveMarket: number
  vehiclesBelowMarket: number
  vehiclesAtMarket: number
  lastScanAt: string | null
}

// ============================================
// API Response Types
// ============================================

export interface PaginationMeta {
  total: number
  page: number
  limit: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

export interface ApiResponse<T> {
  success: boolean
  data: T
}

export interface PaginatedApiResponse<T> {
  success: boolean
  data: T[]
  meta: PaginationMeta
}

// ============================================
// Marketing Workflow Types
// ============================================

/**
 * Node types available in the workflow builder.
 */
export type WorkflowNodeType =
  | 'trigger'
  | 'email'
  | 'sms'
  | 'whatsapp'
  | 'condition'
  | 'ab_split'
  | 'wait'
  | 'ai_generate'
  | 'crm_action'
  | 'webhook'
  | 'loop'
  | 'merge'
  | 'end'

/**
 * Trigger types that can start a workflow.
 */
export type TriggerType = 'manual' | 'schedule' | 'insight' | 'event' | 'audience' | 'webhook'

export type MarketingWorkflowStatus = 'draft' | 'scheduled' | 'active' | 'paused' | 'completed' | 'failed' | 'archived'

export type MarketingWorkflowType = 'campaign' | 'automation' | 'sequence' | 'nurture' | 'triggered' | 'insight_action'

export type WorkflowExecutionStatus = 'pending' | 'running' | 'waiting_approval' | 'completed' | 'failed' | 'cancelled'

/**
 * Condition configuration for branching.
 */
export interface ConditionConfig {
  logic: 'AND' | 'OR'
  rules: Array<{
    field: string
    operator: string
    value?: string | number | boolean | string[]
  }>
}

/**
 * A single node in the workflow graph.
 */
export interface WorkflowNode {
  id: string
  type: WorkflowNodeType
  label?: string
  description?: string
  config: Record<string, unknown>
  position?: { x: number; y: number }
  onError?: 'stop' | 'continue' | 'error_branch'
  retryCount?: number
  retryDelayMs?: number
}

/**
 * An edge connecting two nodes.
 */
export interface WorkflowEdge {
  id: string
  source: string
  target: string
  sourceHandle?: string
  label?: string
}

/**
 * Marketing workflow entity.
 */
export interface MarketingWorkflow {
  id: string
  tenantId: string
  branchId: string | null
  name: string
  description: string | null
  status: MarketingWorkflowStatus
  workflowType: MarketingWorkflowType
  version: number
  nodes: WorkflowNode[]
  edges: WorkflowEdge[]
  triggerType: TriggerType
  triggerConfig: Record<string, unknown> | null
  cronExpression: string | null
  timezone: string | null
  nextRunAt: string | null
  sourceInsightId: string | null
  sourcePromotionId: string | null
  audienceType: string | null
  audienceConfig: Record<string, unknown> | null
  estimatedReach: number | null
  primaryEntity: string | null
  entityId: string | null
  contextVariables: Record<string, unknown> | null
  primaryGoal: string | null
  targetValue: number | null
  runCount: number
  lastRunAt: string | null
  lastRunStatus: string | null
  createdBy: string | null
  createdAt: string
  updatedAt: string
  // Relations
  sourceInsight?: { id: string; title: string; type: string } | null
  sourcePromotion?: { id: string; name: string; type: string } | null
  createdByUser?: { id: string; firstName: string; lastName: string } | null
  _count?: { executions: number }
}

/**
 * Workflow execution result.
 */
export interface NodeExecutionResult {
  nodeId: string
  nodeType: WorkflowNodeType
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped'
  startedAt?: string
  completedAt?: string
  durationMs?: number
  output?: unknown
  error?: string
  conditionMet?: boolean
  selectedVariant?: string
  recipientCount?: number
  sentCount?: number
  failedCount?: number
}

/**
 * Workflow execution record.
 */
export interface MarketingWorkflowExecution {
  id: string
  workflowId: string
  tenantId: string
  status: WorkflowExecutionStatus
  triggerType?: string
  executionPath: string[]
  currentNodeId: string | null
  nodeResults: NodeExecutionResult[]
  startedAt: string | null
  completedAt: string | null
  durationMs: number | null
  recipientCount: number | null
  contactsProcessed?: number
  successCount: number | null
  failureCount: number | null
  finalOutput: unknown
  error: string | null
  triggerData: Record<string, unknown> | null
  triggeredBy: string | null
  createdAt: string
  // Relations
  workflow?: { id: string; name: string; workflowType: MarketingWorkflowType }
}

/**
 * Input for creating a workflow.
 */
export interface CreateWorkflowInput {
  name: string
  description?: string
  workflowType?: MarketingWorkflowType
  triggerType: TriggerType
  triggerConfig?: Record<string, unknown>
  branchId?: string
  sourceInsightId?: string
  sourcePromotionId?: string
  audienceType?: string
  audienceConfig?: Record<string, unknown>
  primaryEntity?: string
  entityId?: string
  contextVariables?: Record<string, unknown>
  nodes?: WorkflowNode[]
  edges?: WorkflowEdge[]
}

/**
 * Input for updating a workflow.
 */
export interface UpdateWorkflowInput {
  name?: string
  description?: string | null
  status?: MarketingWorkflowStatus
  triggerType?: TriggerType
  triggerConfig?: Record<string, unknown> | null
  cronExpression?: string | null
  timezone?: string
  audienceType?: string | null
  audienceConfig?: Record<string, unknown> | null
  primaryGoal?: string | null
  targetValue?: number | null
  nodes?: WorkflowNode[]
  edges?: WorkflowEdge[]
}

/**
 * Parameters for listing workflows.
 */
export interface WorkflowListParams {
  status?: MarketingWorkflowStatus
  type?: MarketingWorkflowType
  workflowType?: string
  branchId?: string
  search?: string
  page?: number
  limit?: number
}

/**
 * Parameters for listing executions.
 */
export interface ExecutionListParams {
  workflowId?: string
  status?: WorkflowExecutionStatus
  page?: number
  limit?: number
}
