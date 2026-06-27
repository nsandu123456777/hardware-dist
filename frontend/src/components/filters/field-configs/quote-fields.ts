/**
 * Quote Filter Field Definitions
 */

import type { FilterFieldDefinition } from '../filter-field-registry'

export const quoteFilterFields: FilterFieldDefinition[] = [
  // Status
  {
    name: 'status',
    label: 'Status',
    type: 'enum',
    category: 'Status',
    operators: ['=', '!=', 'in', 'notIn'],
    options: [
      { value: 'draft', label: 'Draft' },
      { value: 'sent', label: 'Sent' },
      { value: 'viewed', label: 'Viewed' },
      { value: 'accepted', label: 'Accepted' },
      { value: 'declined', label: 'Declined' },
      { value: 'expired', label: 'Expired' },
    ],
  },

  // Amounts
  {
    name: 'total',
    label: 'Total Amount',
    type: 'currency',
    category: 'Amounts',
    operators: ['=', '!=', '>', '<', '>=', '<=', 'between', 'notBetween'],
    placeholder: 'Enter amount',
    inputType: 'number',
  },
  {
    name: 'subtotal',
    label: 'Subtotal',
    type: 'currency',
    category: 'Amounts',
    operators: ['=', '!=', '>', '<', '>=', '<=', 'between', 'notBetween'],
    placeholder: 'Enter amount',
    inputType: 'number',
  },

  // Dates
  {
    name: 'validUntil',
    label: 'Valid Until',
    type: 'date',
    category: 'Dates',
    operators: ['=', '>', '<', '>=', '<=', 'between', 'notBetween', 'null', 'notNull'],
    inputType: 'date',
  },
  {
    name: 'sentAt',
    label: 'Sent',
    type: 'datetime',
    category: 'Dates',
    operators: ['>', '<', '>=', '<=', 'between', 'notBetween', 'null', 'notNull'],
    inputType: 'datetime-local',
  },
  {
    name: 'createdAt',
    label: 'Created',
    type: 'datetime',
    category: 'Dates',
    operators: ['>', '<', '>=', '<=', 'between', 'notBetween'],
    inputType: 'datetime-local',
  },

  // Relations
  {
    name: 'dealId',
    label: 'Deal',
    type: 'relation',
    category: 'Relations',
    operators: ['=', '!=', 'null', 'notNull'],
    relationEntity: 'deal',
  },
  {
    name: 'contactId',
    label: 'Contact',
    type: 'relation',
    category: 'Customer',
    operators: ['=', '!=', 'null', 'notNull'],
    relationEntity: 'contact',
  },
  {
    name: 'companyId',
    label: 'Company',
    type: 'relation',
    category: 'Customer',
    operators: ['=', '!=', 'null', 'notNull'],
    relationEntity: 'company',
  },
]
