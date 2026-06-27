/* eslint-disable @typescript-eslint/no-explicit-any -- Filter values are dynamically typed based on field type */
/**
 * FilterRow Component
 *
 * A single filter condition row with field selector, operator selector,
 * value editor, and remove button.
 */

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { X } from 'lucide-react'
import type { FilterFieldDefinition, OperatorType, EntityType } from './filter-field-registry'
import { operatorLabels, getFieldsByCategory, getFieldByName } from './filter-field-registry'
import { FilterValueEditor } from './FilterValueEditor'

interface FilterRule {
  field: string
  operator: OperatorType
  value: any
}

interface FilterRowProps {
  entityType: EntityType
  rule: FilterRule
  onChange: (rule: FilterRule) => void
  onRemove: () => void
}

export function FilterRow({ entityType, rule, onChange, onRemove }: FilterRowProps) {
  const fieldsByCategory = getFieldsByCategory(entityType)
  const currentField = getFieldByName(entityType, rule.field)

  // When field changes, reset operator and value
  const handleFieldChange = (newFieldName: string) => {
    const newField = getFieldByName(entityType, newFieldName)
    if (newField) {
      onChange({
        field: newFieldName,
        operator: newField.operators[0], // Default to first valid operator
        value: getDefaultValue(newField),
      })
    }
  }

  // When operator changes, reset value if needed
  const handleOperatorChange = (newOperator: OperatorType) => {
    onChange({
      ...rule,
      operator: newOperator,
      value: getDefaultValue(currentField, newOperator),
    })
  }

  const handleValueChange = (newValue: any) => {
    onChange({
      ...rule,
      value: newValue,
    })
  }

  return (
    <div className="flex flex-wrap items-start gap-2 p-3 border rounded-lg bg-card">
      {/* Field Selector */}
      <div className="flex-1 basis-28 min-w-0">
        <Select value={rule.field} onValueChange={handleFieldChange}>
          <SelectTrigger>
            <SelectValue placeholder="Select field..." />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(fieldsByCategory).map(([category, fields]) => (
              <SelectGroup key={category}>
                <SelectLabel>{category}</SelectLabel>
                {fields.map((field) => (
                  <SelectItem key={field.name} value={field.name}>
                    {field.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Operator Selector */}
      {currentField && (
        <div className="flex-1 basis-24 min-w-0">
          <Select value={rule.operator} onValueChange={handleOperatorChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {currentField.operators.map((op) => (
                <SelectItem key={op} value={op}>
                  {operatorLabels[op]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Value Editor */}
      {currentField && (
        <div className="flex-1 basis-28 min-w-0">
          <FilterValueEditor
            field={currentField}
            operator={rule.operator}
            value={rule.value}
            onChange={handleValueChange}
          />
        </div>
      )}

      {/* Remove Button */}
      <Button type="button" variant="ghost" size="icon" onClick={onRemove} className="shrink-0">
        <X className="h-4 w-4" />
      </Button>
    </div>
  )
}

/**
 * Get default value based on field type and operator
 */
function getDefaultValue(field?: FilterFieldDefinition, operator?: OperatorType): any {
  if (!field) return null

  // null/notNull operators don't need a value
  if (operator === 'null' || operator === 'notNull') {
    return null
  }

  // between/notBetween need an array
  if (operator === 'between' || operator === 'notBetween') {
    return [null, null]
  }

  // in/notIn need an array
  if (operator === 'in' || operator === 'notIn') {
    return []
  }

  // Default values by field type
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
