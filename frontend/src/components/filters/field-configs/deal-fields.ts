/**
 * Deal Filter Field Definitions
 */

import type { FilterFieldDefinition } from '../filter-field-registry'

export const dealFilterFields: FilterFieldDefinition[] = [
  // Basic
  {
    name: 'name',
    label: 'Deal Name',
    type: 'string',
    category: 'Basic',
    operators: ['=', '!=', 'contains', 'beginsWith', 'endsWith'],
    placeholder: 'Enter deal name',
  },
  {
    name: 'value',
    label: 'Deal Value',
    type: 'currency',
    category: 'Basic',
    operators: ['=', '!=', '>', '<', '>=', '<=', 'between', 'notBetween'],
    placeholder: 'Enter amount',
    inputType: 'number',
  },
  {
    name: 'probability',
    label: 'Probability',
    type: 'number',
    category: 'Basic',
    operators: ['=', '!=', '>', '<', '>=', '<=', 'between', 'notBetween'],
    placeholder: '0-100%',
    inputType: 'number',
  },

  // Status
  {
    name: 'isWon',
    label: 'Won',
    type: 'boolean',
    category: 'Status',
    operators: ['='],
  },
  {
    name: 'isLost',
    label: 'Lost',
    type: 'boolean',
    category: 'Status',
    operators: ['='],
  },

  // Pipeline (DYNAMIC - tenant-specific)
  {
    name: 'pipelineId',
    label: 'Pipeline',
    type: 'relation',
    category: 'Pipeline',
    operators: ['=', '!=', 'in', 'notIn'],
    relationEntity: 'pipeline',
    optionsSource: {
      type: 'api',
      hookName: 'usePipelines',
      labelField: 'name',
      valueField: 'id',
    },
  },
  {
    name: 'stageId',
    label: 'Stage',
    type: 'relation',
    category: 'Pipeline',
    operators: ['=', '!=', 'in', 'notIn'],
    relationEntity: 'pipelineStage',
    optionsSource: {
      type: 'api',
      hookName: 'usePipelineStages',
      labelField: 'name',
      valueField: 'id',
      colorField: 'color',
    },
    dependsOn: 'pipelineId',
  },

  // Dates
  {
    name: 'expectedCloseDate',
    label: 'Expected Close',
    type: 'date',
    category: 'Dates',
    operators: ['=', '>', '<', '>=', '<=', 'between', 'notBetween', 'null', 'notNull'],
    inputType: 'date',
  },
  {
    name: 'actualCloseDate',
    label: 'Actual Close',
    type: 'date',
    category: 'Dates',
    operators: ['=', '>', '<', '>=', '<=', 'between', 'notBetween', 'null', 'notNull'],
    inputType: 'date',
  },
  {
    name: 'stageEnteredAt',
    label: 'Stage Entered',
    type: 'datetime',
    category: 'Dates',
    operators: ['>', '<', '>=', '<=', 'between', 'notBetween'],
    inputType: 'datetime-local',
  },

  // Relations
  {
    name: 'ownerId',
    label: 'Owner',
    type: 'relation',
    category: 'Assignment',
    operators: ['=', '!=', 'in', 'notIn', 'null', 'notNull'],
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
    label: 'Primary Contact',
    type: 'relation',
    category: 'Relations',
    operators: ['=', '!=', 'null', 'notNull'],
    relationEntity: 'contact',
  },
]
