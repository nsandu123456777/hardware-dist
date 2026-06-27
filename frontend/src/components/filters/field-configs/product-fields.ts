/**
 * Product Filter Field Definitions
 */

import type { FilterFieldDefinition } from '../filter-field-registry'

export const productFilterFields: FilterFieldDefinition[] = [
  {
    name: 'name',
    label: 'Name',
    type: 'string',
    category: 'Basic',
    operators: ['=', '!=', 'contains', 'beginsWith', 'endsWith'],
    placeholder: 'Enter product name',
  },
  {
    name: 'sku',
    label: 'SKU',
    type: 'string',
    category: 'Basic',
    operators: ['=', '!=', 'contains', 'beginsWith', 'endsWith'],
    placeholder: 'Enter SKU',
  },
  {
    name: 'category',
    label: 'Category',
    type: 'enum',
    category: 'Basic',
    operators: ['=', '!=', 'in', 'notIn'],
    options: [
      { value: 'services', label: 'Services' },
      { value: 'software', label: 'Software' },
      { value: 'hardware', label: 'Hardware' },
      { value: 'subscription', label: 'Subscription' },
      { value: 'other', label: 'Other' },
    ],
  },
  {
    name: 'billingType',
    label: 'Billing Type',
    type: 'enum',
    category: 'Basic',
    operators: ['=', '!='],
    options: [
      { value: 'one_time', label: 'One-time' },
      { value: 'recurring', label: 'Recurring' },
    ],
  },
  {
    name: 'basePrice',
    label: 'Base Price',
    type: 'currency',
    category: 'Pricing',
    operators: ['=', '!=', '>', '<', '>=', '<=', 'between', 'notBetween'],
    placeholder: 'Enter price',
    inputType: 'number',
  },
  {
    name: 'isActive',
    label: 'Active',
    type: 'boolean',
    category: 'Status',
    operators: ['='],
  },
]
