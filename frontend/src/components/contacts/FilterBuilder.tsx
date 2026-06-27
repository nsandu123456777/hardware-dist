import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { SmartGroupFilterCriteria, SmartGroupCondition, SmartGroupField, SmartGroupOperator } from '@/types/api'

// Field definitions with metadata for UI rendering
const FIELD_CONFIG: Record<
  SmartGroupField,
  {
    label: string
    type: 'string' | 'number' | 'boolean' | 'enum' | 'array' | 'date'
    options?: { value: string; label: string }[]
  }
> = {
  lifecycleStage: {
    label: 'Lifecycle Stage',
    type: 'enum',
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
  leadScore: { label: 'Lead Score', type: 'number' },
  ownerId: { label: 'Owner ID', type: 'string' },
  tags: { label: 'Tags', type: 'array' },
  emailConsent: {
    label: 'Email Consent',
    type: 'boolean',
    options: [
      { value: 'true', label: 'Yes' },
      { value: 'false', label: 'No' },
    ],
  },
  doNotEmail: {
    label: 'Do Not Email',
    type: 'boolean',
    options: [
      { value: 'true', label: 'Yes' },
      { value: 'false', label: 'No' },
    ],
  },
  doNotCall: {
    label: 'Do Not Call',
    type: 'boolean',
    options: [
      { value: 'true', label: 'Yes' },
      { value: 'false', label: 'No' },
    ],
  },
  city: { label: 'City', type: 'string' },
  state: { label: 'State', type: 'string' },
  country: { label: 'Country', type: 'string' },
  source: { label: 'Source', type: 'string' },
  createdAt: { label: 'Created Date', type: 'date' },
  lastActivityAt: { label: 'Last Activity', type: 'date' },
}

// Operator definitions with labels and supported field types
const OPERATOR_CONFIG: Record<
  SmartGroupOperator,
  { label: string; types: ('string' | 'number' | 'boolean' | 'enum' | 'array' | 'date')[] }
> = {
  equals: { label: 'equals', types: ['string', 'number', 'boolean', 'enum'] },
  notEquals: { label: 'does not equal', types: ['string', 'number', 'boolean', 'enum'] },
  greaterThan: { label: 'is greater than', types: ['number'] },
  lessThan: { label: 'is less than', types: ['number'] },
  greaterThanOrEqual: { label: 'is at least', types: ['number'] },
  lessThanOrEqual: { label: 'is at most', types: ['number'] },
  contains: { label: 'contains', types: ['string'] },
  notContains: { label: 'does not contain', types: ['string'] },
  isEmpty: { label: 'is empty', types: ['string', 'array'] },
  isNotEmpty: { label: 'is not empty', types: ['string', 'array'] },
  hasSome: { label: 'has any of', types: ['array'] },
  hasAll: { label: 'has all of', types: ['array'] },
  hasNone: { label: 'has none of', types: ['array'] },
  daysAgo: { label: 'is more than X days ago', types: ['date'] },
  daysFromNow: { label: 'is within next X days', types: ['date'] },
}

// Get valid operators for a field type
function getOperatorsForField(field: SmartGroupField): SmartGroupOperator[] {
  const fieldType = FIELD_CONFIG[field].type
  return (Object.entries(OPERATOR_CONFIG) as [SmartGroupOperator, (typeof OPERATOR_CONFIG)[SmartGroupOperator]][])
    .filter(([, config]) => config.types.includes(fieldType))
    .map(([op]) => op)
}

// Check if an operator needs a value input
function operatorNeedsValue(operator: SmartGroupOperator): boolean {
  return !['isEmpty', 'isNotEmpty'].includes(operator)
}

interface FilterBuilderProps {
  value: SmartGroupFilterCriteria
  onChange: (criteria: SmartGroupFilterCriteria) => void
}

export function FilterBuilder({ value, onChange }: FilterBuilderProps) {
  const addCondition = () => {
    onChange({
      ...value,
      conditions: [...value.conditions, { field: 'lifecycleStage', operator: 'equals', value: '' }],
    })
  }

  const removeCondition = (index: number) => {
    onChange({
      ...value,
      conditions: value.conditions.filter((_, i) => i !== index),
    })
  }

  const updateCondition = (index: number, updates: Partial<SmartGroupCondition>) => {
    const newConditions = [...value.conditions]
    const current = newConditions[index]

    // If field changes, reset operator and value
    if (updates.field && updates.field !== current.field) {
      const validOperators = getOperatorsForField(updates.field)
      newConditions[index] = {
        field: updates.field,
        operator: validOperators[0],
        value: undefined,
      }
    } else {
      newConditions[index] = { ...current, ...updates }
    }

    onChange({ ...value, conditions: newConditions })
  }

  const updateLogic = (logic: 'AND' | 'OR') => {
    onChange({ ...value, logic })
  }

  return (
    <div className="space-y-4">
      {/* Logic selector */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Match</span>
        <Select value={value.logic} onValueChange={(v) => updateLogic(v as 'AND' | 'OR')}>
          <SelectTrigger className="w-24">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="AND">All</SelectItem>
            <SelectItem value="OR">Any</SelectItem>
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground">of the following conditions:</span>
      </div>

      {/* Conditions */}
      <div className="space-y-3">
        {value.conditions.map((condition, index) => (
          <ConditionRow
            key={index}
            condition={condition}
            onChange={(updates) => updateCondition(index, updates)}
            onRemove={() => removeCondition(index)}
            canRemove={value.conditions.length > 1}
          />
        ))}
      </div>

      {/* Add condition button */}
      <Button type="button" variant="outline" size="sm" onClick={addCondition}>
        <Plus className="mr-2 h-4 w-4" />
        Add Condition
      </Button>
    </div>
  )
}

interface ConditionRowProps {
  condition: SmartGroupCondition
  onChange: (updates: Partial<SmartGroupCondition>) => void
  onRemove: () => void
  canRemove: boolean
}

function ConditionRow({ condition, onChange, onRemove, canRemove }: ConditionRowProps) {
  const fieldConfig = FIELD_CONFIG[condition.field]
  const validOperators = getOperatorsForField(condition.field)
  const needsValue = operatorNeedsValue(condition.operator)

  return (
    <div className="flex items-center gap-2 p-3 border rounded-lg bg-muted/30">
      {/* Field selector */}
      <Select value={condition.field} onValueChange={(v) => onChange({ field: v as SmartGroupField })}>
        <SelectTrigger className="w-40">
          <SelectValue placeholder="Select field" />
        </SelectTrigger>
        <SelectContent>
          {(Object.entries(FIELD_CONFIG) as [SmartGroupField, typeof fieldConfig][]).map(([field, config]) => (
            <SelectItem key={field} value={field}>
              {config.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Operator selector */}
      <Select value={condition.operator} onValueChange={(v) => onChange({ operator: v as SmartGroupOperator })}>
        <SelectTrigger className="w-44">
          <SelectValue placeholder="Select operator" />
        </SelectTrigger>
        <SelectContent>
          {validOperators.map((op) => (
            <SelectItem key={op} value={op}>
              {OPERATOR_CONFIG[op].label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Value input */}
      {needsValue && (
        <ValueInput fieldConfig={fieldConfig} value={condition.value} onChange={(v) => onChange({ value: v })} />
      )}

      {/* Remove button */}
      <Button type="button" variant="ghost" size="icon" onClick={onRemove} disabled={!canRemove} className="shrink-0">
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  )
}

interface ValueInputProps {
  fieldConfig: (typeof FIELD_CONFIG)[SmartGroupField]
  value: SmartGroupCondition['value']
  onChange: (value: SmartGroupCondition['value']) => void
}

function ValueInput({ fieldConfig, value, onChange }: ValueInputProps) {
  // Enum or boolean fields - use select
  if (fieldConfig.type === 'enum' || fieldConfig.type === 'boolean') {
    return (
      <Select
        value={String(value ?? '')}
        onValueChange={(v) => {
          if (fieldConfig.type === 'boolean') {
            onChange(v === 'true')
          } else {
            onChange(v)
          }
        }}
      >
        <SelectTrigger className="w-40">
          <SelectValue placeholder="Select value" />
        </SelectTrigger>
        <SelectContent>
          {fieldConfig.options?.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    )
  }

  // Number fields
  if (fieldConfig.type === 'number' || fieldConfig.type === 'date') {
    return (
      <Input
        type="number"
        value={value === undefined ? '' : String(value)}
        onChange={(e) => {
          const num = parseInt(e.target.value, 10)
          onChange(isNaN(num) ? undefined : num)
        }}
        placeholder={fieldConfig.type === 'date' ? 'Days' : 'Value'}
        className="w-24"
      />
    )
  }

  // Array fields (tags) - comma-separated input
  if (fieldConfig.type === 'array') {
    const arrayValue = Array.isArray(value) ? value : []
    return (
      <Input
        type="text"
        value={arrayValue.join(', ')}
        onChange={(e) => {
          const tags = e.target.value
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
          onChange(tags.length > 0 ? tags : undefined)
        }}
        placeholder="tag1, tag2, ..."
        className="w-40"
      />
    )
  }

  // String fields - text input
  return (
    <Input
      type="text"
      value={String(value ?? '')}
      onChange={(e) => onChange(e.target.value || undefined)}
      placeholder="Value"
      className="w-40"
    />
  )
}

// Export field and operator configs for use in other components
export { FIELD_CONFIG, OPERATOR_CONFIG }
