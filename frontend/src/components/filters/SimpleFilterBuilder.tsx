/* eslint-disable @typescript-eslint/no-explicit-any -- Filter values are dynamically typed based on field type */
/**
 * SimpleFilterBuilder Component
 *
 * Main filter builder component with intuitive UX.
 * Provides list of FilterRows, "Add condition" button, and AND/OR combinator selector.
 * Outputs RuleGroupType format compatible with backend SmartFilterService.
 */

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Plus } from 'lucide-react'
import { FilterRow } from './FilterRow'
import type { EntityType, OperatorType } from './filter-field-registry'
import { getFieldsForEntity } from './filter-field-registry'

// Compatible with react-querybuilder RuleGroupType
export interface RuleGroupType {
  combinator: 'and' | 'or'
  rules: Array<{
    field: string
    operator: string
    value: any
  }>
}

interface SimpleFilterBuilderProps {
  entityType: EntityType
  initialQuery?: RuleGroupType
  onChange?: (query: RuleGroupType) => void
}

const defaultQuery: RuleGroupType = {
  combinator: 'and',
  rules: [],
}

export function SimpleFilterBuilder({ entityType, initialQuery = defaultQuery, onChange }: SimpleFilterBuilderProps) {
  const [combinator, setCombinator] = useState<'and' | 'or'>(initialQuery.combinator)
  const [rules, setRules] = useState<Array<{ field: string; operator: OperatorType; value: any }>>(
    initialQuery.rules.map((r) => ({ ...r, operator: r.operator as OperatorType }))
  )

  const fields = getFieldsForEntity(entityType)

  // Update parent when rules or combinator change
  useEffect(() => {
    const query: RuleGroupType = {
      combinator,
      rules: rules.map((r) => ({
        field: r.field,
        operator: r.operator,
        value: r.value,
      })),
    }
    onChange?.(query)
  }, [combinator, rules, onChange])

  // Add a new condition
  const handleAddCondition = () => {
    const firstField = fields[0]
    if (!firstField) return

    const newRule = {
      field: firstField.name,
      operator: firstField.operators[0],
      value: getDefaultValue(firstField),
    }
    setRules([...rules, newRule])
  }

  // Update a condition
  const handleUpdateRule = (index: number, newRule: { field: string; operator: OperatorType; value: any }) => {
    const newRules = [...rules]
    newRules[index] = newRule
    setRules(newRules)
  }

  // Remove a condition
  const handleRemoveRule = (index: number) => {
    setRules(rules.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-4">
      {/* Conditions List */}
      {rules.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-lg">
          <p>No filter conditions yet.</p>
          <p className="text-sm mt-1">Click "Add condition" to start building your filter.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {rules.map((rule, index) => (
            <FilterRow
              key={index}
              entityType={entityType}
              rule={rule}
              onChange={(newRule) => handleUpdateRule(index, newRule)}
              onRemove={() => handleRemoveRule(index)}
            />
          ))}
        </div>
      )}

      {/* Add Condition Button */}
      <Button type="button" variant="outline" onClick={handleAddCondition} className="w-full">
        <Plus className="mr-2 h-4 w-4" />
        Add condition
      </Button>

      {/* Combinator Selector (AND/OR) */}
      {rules.length > 1 && (
        <div className="pt-4 border-t">
          <Label className="text-sm font-medium mb-3 block">Match conditions</Label>
          <div className="flex gap-2">
            <Button
              type="button"
              variant={combinator === 'and' ? 'default' : 'outline'}
              onClick={() => setCombinator('and')}
              className="flex-1"
            >
              All conditions (AND)
            </Button>
            <Button
              type="button"
              variant={combinator === 'or' ? 'default' : 'outline'}
              onClick={() => setCombinator('or')}
              className="flex-1"
            >
              Any condition (OR)
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Get default value based on field type
 */
function getDefaultValue(field: { type: string; options?: { value: string }[] }): any {
  switch (field.type) {
    case 'boolean':
      return false
    case 'number':
    case 'currency':
      return null
    case 'enum':
      return field.options?.[0]?.value ?? null
    case 'multiRelation':
      return []
    default:
      return null
  }
}
