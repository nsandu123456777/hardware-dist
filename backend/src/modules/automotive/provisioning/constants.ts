/**
 * Automotive Provisioning Constants
 *
 * Default stages and field definitions for automotive pipeline setup.
 * These are created when a tenant enables automotive features.
 */

import type { CrmCustomFieldType } from '../../../generated/prisma/client.js'

/**
 * Pipeline stage definition for creation
 */
export interface PipelineStageDefinition {
  name: string
  probability: number
  order: number
  color: string
  isWon?: boolean
  isLost?: boolean
}

/**
 * Pipeline field definition for creation
 */
export interface PipelineFieldDefinitionInput {
  fieldKey: string
  name: string
  description?: string
  fieldType: CrmCustomFieldType
  options?: string[]
  isRequired: boolean
  minValue?: number
  maxValue?: number
  maxLength?: number
  order: number
}

/**
 * Default pipeline stages for Vehicle Sales
 *
 * Stages aligned with automotive sales workflow:
 * - Lead capture through qualification
 * - Test drive and negotiation
 * - F&I (Finance & Insurance) process
 * - Documentation and delivery
 */
export const DEFAULT_AUTOMOTIVE_PIPELINE_STAGES: PipelineStageDefinition[] = [
  { name: 'Lead', probability: 10, order: 1, color: '#6b7280' },
  { name: 'Qualified', probability: 20, order: 2, color: '#3b82f6' },
  { name: 'Test Drive', probability: 40, order: 3, color: '#8b5cf6' },
  { name: 'Negotiation', probability: 55, order: 4, color: '#f59e0b' },
  { name: 'F&I Submission', probability: 70, order: 5, color: '#ec4899' },
  { name: 'Finance Approved', probability: 80, order: 6, color: '#10b981' },
  { name: 'Documentation', probability: 90, order: 7, color: '#14b8a6' },
  { name: 'Delivery Prep', probability: 95, order: 8, color: '#06b6d4' },
  { name: 'Delivered', probability: 100, order: 9, color: '#22c55e', isWon: true },
  { name: 'Lost', probability: 0, order: 10, color: '#ef4444', isLost: true },
]

/**
 * Default pipeline field definitions for automotive deals
 *
 * These fields capture deal-specific data:
 * - Finance information (house, status, amount, rate)
 * - Payment details (deposit)
 * - Delivery scheduling
 * - Trade-in value (manual entry, linked trade-ins shown separately)
 * - Accessories and notes
 */
export const DEFAULT_AUTOMOTIVE_PIPELINE_FIELDS: PipelineFieldDefinitionInput[] = [
  {
    fieldKey: 'finance_house',
    name: 'Finance House',
    description: 'Financial institution handling the deal',
    fieldType: 'single_select',
    options: ['WesBank', 'Absa', 'Standard Bank', 'MFC', 'Nedbank', 'FNB', 'Cash', 'Other'],
    isRequired: false,
    order: 1,
  },
  {
    fieldKey: 'finance_status',
    name: 'Finance Status',
    description: 'Current status of finance application',
    fieldType: 'single_select',
    options: ['not_submitted', 'submitted', 'pending_docs', 'approved', 'conditional', 'declined'],
    isRequired: false,
    order: 2,
  },
  {
    fieldKey: 'finance_amount',
    name: 'Finance Amount',
    description: 'Total amount being financed',
    fieldType: 'currency',
    isRequired: false,
    order: 3,
  },
  {
    fieldKey: 'finance_rate',
    name: 'Interest Rate',
    description: 'Interest rate percentage (e.g., 11.5)',
    fieldType: 'number',
    minValue: 0,
    maxValue: 100,
    isRequired: false,
    order: 4,
  },
  {
    fieldKey: 'deposit_amount',
    name: 'Deposit Amount',
    description: 'Customer deposit or down payment',
    fieldType: 'currency',
    isRequired: false,
    order: 5,
  },
  {
    fieldKey: 'delivery_date',
    name: 'Expected Delivery',
    description: 'Planned vehicle delivery date',
    fieldType: 'date',
    isRequired: false,
    order: 6,
  },
  {
    fieldKey: 'trade_in_value',
    name: 'Trade-In Value',
    description: 'Agreed trade-in amount (linked trade-ins calculated separately)',
    fieldType: 'currency',
    isRequired: false,
    order: 7,
  },
  {
    fieldKey: 'accessories_total',
    name: 'Accessories Total',
    description: 'Total value of add-ons, extras, and accessories',
    fieldType: 'currency',
    isRequired: false,
    order: 8,
  },
  {
    fieldKey: 'deal_notes',
    name: 'Deal Notes',
    description: 'Internal notes and comments about this deal',
    fieldType: 'long_text',
    maxLength: 2000,
    isRequired: false,
    order: 9,
  },
]

/**
 * Pipeline naming constants
 */
export const AUTOMOTIVE_PIPELINE_NAME = 'Vehicle Sales'
export const AUTOMOTIVE_PIPELINE_DESCRIPTION = 'Automotive sales pipeline for new and used vehicle deals'
