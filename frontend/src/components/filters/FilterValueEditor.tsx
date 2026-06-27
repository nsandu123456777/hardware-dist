/* eslint-disable @typescript-eslint/no-explicit-any -- Filter values are dynamically typed based on field type */
/**
 * FilterValueEditor Component
 *
 * Renders the appropriate value input based on field type and operator.
 * Handles all value types: string, number, date, enum, boolean, relation.
 */

import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { DatePicker, DateTimePicker } from '@/components/ui/date-picker'
import { X } from 'lucide-react'
import type { FilterFieldDefinition, OperatorType } from './filter-field-registry'
import { operatorRequiresValue, operatorRequiresMultipleValues } from './filter-field-registry'
import { RelationSelector } from './RelationSelector'

interface FilterValueEditorProps {
  field: FilterFieldDefinition
  operator: OperatorType
  value: any
  onChange: (value: any) => void
}

export function FilterValueEditor({ field, operator, value, onChange }: FilterValueEditorProps) {
  // No value editor needed for null/notNull operators
  if (!operatorRequiresValue(operator)) {
    return null
  }

  // Between/notBetween operators need two values
  if (operator === 'between' || operator === 'notBetween') {
    return <RangeValueEditor field={field} value={value} onChange={onChange} />
  }

  // Multi-value operators (in, notIn)
  if (operatorRequiresMultipleValues(operator)) {
    return <MultiValueEditor field={field} value={value} onChange={onChange} />
  }

  // Single-value editors based on field type
  switch (field.type) {
    case 'string':
      return (
        <Input
          type="text"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          className="flex-1"
        />
      )

    case 'number':
    case 'currency':
      return (
        <Input
          type="number"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
          placeholder={field.placeholder}
          className="flex-1"
        />
      )

    case 'date':
      return (
        <DatePicker
          value={value ?? ''}
          onChange={(date) => onChange(date)}
          className="flex-1"
          placeholder="Select date"
        />
      )

    case 'datetime':
      return (
        <DateTimePicker
          value={value ?? ''}
          onChange={(datetime) => onChange(datetime)}
          className="flex-1"
          placeholder="Select date and time"
        />
      )

    case 'boolean':
      return (
        <Select value={value?.toString() ?? ''} onValueChange={(v) => onChange(v === 'true')}>
          <SelectTrigger className="flex-1">
            <SelectValue placeholder="Select..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="true">Yes</SelectItem>
            <SelectItem value="false">No</SelectItem>
          </SelectContent>
        </Select>
      )

    case 'enum':
      return (
        <Select value={value ?? ''} onValueChange={onChange}>
          <SelectTrigger className="flex-1">
            <SelectValue placeholder={field.placeholder ?? 'Select...'} />
          </SelectTrigger>
          <SelectContent>
            {field.options?.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )

    case 'relation':
    case 'multiRelation':
      return <RelationSelector field={field} value={value} onChange={onChange} />

    default:
      return (
        <Input
          type="text"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          className="flex-1"
        />
      )
  }
}

/**
 * Range value editor for between/notBetween operators
 */
function RangeValueEditor({
  field,
  value,
  onChange,
}: {
  field: FilterFieldDefinition
  value: any
  onChange: (value: any) => void
}) {
  const [min, max] = Array.isArray(value) ? value : [null, null]

  const handleMinChange = (newMin: string | number | null) => {
    onChange([newMin, max])
  }

  const handleMaxChange = (newMax: string | number | null) => {
    onChange([min, newMax])
  }

  if (field.type === 'number' || field.type === 'currency') {
    return (
      <div className="flex gap-2 items-center flex-1">
        <Input
          type="number"
          value={min ?? ''}
          onChange={(e) => handleMinChange(e.target.value ? Number(e.target.value) : null)}
          placeholder="Min"
          className="flex-1"
        />
        <span className="text-muted-foreground">to</span>
        <Input
          type="number"
          value={max ?? ''}
          onChange={(e) => handleMaxChange(e.target.value ? Number(e.target.value) : null)}
          placeholder="Max"
          className="flex-1"
        />
      </div>
    )
  }

  if (field.type === 'date') {
    return (
      <div className="flex gap-2 items-center flex-1">
        <DatePicker
          value={min ?? ''}
          onChange={(date) => handleMinChange(date)}
          className="flex-1"
          placeholder="From"
        />
        <span className="text-muted-foreground">to</span>
        <DatePicker value={max ?? ''} onChange={(date) => handleMaxChange(date)} className="flex-1" placeholder="To" />
      </div>
    )
  }

  if (field.type === 'datetime') {
    return (
      <div className="flex gap-2 items-center flex-1">
        <DateTimePicker
          value={min ?? ''}
          onChange={(datetime) => handleMinChange(datetime)}
          className="flex-1"
          placeholder="From"
        />
        <span className="text-muted-foreground">to</span>
        <DateTimePicker
          value={max ?? ''}
          onChange={(datetime) => handleMaxChange(datetime)}
          className="flex-1"
          placeholder="To"
        />
      </div>
    )
  }

  // Fallback for other types
  return (
    <div className="flex gap-2 items-center flex-1">
      <Input
        type="text"
        value={min ?? ''}
        onChange={(e) => handleMinChange(e.target.value)}
        placeholder="Min"
        className="flex-1"
      />
      <span className="text-muted-foreground">to</span>
      <Input
        type="text"
        value={max ?? ''}
        onChange={(e) => handleMaxChange(e.target.value)}
        placeholder="Max"
        className="flex-1"
      />
    </div>
  )
}

/**
 * Multi-value editor for in/notIn operators
 */
function MultiValueEditor({
  field,
  value,
  onChange,
}: {
  field: FilterFieldDefinition
  value: any
  onChange: (value: any) => void
}) {
  const values = Array.isArray(value) ? value : []

  // For enum fields with predefined options
  if (field.type === 'enum' && field.options) {
    const handleToggle = (optionValue: string) => {
      if (values.includes(optionValue)) {
        onChange(values.filter((v) => v !== optionValue))
      } else {
        onChange([...values, optionValue])
      }
    }

    return (
      <div className="flex flex-wrap gap-2 flex-1">
        {field.options.map((opt) => {
          const isSelected = values.includes(opt.value)
          return (
            <Badge
              key={opt.value}
              variant={isSelected ? 'default' : 'outline'}
              className="cursor-pointer"
              onClick={() => handleToggle(opt.value)}
            >
              {opt.label}
              {isSelected && <X className="ml-1 h-3 w-3" />}
            </Badge>
          )
        })}
      </div>
    )
  }

  // For relation fields, use RelationSelector (will handle multi-select)
  if (field.type === 'multiRelation' || field.type === 'relation') {
    return <RelationSelector field={field} value={values} onChange={onChange} />
  }

  // For other types, use comma-separated input
  return (
    <Input
      type="text"
      value={values.join(', ')}
      onChange={(e) => {
        const newValues = e.target.value
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean)
        onChange(newValues)
      }}
      placeholder="Enter values separated by commas"
      className="flex-1"
    />
  )
}
