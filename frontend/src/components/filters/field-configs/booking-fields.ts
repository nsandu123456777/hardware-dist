/**
 * Booking Filter Field Definitions
 */

import type { FilterFieldDefinition } from '../filter-field-registry'

export const bookingFilterFields: FilterFieldDefinition[] = [
  // Status
  {
    name: 'status',
    label: 'Status',
    type: 'enum',
    category: 'Status',
    operators: ['=', '!=', 'in', 'notIn'],
    options: [
      { value: 'scheduled', label: 'Scheduled' },
      { value: 'completed', label: 'Completed' },
      { value: 'cancelled', label: 'Cancelled' },
      { value: 'no_show', label: 'No Show' },
    ],
  },
  {
    name: 'paymentStatus',
    label: 'Payment Status',
    type: 'enum',
    category: 'Status',
    operators: ['=', '!=', 'in', 'notIn'],
    options: [
      { value: 'not_required', label: 'Not Required' },
      { value: 'pending', label: 'Pending' },
      { value: 'paid', label: 'Paid' },
      { value: 'failed', label: 'Failed' },
      { value: 'refunded', label: 'Refunded' },
    ],
  },

  // Mode
  {
    name: 'bookingMode',
    label: 'Booking Mode',
    type: 'enum',
    category: 'Basic',
    operators: ['=', '!=', 'in', 'notIn'],
    options: [
      { value: 'internal', label: 'Internal' },
      { value: 'client', label: 'Client' },
    ],
  },

  // Timing
  {
    name: 'startTime',
    label: 'Start Time',
    type: 'datetime',
    category: 'Timing',
    operators: ['=', '>', '<', '>=', '<=', 'between', 'notBetween'],
    inputType: 'datetime-local',
  },
  {
    name: 'endTime',
    label: 'End Time',
    type: 'datetime',
    category: 'Timing',
    operators: ['=', '>', '<', '>=', '<=', 'between', 'notBetween'],
    inputType: 'datetime-local',
  },

  // Relations
  {
    name: 'meetingTypeId',
    label: 'Meeting Type',
    type: 'relation',
    category: 'Meeting',
    operators: ['=', '!=', 'in', 'notIn'],
    relationEntity: 'product', // Meeting types are stored as products
  },
  {
    name: 'hostUserId',
    label: 'Host',
    type: 'relation',
    category: 'Assignment',
    operators: ['=', '!=', 'in', 'notIn'],
    relationEntity: 'user',
    optionsSource: {
      type: 'api',
      hookName: 'useTeamMembers',
      labelField: 'user.firstName,user.lastName',
      valueField: 'user.id',
    },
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

  // Amounts (for paid bookings)
  {
    name: 'calculatedPrice',
    label: 'Price',
    type: 'currency',
    category: 'Payment',
    operators: ['=', '!=', '>', '<', '>=', '<=', 'null', 'notNull'],
    placeholder: 'Enter amount',
    inputType: 'number',
  },
]
