/**
 * Conversation Filter Field Definitions
 *
 * Comprehensive field definitions for filtering conversations in Smart Folders.
 * These fields are domain-aware and include proper metadata for dynamic option loading.
 */

import type { FilterFieldDefinition } from '../filter-field-registry'

export const conversationFilterFields: FilterFieldDefinition[] = [
  // ============================================================================
  // Basic Fields
  // ============================================================================
  {
    name: 'status',
    label: 'Status',
    description: 'Conversation status',
    type: 'enum',
    category: 'Basic',
    operators: ['=', '!=', 'in', 'notIn'],
    options: [
      { value: 'open', label: 'Open' },
      { value: 'closed', label: 'Closed' },
      { value: 'archived', label: 'Archived' },
    ],
  },
  {
    name: 'channel',
    label: 'Channel',
    description: 'Communication channel',
    type: 'enum',
    category: 'Basic',
    operators: ['=', '!=', 'in', 'notIn'],
    options: [
      { value: 'email', label: 'Email' },
      { value: 'sms', label: 'SMS' },
      { value: 'whatsapp', label: 'WhatsApp' },
      { value: 'webchat', label: 'Web Chat' },
      { value: 'internal', label: 'Internal' },
    ],
  },
  {
    name: 'unreadCount',
    label: 'Unread Messages',
    description: 'Number of unread messages',
    type: 'number',
    category: 'Basic',
    operators: ['=', '!=', '>', '<', '>=', '<=', 'between', 'notBetween'],
    placeholder: 'Enter count',
    inputType: 'number',
  },
  {
    name: 'lastMessageAt',
    label: 'Last Message',
    description: 'When the last message was sent/received',
    type: 'datetime',
    category: 'Basic',
    operators: ['=', '>', '<', '>=', '<=', 'between', 'notBetween', 'null', 'notNull'],
    inputType: 'datetime-local',
  },
  {
    name: 'createdAt',
    label: 'Created',
    description: 'When the conversation was created',
    type: 'datetime',
    category: 'Basic',
    operators: ['=', '>', '<', '>=', '<=', 'between', 'notBetween'],
    inputType: 'datetime-local',
  },

  // ============================================================================
  // Assignment
  // ============================================================================
  {
    name: 'assignedTo',
    label: 'Assigned To',
    description: 'Team member assigned to this conversation',
    type: 'relation',
    category: 'Assignment',
    operators: ['=', '!=', 'in', 'notIn', 'null', 'notNull'],
    relationEntity: 'user',
    optionsSource: {
      type: 'api',
      hookName: 'useTeamMembers',
      labelField: 'user.firstName,user.lastName', // Will be combined
      valueField: 'user.id',
    },
    placeholder: 'Select team member',
  },

  // ============================================================================
  // Contact Relations
  // ============================================================================
  {
    name: 'contact.id',
    label: 'Contact',
    description: 'Associated contact',
    type: 'relation',
    category: 'Contact',
    operators: ['=', '!=', 'null', 'notNull'],
    relationEntity: 'contact',
    optionsSource: {
      type: 'api',
      hookName: 'useContacts',
      labelField: 'firstName,lastName', // Will be combined
      valueField: 'id',
    },
    placeholder: 'Select contact',
  },
  {
    name: 'contact.lifecycleStage',
    label: 'Contact Lifecycle Stage',
    description: 'Contact lifecycle stage',
    type: 'enum',
    category: 'Contact',
    operators: ['=', '!=', 'in', 'notIn', 'null', 'notNull'],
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
    name: 'contact.leadScore',
    label: 'Contact Lead Score',
    description: 'Contact lead score (0-100)',
    type: 'number',
    category: 'Contact',
    operators: ['=', '!=', '>', '<', '>=', '<=', 'between', 'notBetween', 'null', 'notNull'],
    placeholder: '0-100',
    inputType: 'number',
  },
  {
    name: 'contact.source',
    label: 'Contact Source',
    description: 'How the contact was acquired',
    type: 'string',
    category: 'Contact',
    operators: ['=', '!=', 'contains', 'beginsWith', 'endsWith', 'null', 'notNull'],
    placeholder: 'e.g., website, referral',
  },
  {
    name: 'contact.createdAt',
    label: 'Contact Created',
    description: 'When the contact was created',
    type: 'datetime',
    category: 'Contact',
    operators: ['>', '<', '>=', '<=', 'between', 'notBetween'],
    inputType: 'datetime-local',
  },
  {
    name: 'contact.lastActivityAt',
    label: 'Contact Last Activity',
    description: 'Last activity with the contact',
    type: 'datetime',
    category: 'Contact',
    operators: ['>', '<', '>=', '<=', 'between', 'notBetween', 'null', 'notNull'],
    inputType: 'datetime-local',
  },

  // ============================================================================
  // Contact Groups
  // ============================================================================
  {
    name: 'contact.groupMemberships.groupId',
    label: 'Contact Group',
    description: 'Contact groups the contact belongs to',
    type: 'multiRelation',
    category: 'Contact',
    operators: ['in', 'notIn'],
    relationEntity: 'contactGroup',
    optionsSource: {
      type: 'api',
      hookName: 'useContactGroups',
      labelField: 'name',
      valueField: 'id',
      colorField: 'color',
    },
    placeholder: 'Select contact groups',
  },

  // ============================================================================
  // Tags
  // ============================================================================
  {
    name: 'tags.id',
    label: 'Has Tag',
    description: 'Conversation tags',
    type: 'multiRelation',
    category: 'Organization',
    operators: ['in', 'notIn'],
    relationEntity: 'inboxTag',
    optionsSource: {
      type: 'api',
      hookName: 'useInboxTags',
      labelField: 'name',
      valueField: 'id',
      colorField: 'color',
    },
    placeholder: 'Select tags',
  },
]
