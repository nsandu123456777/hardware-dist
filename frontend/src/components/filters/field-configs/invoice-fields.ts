/**
 * Invoice Filter Field Definitions
 */

import type { FilterFieldDefinition } from '../filter-field-registry'

export const invoiceFilterFields: FilterFieldDefinition[] = [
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
      { value: 'paid', label: 'Paid' },
      { value: 'partially_paid', label: 'Partially Paid' },
      { value: 'overdue', label: 'Overdue' },
      { value: 'cancelled', label: 'Cancelled' },
      { value: 'written_off', label: 'Written Off' },
    ],
  },
  {
    name: '_isOverdue',
    label: 'Is Overdue',
    description: 'Computed field: due date < now AND status not paid/cancelled',
    type: 'boolean',
    category: 'Status',
    operators: ['='],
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
    name: 'amountDue',
    label: 'Amount Due',
    type: 'currency',
    category: 'Amounts',
    operators: ['=', '!=', '>', '<', '>=', '<=', 'between', 'notBetween'],
    placeholder: 'Enter amount',
    inputType: 'number',
  },
  {
    name: 'amountPaid',
    label: 'Amount Paid',
    type: 'currency',
    category: 'Amounts',
    operators: ['=', '!=', '>', '<', '>=', '<=', 'between', 'notBetween'],
    placeholder: 'Enter amount',
    inputType: 'number',
  },

  // Dates
  {
    name: 'dueDate',
    label: 'Due Date',
    type: 'date',
    category: 'Dates',
    operators: ['=', '>', '<', '>=', '<=', 'between', 'notBetween'],
    inputType: 'date',
  },
  {
    name: 'issueDate',
    label: 'Issue Date',
    type: 'date',
    category: 'Dates',
    operators: ['=', '>', '<', '>=', '<=', 'between', 'notBetween'],
    inputType: 'date',
  },
  {
    name: 'paidAt',
    label: 'Paid At',
    type: 'datetime',
    category: 'Dates',
    operators: ['>', '<', '>=', '<=', 'between', 'notBetween', 'null', 'notNull'],
    inputType: 'datetime-local',
  },

  // Relations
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
  {
    name: 'dealId',
    label: 'Deal',
    type: 'relation',
    category: 'Relations',
    operators: ['=', '!=', 'null', 'notNull'],
    relationEntity: 'deal',
  },
]
