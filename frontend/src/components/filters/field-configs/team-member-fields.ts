/**
 * Team Member Filter Field Definitions
 *
 * Fields for filtering team members in dynamic groups.
 * These map to the backend filter rules for DynamicGroup.
 */

import type { FilterFieldDefinition } from '../filter-field-registry'

export const teamMemberFilterFields: FilterFieldDefinition[] = [
  // Organization
  {
    name: 'roleId',
    label: 'Role',
    type: 'relation',
    category: 'Organization',
    operators: ['=', '!=', 'in', 'notIn'],
    optionsSource: {
      type: 'api',
      hookName: 'useRoles',
      labelField: 'name',
      valueField: 'id',
    },
  },
  {
    name: 'branchId',
    label: 'Branch',
    type: 'relation',
    category: 'Organization',
    operators: ['=', '!=', 'in', 'notIn'],
    optionsSource: {
      type: 'api',
      hookName: 'useBranches',
      labelField: 'name',
      valueField: 'id',
    },
  },
  {
    name: 'departmentId',
    label: 'Department',
    type: 'relation',
    category: 'Organization',
    operators: ['=', '!=', 'in', 'notIn'],
    optionsSource: {
      type: 'api',
      hookName: 'useDepartments',
      labelField: 'name',
      valueField: 'id',
    },
  },
  {
    name: 'positionId',
    label: 'Position',
    type: 'relation',
    category: 'Organization',
    operators: ['=', '!=', 'in', 'notIn'],
    optionsSource: {
      type: 'api',
      hookName: 'usePositions',
      labelField: 'name',
      valueField: 'id',
    },
  },

  // Status
  {
    name: 'isCorporate',
    label: 'Is Corporate',
    type: 'boolean',
    category: 'Status',
    operators: ['='],
  },
]
