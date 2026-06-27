/**
 * Contact Filter Field Definitions
 */

import type { FilterFieldDefinition } from '../filter-field-registry'

export const contactFilterFields: FilterFieldDefinition[] = [
  // Basic
  {
    name: 'firstName',
    label: 'First Name',
    type: 'string',
    category: 'Basic',
    operators: ['=', '!=', 'contains', 'beginsWith', 'endsWith'],
    placeholder: 'Enter first name',
  },
  {
    name: 'lastName',
    label: 'Last Name',
    type: 'string',
    category: 'Basic',
    operators: ['=', '!=', 'contains', 'beginsWith', 'endsWith'],
    placeholder: 'Enter last name',
  },
  {
    name: 'email',
    label: 'Email',
    type: 'string',
    category: 'Basic',
    operators: ['=', '!=', 'contains', 'endsWith', 'null', 'notNull'],
    placeholder: 'Enter email',
  },
  {
    name: 'phone',
    label: 'Phone',
    type: 'string',
    category: 'Basic',
    operators: ['=', '!=', 'contains', 'null', 'notNull'],
    placeholder: 'Enter phone number',
  },
  {
    name: 'lifecycleStage',
    label: 'Lifecycle Stage',
    type: 'enum',
    category: 'Basic',
    operators: ['=', '!=', 'in', 'notIn'],
    options: [
      { value: 'lead', label: 'Lead' },
      { value: 'mql', label: 'MQL' },
      { value: 'sql', label: 'SQL' },
      { value: 'opportunity', label: 'Opportunity' },
      { value: 'customer', label: 'Customer' },
      { value: 'evangelist', label: 'Evangelist' },
      { value: 'churned', label: 'Churned' },
    ],
  },
  {
    name: 'leadScore',
    label: 'Lead Score',
    type: 'number',
    category: 'Basic',
    operators: ['=', '!=', '>', '<', '>=', '<=', 'between', 'notBetween'],
    placeholder: '0-100',
    inputType: 'number',
  },
  {
    name: 'source',
    label: 'Source',
    type: 'string',
    category: 'Basic',
    operators: ['=', '!=', 'contains', 'null', 'notNull'],
    placeholder: 'e.g., website, referral',
  },

  // Groups
  {
    name: 'groupMemberships.groupId',
    label: 'Contact Group',
    type: 'multiRelation',
    category: 'Groups',
    operators: ['in', 'notIn'],
    relationEntity: 'contactGroup',
    optionsSource: {
      type: 'api',
      hookName: 'useContactGroups',
      labelField: 'name',
      valueField: 'id',
      colorField: 'color',
    },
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

  // Company
  {
    name: 'companyId',
    label: 'Company',
    type: 'relation',
    category: 'Relations',
    operators: ['=', '!=', 'null', 'notNull'],
    relationEntity: 'company',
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
  {
    name: 'lastActivityAt',
    label: 'Last Activity',
    type: 'datetime',
    category: 'Dates',
    operators: ['>', '<', '>=', '<=', 'between', 'notBetween', 'null', 'notNull'],
    inputType: 'datetime-local',
  },

  // Communication preferences
  {
    name: 'doNotCall',
    label: 'Do Not Call',
    type: 'boolean',
    category: 'Communication',
    operators: ['='],
  },
  {
    name: 'doNotEmail',
    label: 'Do Not Email',
    type: 'boolean',
    category: 'Communication',
    operators: ['='],
  },
  {
    name: 'emailConsent',
    label: 'Email Consent',
    type: 'boolean',
    category: 'Communication',
    operators: ['='],
  },
  {
    name: 'bounceCount',
    label: 'Bounce Count',
    type: 'number',
    category: 'Communication',
    operators: ['=', '!=', '>', '<', '>=', '<='],
    inputType: 'number',
  },
]
