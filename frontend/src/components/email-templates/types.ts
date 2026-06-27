/**
 * Type definitions for email template preview components.
 *
 * @module components/email-templates/types
 */

// Re-export email branding from types (canonical location)
export type { EmailTemplateBranding as EmailBranding } from '@/types/email-template'
import type { EmailTemplateBranding as EmailBranding } from '@/types/email-template'

/**
 * Default email branding values.
 */
export const DEFAULT_EMAIL_BRANDING = {
  primaryColor: '#1f8a4c',
  accentColor: '#10b981',
  logoUrl: '',
  headerText: '',
  footerText: '',
} as const

/**
 * Sample data for personalizing email previews.
 * Maps to personalization tokens like {{firstName}}.
 */
export interface EmailSampleData {
  firstName?: string
  lastName?: string
  fullName?: string
  email?: string
  vehicleMake?: string
  vehicleModel?: string
  vehicleYear?: string
  branchName?: string
  branchAddress?: string
  branchPhone?: string
  salesRepName?: string
}

/**
 * Props for the EmailPreview component.
 */
export interface EmailPreviewProps {
  /** Raw HTML content to render */
  html: string
  /** Email subject line (for header display) */
  subject?: string
  /** Branding configuration */
  branding?: EmailBranding
  /** Sample data for token replacement */
  sampleData?: EmailSampleData
  /** Additional CSS classes for the container */
  className?: string
  /** Show subject header in preview */
  showSubjectHeader?: boolean
}

/**
 * Default sample data for preview.
 */
export const DEFAULT_SAMPLE_DATA: Required<EmailSampleData> = {
  firstName: 'John',
  lastName: 'Doe',
  fullName: 'John Doe',
  email: 'john.doe@example.com',
  vehicleMake: 'Toyota',
  vehicleModel: 'Camry',
  vehicleYear: '2023',
  branchName: 'Downtown Location',
  branchAddress: '123 Main St, City, State 12345',
  branchPhone: '(555) 123-4567',
  salesRepName: 'Jane Smith',
}
