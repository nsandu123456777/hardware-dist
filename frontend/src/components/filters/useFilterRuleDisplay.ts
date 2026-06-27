/* eslint-disable @typescript-eslint/no-explicit-any -- Filter values are dynamically typed based on field type */
/**
 * useFilterRuleDisplay Hook
 *
 * Provides utilities for displaying filter rules in a human-readable format.
 * Resolves relation field IDs to their display labels using the field registry.
 *
 * Usage:
 *   const { formatRule } = useFilterRuleDisplay('teamMember')
 *   const displayText = formatRule({ field: 'branchId', operator: 'equals', value: 'uuid-here' })
 *   // Returns: "Branch is Group1 Auto Cape Town"
 */

import { useMemo } from 'react'
import { getFieldsForEntity, getFieldByName, operatorLabels, type EntityType } from './filter-field-registry'
import { useTeamMembers } from '@/hooks/api/useTeamMembers'
import { useBranches, useDepartments } from '@/hooks/api/useBranches'
import { useContacts } from '@/hooks/api/useContacts'
import { useContactGroups } from '@/hooks/api/useContactGroups'
import { useInboxTags } from '@/hooks/api/useInboxTags'

interface FilterRule {
  field: string
  operator: string
  value: any
}

interface UseFilterRuleDisplayReturn {
  /** Format a single filter rule to human-readable string */
  formatRule: (rule: FilterRule) => string
  /** Resolve a field value to its display label */
  resolveValue: (fieldName: string, value: any) => string
  /** Check if data is still loading */
  isLoading: boolean
}

/**
 * Hook to format filter rules for display
 */
export function useFilterRuleDisplay(entityType: EntityType): UseFilterRuleDisplayReturn {
  const fields = getFieldsForEntity(entityType)

  // Determine which hooks need to be called based on field definitions
  const hookRequirements = useMemo(() => {
    const requirements = {
      useTeamMembers: false,
      useRoles: false,
      useBranches: false,
      useContacts: false,
      useContactGroups: false,
      useInboxTags: false,
      useDepartments: false,
      usePositions: false,
    }

    fields.forEach((field) => {
      const hookName = field.optionsSource?.hookName
      if (hookName && hookName in requirements) {
        requirements[hookName as keyof typeof requirements] = true
      }
    })

    return requirements
  }, [fields])

  // Call hooks conditionally based on requirements
  const teamMembers = useTeamMembers({
    enabled: hookRequirements.useTeamMembers || hookRequirements.useRoles,
  })
  const branches = useBranches({}, { enabled: hookRequirements.useBranches })
  const contacts = useContacts(undefined, { enabled: hookRequirements.useContacts })
  const contactGroups = useContactGroups({ enabled: hookRequirements.useContactGroups })
  const inboxTags = useInboxTags({ enabled: hookRequirements.useInboxTags })
  const departments = useDepartments()

  // Build lookup maps for relation fields
  const lookupMaps = useMemo(() => {
    const maps: Record<string, Map<string, string>> = {}

    fields.forEach((field) => {
      if (field.type !== 'relation' && field.type !== 'multiRelation') return
      if (!field.optionsSource) return

      const { hookName, labelField = 'name', valueField = 'id' } = field.optionsSource
      let data: any[] = []

      switch (hookName) {
        case 'useTeamMembers':
          data = teamMembers.data?.members ?? []
          break
        case 'useRoles':
          data = teamMembers.data?.roles ?? []
          break
        case 'useBranches':
          data = branches.data?.data ?? []
          break
        case 'useContacts':
          data = contacts.data?.data ?? []
          break
        case 'useContactGroups':
          data = contactGroups.data ?? []
          break
        case 'useInboxTags':
          data = inboxTags.data ?? []
          break
        case 'useDepartments':
          data = departments.data ?? []
          break
        case 'usePositions':
          // Positions are nested within departments - flatten them
          data = (departments.data ?? []).flatMap((dept) => dept.positions ?? [])
          break
      }

      const map = new Map<string, string>()
      data.forEach((item) => {
        const value = getNestedValue(item, valueField)
        let label = ''

        // Handle composite labels (e.g., "firstName,lastName")
        if (labelField.includes(',')) {
          const parts = labelField
            .split(',')
            .map((f) => getNestedValue(item, f))
            .filter(Boolean)
          label = parts.join(' ')
        } else {
          label = getNestedValue(item, labelField) ?? ''
        }

        if (value && label) {
          map.set(value, label)
        }
      })

      maps[field.name] = map
    })

    return maps
  }, [fields, teamMembers.data, branches.data, contacts.data, contactGroups.data, inboxTags.data, departments.data])

  // Check if any required data is loading
  const isLoading =
    (hookRequirements.useTeamMembers && teamMembers.isLoading) ||
    (hookRequirements.useRoles && teamMembers.isLoading) ||
    (hookRequirements.useBranches && branches.isLoading) ||
    (hookRequirements.useContacts && contacts.isLoading) ||
    (hookRequirements.useContactGroups && contactGroups.isLoading) ||
    (hookRequirements.useInboxTags && inboxTags.isLoading) ||
    ((hookRequirements.useDepartments || hookRequirements.usePositions) && departments.isLoading)

  // Resolve a single value to its display label
  const resolveValue = (fieldName: string, value: any): string => {
    if (value === null || value === undefined) return ''

    const field = getFieldByName(entityType, fieldName)
    if (!field) return String(value)

    // Boolean fields
    if (field.type === 'boolean') {
      return value === true || value === 'true' ? 'Yes' : 'No'
    }

    // Relation fields - lookup in map
    const lookupMap = lookupMaps[fieldName]
    if (lookupMap) {
      if (Array.isArray(value)) {
        return value.map((v) => lookupMap.get(v) ?? v).join(', ')
      }
      return lookupMap.get(value) ?? value
    }

    // Enum fields with static options
    if (field.type === 'enum' && field.options) {
      if (Array.isArray(value)) {
        return value.map((v) => field.options?.find((o) => o.value === v)?.label ?? v).join(', ')
      }
      return field.options.find((o) => o.value === value)?.label ?? value
    }

    // Default: stringify
    if (Array.isArray(value)) {
      return value.join(', ')
    }
    return String(value)
  }

  // Format a complete filter rule
  const formatRule = (rule: FilterRule): string => {
    const field = getFieldByName(entityType, rule.field)
    const fieldLabel = field?.label ?? rule.field
    const operatorLabel = operatorLabels[rule.operator as keyof typeof operatorLabels] ?? rule.operator

    // Operators that don't need a value
    if (rule.operator === 'null' || rule.operator === 'notNull') {
      return `${fieldLabel} ${operatorLabel}`
    }

    const valueStr = resolveValue(rule.field, rule.value)
    return `${fieldLabel} ${operatorLabel} ${valueStr}`
  }

  return { formatRule, resolveValue, isLoading }
}

/**
 * Helper to get nested object values by path (e.g., "user.firstName")
 */
function getNestedValue(obj: any, path: string): any {
  return path.split('.').reduce((current, key) => current?.[key], obj)
}
