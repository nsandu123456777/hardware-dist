/* eslint-disable @typescript-eslint/no-explicit-any -- Filter values are dynamically typed based on field type */
/**
 * RelationSelector Component
 *
 * Dynamically loads relation options from APIs based on field configuration.
 * Supports both single and multi-select relation fields.
 */

import { useMemo } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { X } from 'lucide-react'
import type { FilterFieldDefinition } from './filter-field-registry'

// Import hooks for dynamic option loading
import { useTeamMembers } from '@/hooks/api/useTeamMembers'
import { useContacts } from '@/hooks/api/useContacts'
import { useContactGroups } from '@/hooks/api/useContactGroups'
import { useInboxTags } from '@/hooks/api/useInboxTags'
import { useBranches, useDepartments } from '@/hooks/api/useBranches'

interface RelationSelectorProps {
  field: FilterFieldDefinition
  value: any
  onChange: (value: any) => void
}

export function RelationSelector({ field, value, onChange }: RelationSelectorProps) {
  const options = useRelationOptions(field)
  const isMulti = field.type === 'multiRelation'

  // Multi-select mode
  if (isMulti) {
    const selectedValues = Array.isArray(value) ? value : []

    const handleToggle = (optionValue: string) => {
      if (selectedValues.includes(optionValue)) {
        onChange(selectedValues.filter((v) => v !== optionValue))
      } else {
        onChange([...selectedValues, optionValue])
      }
    }

    return (
      <div className="flex flex-wrap gap-2 flex-1">
        {options.length === 0 && <span className="text-sm text-muted-foreground">Loading...</span>}
        {options.map((opt) => {
          const isSelected = selectedValues.includes(opt.value)
          return (
            <Badge
              key={opt.value}
              variant={isSelected ? 'default' : 'outline'}
              className="cursor-pointer"
              onClick={() => handleToggle(opt.value)}
              style={isSelected && opt.color ? { backgroundColor: opt.color, borderColor: opt.color } : undefined}
            >
              {opt.color && <span className="w-2 h-2 rounded-full mr-1" style={{ backgroundColor: opt.color }} />}
              {opt.label}
              {isSelected && <X className="ml-1 h-3 w-3" />}
            </Badge>
          )
        })}
      </div>
    )
  }

  // Single-select mode
  return (
    <Select value={value ?? ''} onValueChange={onChange}>
      <SelectTrigger className="flex-1">
        <SelectValue placeholder={field.placeholder ?? 'Select...'} />
      </SelectTrigger>
      <SelectContent>
        {options.length === 0 && <div className="px-2 py-1.5 text-sm text-muted-foreground">Loading...</div>}
        {options.map((opt) => (
          <SelectItem key={opt.value} value={opt.value}>
            <div className="flex items-center gap-2">
              {opt.color && <span className="w-2 h-2 rounded-full" style={{ backgroundColor: opt.color }} />}
              {opt.label}
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/**
 * Hook to dynamically load relation options based on field configuration
 */
function useRelationOptions(field: FilterFieldDefinition): Array<{ value: string; label: string; color?: string }> {
  const optionsSource = field.optionsSource
  const hookName = optionsSource?.hookName
  const isDynamic = optionsSource && optionsSource.type !== 'static'

  // Always call hooks unconditionally (React rules of hooks)
  // Use enabled option to conditionally fetch
  const teamMembers = useTeamMembers({
    enabled: isDynamic && (hookName === 'useTeamMembers' || hookName === 'useRoles'),
  })
  const contacts = useContacts(undefined, { enabled: isDynamic && hookName === 'useContacts' })
  const contactGroups = useContactGroups({ enabled: isDynamic && hookName === 'useContactGroups' })
  const inboxTags = useInboxTags({ enabled: isDynamic && hookName === 'useInboxTags' })
  const branches = useBranches({}, { enabled: isDynamic && hookName === 'useBranches' })
  const departments = useDepartments()

  // Map hook results to options
  return useMemo(() => {
    // Static options - return early in useMemo, not before hooks
    if (!optionsSource || optionsSource.type === 'static') {
      return field.options ?? []
    }

    let data: any[] = []

    switch (hookName) {
      case 'useTeamMembers':
        data = teamMembers.data?.members ?? []
        break
      case 'useRoles':
        // Roles come from the same endpoint as team members
        data = teamMembers.data?.roles ?? []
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
      case 'useBranches':
        data = branches.data?.data ?? []
        break
      case 'useDepartments':
        data = departments.data ?? []
        break
      case 'usePositions':
        // Positions are nested within departments - flatten them
        data = (departments.data ?? []).flatMap((dept) => dept.positions ?? [])
        break
      default:
        return []
    }

    // Extract label and value from data
    return data.map((item) => {
      let label = ''
      const labelField = optionsSource.labelField ?? 'name'
      const valueField = optionsSource.valueField ?? 'id'
      const colorField = optionsSource.colorField

      // Handle composite labels (e.g., "user.firstName,user.lastName")
      if (labelField.includes(',')) {
        const fields = labelField.split(',')
        const parts = fields.map((f) => getNestedValue(item, f)).filter(Boolean)
        label = parts.join(' ')
      } else {
        label = getNestedValue(item, labelField) ?? ''
      }

      const optionValue = getNestedValue(item, valueField) ?? ''
      const color = colorField ? getNestedValue(item, colorField) : undefined

      return {
        value: optionValue,
        label,
        color,
      }
    })
  }, [
    field.options,
    hookName,
    optionsSource,
    teamMembers.data,
    contacts.data,
    contactGroups.data,
    inboxTags.data,
    branches.data,
    departments.data,
  ])
}

/**
 * Helper to get nested object values by path (e.g., "user.firstName")
 */
function getNestedValue(obj: any, path: string): any {
  return path.split('.').reduce((current, key) => current?.[key], obj)
}
