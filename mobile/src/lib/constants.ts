// API Configuration
export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000'
export const WS_URL = process.env.EXPO_PUBLIC_WS_URL || 'ws://localhost:4000'

// Debug: log API URL on startup
console.log('[API] Using API_URL:', API_URL)

// Storage Keys
export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'zorah_access_token',
  REFRESH_TOKEN: 'zorah_refresh_token',
  TENANT_ID: 'zorah_tenant_id',
  USER_ID: 'zorah_user_id',
  BIOMETRIC_ENABLED: 'zorah_biometric_enabled',
} as const

// Query Keys
export const QUERY_KEYS = {
  auth: {
    me: ['auth', 'me'],
  },
  contacts: {
    all: ['contacts'],
    list: (params?: Record<string, unknown>) => ['contacts', 'list', params],
    detail: (id: string) => ['contacts', 'detail', id],
  },
  deals: {
    all: ['deals'],
    list: (params?: Record<string, unknown>) => ['deals', 'list', params],
    detail: (id: string) => ['deals', 'detail', id],
  },
  inbox: {
    all: ['inbox'],
    conversations: (params?: Record<string, unknown>) => ['inbox', 'conversations', params],
    conversation: (id: string) => ['inbox', 'conversation', id],
    messages: (conversationId: string) => ['inbox', 'messages', conversationId],
  },
  activities: {
    all: ['activities'],
    list: (params?: Record<string, unknown>) => ['activities', 'list', params],
    detail: (id: string) => ['activities', 'detail', id],
  },
  testDrives: {
    all: ['test-drives'],
    list: (params?: Record<string, unknown>) => ['test-drives', 'list', params],
    detail: (id: string) => ['test-drives', 'detail', id],
  },
  tradeIns: {
    all: ['trade-ins'],
    list: (params?: Record<string, unknown>) => ['trade-ins', 'list', params],
    detail: (id: string) => ['trade-ins', 'detail', id],
  },
  notifications: {
    all: ['notifications'],
    list: () => ['notifications', 'list'],
    unreadCount: () => ['notifications', 'unread-count'],
  },
  dashboard: {
    all: ['dashboard'],
    summary: () => ['dashboard', 'summary'],
  },
} as const

// Lead Score Thresholds
export const LEAD_SCORE_THRESHOLDS = {
  HOT: 80,
  WARM: 50,
  COLD: 0,
} as const

// Conversation Status
export const CONVERSATION_STATUS = {
  PENDING: 'pending',
  OPEN: 'open',
  CLOSED: 'closed',
  ARCHIVED: 'archived',
} as const

// Activity Types
export const ACTIVITY_TYPES = {
  TASK: 'task',
  NOTE: 'note',
  CALL: 'call',
  MEETING: 'meeting',
  EMAIL: 'email',
} as const

// Test Drive Status
export const TEST_DRIVE_STATUS = {
  SCHEDULED: 'scheduled',
  STARTED: 'started',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
  NO_SHOW: 'no_show',
} as const

// Trade-In Status
export const TRADE_IN_STATUS = {
  PENDING: 'pending',
  APPRAISED: 'appraised',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  CONVERTED: 'converted',
} as const
