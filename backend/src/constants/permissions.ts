/**
 * All available resources in the system
 */
export const RESOURCES = {
  CONTACTS: 'contacts',
  COMPANIES: 'companies',
  DEALS: 'deals',
  ACTIVITIES: 'activities',
  PRODUCTS: 'products',
  QUOTES: 'quotes',
  SEQUENCES: 'sequences',
  AUTOMATIONS: 'automations',
  KNOWLEDGE: 'knowledge',
  AGENTS: 'agents',
  CALLS: 'calls',
  INBOX: 'inbox',
  REPORTS: 'reports',
  DATA: 'data', // Custom tables
  USERS: 'users',
  ROLES: 'roles',
  SETTINGS: 'settings',
  BILLING: 'billing',
  API: 'api',
  // Automotive resources
  BRANCHES: 'branches',
  BRANCH_STAFF: 'branchStaff',
  VEHICLES: 'vehicles',
  PARTS: 'parts',
  // F&I (Finance & Insurance) resources
  FI_PROVIDERS: 'fiProviders',
  FI_PRODUCTS: 'fiProducts',
  FI_DEALS: 'fiDeals',
  FI_CLAIMS: 'fiClaims',
  FI_REPORTS: 'fiReports',
  // Marketing & AI resources
  BRANDS: 'brands',
  CAMPAIGNS: 'campaigns',
  PROMOTIONS: 'promotions',
  // Additional resources
  INVOICES: 'invoices',
  CONVERSATIONS: 'conversations',
} as const

/**
 * All available actions
 */
export const ACTIONS = {
  READ: 'read',
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  IMPORT: 'import',
  EXPORT: 'export',
  INVITE: 'invite',
  MANAGE: 'manage', // For admin-level actions
  // Parts-specific actions
  SELL: 'sell', // Create counter sales / part invoices
  ADJUST: 'adjust', // Adjust stock levels
  TRANSFER: 'transfer', // Inter-branch transfers
  VOID: 'void', // Void/refund sales
  // F&I-specific actions
  CANCEL: 'cancel', // Cancel F&I products
  CHARGEBACK: 'chargeback', // Process chargebacks
  COMMISSION: 'commission', // Manage commissions
  RESOLVE: 'resolve', // Resolve claims
} as const

/**
 * System role names that cannot be used for custom roles
 */
export const SYSTEM_ROLE_NAMES = ['Owner', 'Admin', 'Manager', 'User'] as const

/**
 * Default permission sets for system roles
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<string, Record<string, string[]>> = {
  Owner: { '*': ['*'] },

  Admin: {
    contacts: ['read', 'create', 'update', 'delete', 'import', 'export'],
    companies: ['read', 'create', 'update', 'delete', 'import', 'export'],
    deals: ['read', 'create', 'update', 'delete', 'export'],
    activities: ['read', 'create', 'update', 'delete'],
    products: ['read', 'create', 'update', 'delete'],
    quotes: ['read', 'create', 'update', 'delete'],
    sequences: ['read', 'create', 'update', 'delete'],
    automations: ['read', 'create', 'update', 'delete'],
    knowledge: ['read', 'create', 'update', 'delete'],
    agents: ['read', 'create', 'update', 'delete'],
    calls: ['read', 'create', 'update', 'delete'],
    inbox: ['read', 'create', 'update', 'delete'],
    reports: ['read'],
    data: ['read', 'create', 'update', 'delete'],
    users: ['read', 'create', 'update', 'delete', 'invite'],
    roles: ['read', 'create', 'update', 'delete'],
    settings: ['read', 'update'],
    api: ['read', 'manage'],
    branches: ['read', 'create', 'update', 'delete'],
    branchStaff: ['read', 'create', 'update', 'delete'],
    vehicles: ['read', 'create', 'update', 'delete'],
    parts: ['read', 'sell', 'create', 'update', 'adjust', 'delete', 'transfer', 'void'],
    // F&I (Finance & Insurance)
    fiProviders: ['read', 'create', 'update', 'delete'],
    fiProducts: ['read', 'create', 'update', 'delete'],
    fiDeals: ['read', 'create', 'update', 'delete', 'cancel', 'chargeback', 'commission'],
    fiClaims: ['read', 'create', 'update', 'delete', 'resolve'],
    fiReports: ['read'],
    // Marketing & AI
    brands: ['read', 'create', 'update', 'delete'],
    campaigns: ['read', 'create', 'update', 'delete'],
    promotions: ['read', 'create', 'update', 'delete'],
    // Additional
    invoices: ['read', 'create', 'update', 'delete'],
    conversations: ['read', 'create', 'update', 'delete'],
  },

  Manager: {
    contacts: ['read', 'create', 'update', 'delete', 'export'],
    companies: ['read', 'create', 'update', 'delete'],
    deals: ['read', 'create', 'update', 'delete'],
    activities: ['read', 'create', 'update', 'delete'],
    products: ['read'],
    quotes: ['read', 'create', 'update'],
    sequences: ['read', 'create', 'update'],
    automations: ['read'],
    knowledge: ['read', 'create'],
    agents: ['read'],
    calls: ['read', 'create', 'update'],
    inbox: ['read', 'create', 'update'],
    reports: ['read'],
    data: ['read', 'create', 'update'],
    users: ['read'],
    settings: ['read'],
    branches: ['read', 'create', 'update'],
    branchStaff: ['read', 'create', 'update', 'delete'],
    vehicles: ['read', 'create', 'update'],
    parts: ['read', 'sell', 'create', 'update', 'adjust', 'transfer', 'void'],
    // F&I (Finance & Insurance)
    fiProviders: ['read', 'create', 'update'],
    fiProducts: ['read', 'create', 'update'],
    fiDeals: ['read', 'create', 'update', 'cancel', 'commission'],
    fiClaims: ['read', 'create', 'update', 'resolve'],
    fiReports: ['read'],
    // Marketing & AI
    brands: ['read', 'create', 'update'],
    campaigns: ['read', 'create', 'update'],
    promotions: ['read', 'create', 'update'],
    // Additional
    invoices: ['read', 'create', 'update'],
    conversations: ['read', 'create', 'update'],
  },

  User: {
    contacts: ['read', 'create', 'update'],
    companies: ['read', 'create', 'update'],
    deals: ['read', 'create', 'update'],
    activities: ['read', 'create', 'update', 'delete'],
    products: ['read'],
    quotes: ['read', 'create', 'update'],
    sequences: ['read'],
    calls: ['read', 'create'],
    inbox: ['read', 'create'],
    reports: ['read'],
    data: ['read', 'create', 'update'],
    branches: ['read'],
    branchStaff: ['read'],
    vehicles: ['read'],
    parts: ['read', 'sell'],
    // F&I (Finance & Insurance) - limited for basic users
    fiProviders: ['read'],
    fiProducts: ['read'],
    fiDeals: ['read', 'create', 'update'], // Can quote/sell but not cancel/chargeback
    fiClaims: ['read', 'create'], // Can submit claims but not resolve
    fiReports: ['read'],
    // Marketing & AI (read-only for basic users)
    brands: ['read'],
    campaigns: ['read'],
    promotions: ['read'],
    // Additional
    invoices: ['read'],
    conversations: ['read', 'create'],
  },
}

/**
 * Available resources with their descriptions (for UI)
 */
export const RESOURCE_DESCRIPTIONS: Record<string, string> = {
  contacts: 'Contacts and leads',
  companies: 'Companies and organizations',
  deals: 'Deals and opportunities',
  activities: 'Tasks, meetings, and notes',
  products: 'Products',
  quotes: 'Quotes and proposals',
  sequences: 'Email sequences',
  automations: 'Workflow automations',
  knowledge: 'Knowledge base documents',
  agents: 'AI agents',
  calls: 'Phone calls and recordings',
  inbox: 'Email inbox',
  reports: 'Reports and analytics',
  data: 'Custom data tables',
  users: 'User management',
  roles: 'Role management',
  settings: 'Account settings',
  billing: 'Billing and subscription',
  api: 'API access',
  branches: 'Branch locations (Automotive)',
  branchStaff: 'Branch staff assignments (Automotive)',
  vehicles: 'Vehicle inventory (Automotive)',
  parts: 'Parts inventory and sales (Automotive)',
  // F&I (Finance & Insurance)
  fiProviders: 'F&I product providers (Automotive)',
  fiProducts: 'F&I product catalog (Automotive)',
  fiDeals: 'F&I products sold on deals (Automotive)',
  fiClaims: 'F&I product claims (Automotive)',
  fiReports: 'F&I reports and analytics (Automotive)',
  // Marketing & AI
  brands: 'Brand identity and AI marketing',
  campaigns: 'Email campaigns and templates',
  promotions: 'Promotions and discounts',
  // Additional
  invoices: 'Invoices and billing',
  conversations: 'Inbox conversations and folders',
}

/**
 * Available actions with their descriptions (for UI)
 */
export const ACTION_DESCRIPTIONS: Record<string, string> = {
  read: 'View records',
  create: 'Create new records',
  update: 'Edit existing records',
  delete: 'Delete records',
  import: 'Import data',
  export: 'Export data',
  invite: 'Invite users',
  manage: 'Administrative actions',
  sell: 'Create sales/invoices (Parts)',
  adjust: 'Adjust stock levels (Parts)',
  transfer: 'Transfer between branches (Parts)',
  void: 'Void/refund transactions (Parts)',
  // F&I actions
  cancel: 'Cancel F&I products',
  chargeback: 'Process chargebacks (F&I)',
  commission: 'Manage commissions (F&I)',
  resolve: 'Resolve claims (F&I)',
}
