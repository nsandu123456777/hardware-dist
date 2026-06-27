/**
 * Company Filter Field Definitions
 */

import type { FilterFieldDefinition } from '../filter-field-registry'

export const companyFilterFields: FilterFieldDefinition[] = [
  // Basic
  {
    name: 'name',
    label: 'Company Name',
    type: 'string',
    category: 'Basic',
    operators: ['=', '!=', 'contains', 'beginsWith', 'endsWith'],
    placeholder: 'Enter company name',
  },
  {
    name: 'domain',
    label: 'Domain',
    type: 'string',
    category: 'Basic',
    operators: ['=', '!=', 'contains', 'endsWith', 'null', 'notNull'],
    placeholder: 'e.g., example.com',
  },
  {
    name: 'industry',
    label: 'Industry',
    type: 'string',
    category: 'Basic',
    operators: ['=', '!=', 'contains', 'null', 'notNull'],
    placeholder: 'e.g., Technology, Healthcare',
  },
  {
    name: 'size',
    label: 'Company Size',
    type: 'string',
    category: 'Basic',
    operators: ['=', '!=', 'null', 'notNull'],
    placeholder: 'e.g., 1-10, 11-50',
  },
  {
    name: 'revenue',
    label: 'Revenue',
    type: 'string',
    category: 'Basic',
    operators: ['=', '!=', 'contains', 'null', 'notNull'],
    placeholder: 'Revenue range',
  },

  // Owner
  {
    name: 'ownerId',
    label: 'Owner',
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

  // Dates
  {
    name: 'createdAt',
    label: 'Created',
    type: 'datetime',
    category: 'Dates',
    operators: ['>', '<', '>=', '<=', 'between', 'notBetween'],
    inputType: 'datetime-local',
  },
]
