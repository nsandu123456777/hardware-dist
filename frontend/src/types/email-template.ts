import type { BrandIdentity } from './brand'

/**
 * Branding configuration for email templates.
 * Uses logoUrl (not logo) for backward compatibility with existing email template code.
 */
export interface EmailTemplateBranding {
  primaryColor?: string | null
  accentColor?: string | null
  logoUrl?: string | null
  headerText?: string | null
  footerText?: string | null
}

export interface EmailTemplateBrandOptions {
  includeLogo?: boolean
  includeHeader?: boolean
  includeFooter?: boolean
  useColoredLinks?: boolean
}

export interface EmailTemplate {
  id: string
  tenantId: string
  name: string
  subject: string
  description: string | null
  html: string
  text: string | null
  json: unknown | null
  branding: EmailTemplateBranding | null
  brandOptions: EmailTemplateBrandOptions | null
  type: string | null
  branchId: string | null
  departmentId: string | null
  brandId: string | null
  isActive: boolean
  isDefault: boolean
  createdBy: string
  createdAt: string
  updatedAt: string
  brand?: BrandIdentity | null
}

export interface TemplatePersonalizationToken {
  token: string
  label: string
  description?: string
  category: 'contact' | 'vehicle' | 'branch' | 'other'
}

export const PERSONALIZATION_TOKENS: TemplatePersonalizationToken[] = [
  // Contact tokens
  { token: 'firstName', label: 'First Name', category: 'contact' },
  { token: 'lastName', label: 'Last Name', category: 'contact' },
  { token: 'fullName', label: 'Full Name', category: 'contact' },
  { token: 'email', label: 'Email', category: 'contact' },

  // Vehicle tokens
  { token: 'vehicleMake', label: 'Vehicle Make', category: 'vehicle' },
  { token: 'vehicleModel', label: 'Vehicle Model', category: 'vehicle' },
  { token: 'vehicleYear', label: 'Vehicle Year', category: 'vehicle' },

  // Branch tokens
  { token: 'branchName', label: 'Branch Name', category: 'branch' },
  { token: 'branchAddress', label: 'Branch Address', category: 'branch' },
  { token: 'branchPhone', label: 'Branch Phone', category: 'branch' },
  { token: 'salesRepName', label: 'Sales Rep Name', category: 'branch' },
]
