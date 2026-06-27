/**
 * Condition Node Editor
 *
 * Configuration panel for condition/branching nodes in the workflow builder.
 * Supports multiple rules with AND/OR logic, various operators, and field selection.
 */

// import { useState } from 'react'
import { GitBranch, Plus, Trash2, AlertCircle, CheckCircle2, GripVertical } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { WorkflowNode } from '@/types/marketing-hub'

interface ConditionRule {
  id: string
  field: string
  operator: string
  value: string | number | boolean | string[]
}

interface ConditionConfig {
  logic?: 'AND' | 'OR'
  rules?: ConditionRule[]
  trueBranch?: string
  falseBranch?: string
}

interface ConditionNodeEditorProps {
  node: WorkflowNode
  onUpdate: (updates: Partial<WorkflowNode>) => void
}

// Available fields for conditions
const CONDITION_FIELDS = [
  // Contact fields
  { value: 'contact.email', label: 'Contact Email', type: 'string', category: 'Contact' },
  { value: 'contact.firstName', label: 'First Name', type: 'string', category: 'Contact' },
  { value: 'contact.lastName', label: 'Last Name', type: 'string', category: 'Contact' },
  { value: 'contact.phone', label: 'Phone', type: 'string', category: 'Contact' },
  {
    value: 'contact.lifecycleStage',
    label: 'Lifecycle Stage',
    type: 'enum',
    category: 'Contact',
    options: ['lead', 'prospect', 'qualified', 'opportunity', 'customer', 'churned'],
  },
  { value: 'contact.leadScore', label: 'Lead Score', type: 'number', category: 'Contact' },
  { value: 'contact.tags', label: 'Tags', type: 'array', category: 'Contact' },
  { value: 'contact.createdAt', label: 'Created Date', type: 'date', category: 'Contact' },
  { value: 'contact.lastActivityAt', label: 'Last Activity', type: 'date', category: 'Contact' },

  // Deal fields
  {
    value: 'deal.stage',
    label: 'Deal Stage',
    type: 'enum',
    category: 'Deal',
    options: ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'],
  },
  { value: 'deal.value', label: 'Deal Value', type: 'number', category: 'Deal' },
  { value: 'deal.probability', label: 'Win Probability', type: 'number', category: 'Deal' },
  { value: 'deal.expectedCloseDate', label: 'Expected Close Date', type: 'date', category: 'Deal' },

  // Engagement fields
  { value: 'email.opened', label: 'Email Opened', type: 'boolean', category: 'Engagement' },
  { value: 'email.clicked', label: 'Email Clicked', type: 'boolean', category: 'Engagement' },
  { value: 'email.bounced', label: 'Email Bounced', type: 'boolean', category: 'Engagement' },
  { value: 'email.openCount', label: 'Email Open Count', type: 'number', category: 'Engagement' },
  { value: 'email.clickCount', label: 'Email Click Count', type: 'number', category: 'Engagement' },
  { value: 'sms.delivered', label: 'SMS Delivered', type: 'boolean', category: 'Engagement' },
  { value: 'sms.replied', label: 'SMS Replied', type: 'boolean', category: 'Engagement' },

  // Vehicle fields (automotive specific)
  { value: 'vehicle.make', label: 'Vehicle Make', type: 'string', category: 'Vehicle' },
  { value: 'vehicle.model', label: 'Vehicle Model', type: 'string', category: 'Vehicle' },
  { value: 'vehicle.year', label: 'Vehicle Year', type: 'number', category: 'Vehicle' },
  { value: 'vehicle.price', label: 'Vehicle Price', type: 'number', category: 'Vehicle' },
  { value: 'vehicle.daysInStock', label: 'Days in Stock', type: 'number', category: 'Vehicle' },

  // Workflow context
  { value: 'workflow.daysSinceStart', label: 'Days Since Workflow Start', type: 'number', category: 'Workflow' },
  {
    value: 'workflow.previousNodeStatus',
    label: 'Previous Node Status',
    type: 'enum',
    category: 'Workflow',
    options: ['completed', 'failed', 'skipped'],
  },
]

// Operators based on field type
const OPERATORS: Record<string, { value: string; label: string }[]> = {
  string: [
    { value: 'equals', label: 'Equals' },
    { value: 'not_equals', label: 'Does not equal' },
    { value: 'contains', label: 'Contains' },
    { value: 'not_contains', label: 'Does not contain' },
    { value: 'starts_with', label: 'Starts with' },
    { value: 'ends_with', label: 'Ends with' },
    { value: 'is_empty', label: 'Is empty' },
    { value: 'is_not_empty', label: 'Is not empty' },
    { value: 'matches_regex', label: 'Matches regex' },
  ],
  number: [
    { value: 'equals', label: 'Equals' },
    { value: 'not_equals', label: 'Does not equal' },
    { value: 'greater_than', label: 'Greater than' },
    { value: 'less_than', label: 'Less than' },
    { value: 'greater_than_or_equals', label: 'Greater than or equals' },
    { value: 'less_than_or_equals', label: 'Less than or equals' },
    { value: 'is_empty', label: 'Is empty' },
    { value: 'is_not_empty', label: 'Is not empty' },
  ],
  boolean: [
    { value: 'equals', label: 'Is' },
    { value: 'not_equals', label: 'Is not' },
  ],
  date: [
    { value: 'equals', label: 'Equals' },
    { value: 'not_equals', label: 'Does not equal' },
    { value: 'greater_than', label: 'After' },
    { value: 'less_than', label: 'Before' },
    { value: 'greater_than_or_equals', label: 'On or after' },
    { value: 'less_than_or_equals', label: 'On or before' },
    { value: 'is_empty', label: 'Is empty' },
    { value: 'is_not_empty', label: 'Is not empty' },
  ],
  enum: [
    { value: 'equals', label: 'Equals' },
    { value: 'not_equals', label: 'Does not equal' },
    { value: 'in_list', label: 'Is one of' },
    { value: 'not_in_list', label: 'Is not one of' },
  ],
  array: [
    { value: 'contains', label: 'Contains' },
    { value: 'not_contains', label: 'Does not contain' },
    { value: 'is_empty', label: 'Is empty' },
    { value: 'is_not_empty', label: 'Is not empty' },
  ],
}

function generateRuleId() {
  return `rule_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
}

export function ConditionNodeEditor({ node, onUpdate }: ConditionNodeEditorProps) {
  const config = (node.config || { logic: 'AND', rules: [] }) as ConditionConfig

  const updateConfig = (updates: Partial<ConditionConfig>) => {
    onUpdate({
      config: { ...config, ...updates },
    })
  }

  const addRule = () => {
    const newRule: ConditionRule = {
      id: generateRuleId(),
      field: '',
      operator: 'equals',
      value: '',
    }
    updateConfig({
      rules: [...(config.rules || []), newRule],
    })
  }

  const updateRule = (ruleId: string, updates: Partial<ConditionRule>) => {
    updateConfig({
      rules: (config.rules || []).map((rule) => (rule.id === ruleId ? { ...rule, ...updates } : rule)),
    })
  }

  const deleteRule = (ruleId: string) => {
    updateConfig({
      rules: (config.rules || []).filter((rule) => rule.id !== ruleId),
    })
  }

  const getFieldConfig = (fieldValue: string) => {
    return CONDITION_FIELDS.find((f) => f.value === fieldValue)
  }

  const getOperatorsForField = (fieldValue: string) => {
    const fieldConfig = getFieldConfig(fieldValue)
    return OPERATORS[fieldConfig?.type || 'string'] || OPERATORS.string
  }

  const validateCondition = () => {
    const errors: string[] = []
    if (!config.rules || config.rules.length === 0) {
      errors.push('Add at least one condition rule')
    }
    config.rules?.forEach((rule, index) => {
      if (!rule.field) errors.push(`Rule ${index + 1}: Select a field`)
      if (!rule.operator) errors.push(`Rule ${index + 1}: Select an operator`)
      if (
        !['is_empty', 'is_not_empty'].includes(rule.operator) &&
        !rule.value &&
        rule.value !== 0 &&
        rule.value !== false
      ) {
        errors.push(`Rule ${index + 1}: Enter a value`)
      }
    })
    return errors
  }

  const errors = validateCondition()

  // Group fields by category
  const fieldsByCategory = CONDITION_FIELDS.reduce(
    (acc, field) => {
      if (!acc[field.category]) acc[field.category] = []
      acc[field.category].push(field)
      return acc
    },
    {} as Record<string, typeof CONDITION_FIELDS>
  )

  return (
    <div className="space-y-6">
      {/* Logic Toggle */}
      <div className="space-y-2">
        <Label>Condition Logic</Label>
        <ToggleGroup
          type="single"
          value={config.logic || 'AND'}
          onValueChange={(v: string) => v && updateConfig({ logic: v as 'AND' | 'OR' })}
          className="justify-start"
        >
          <ToggleGroupItem value="AND" className="px-4">
            <span className="font-medium">AND</span>
            <span className="ml-2 text-xs text-muted-foreground">All conditions must match</span>
          </ToggleGroupItem>
          <ToggleGroupItem value="OR" className="px-4">
            <span className="font-medium">OR</span>
            <span className="ml-2 text-xs text-muted-foreground">Any condition can match</span>
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      {/* Validation Errors */}
      {errors.length > 0 && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <ul className="list-disc list-inside">
              {errors.map((error, i) => (
                <li key={i}>{error}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Rules */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Condition Rules</Label>
          <Badge variant="outline">{(config.rules || []).length} rules</Badge>
        </div>

        {(config.rules || []).map((rule, index) => {
          const fieldConfig = getFieldConfig(rule.field)
          const operators = getOperatorsForField(rule.field)
          const needsValue = !['is_empty', 'is_not_empty'].includes(rule.operator)

          return (
            <Card key={rule.id}>
              <CardContent className="p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <GripVertical className="h-4 w-4 text-muted-foreground cursor-move" />
                    <Badge variant="secondary" className="text-xs">
                      {index === 0 ? 'IF' : config.logic}
                    </Badge>
                  </div>
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => deleteRule(rule.id)}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>

                <div className="grid gap-2">
                  {/* Field Selection */}
                  <Select
                    value={rule.field}
                    onValueChange={(v) => updateRule(rule.id, { field: v, operator: 'equals', value: '' })}
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder="Select field" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(fieldsByCategory).map(([category, fields]) => (
                        <div key={category}>
                          <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">{category}</div>
                          {fields.map((field) => (
                            <SelectItem key={field.value} value={field.value}>
                              {field.label}
                            </SelectItem>
                          ))}
                        </div>
                      ))}
                    </SelectContent>
                  </Select>

                  {/* Operator Selection */}
                  {rule.field && (
                    <Select value={rule.operator} onValueChange={(v) => updateRule(rule.id, { operator: v })}>
                      <SelectTrigger className="h-9">
                        <SelectValue placeholder="Select operator" />
                      </SelectTrigger>
                      <SelectContent>
                        {operators.map((op) => (
                          <SelectItem key={op.value} value={op.value}>
                            {op.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}

                  {/* Value Input */}
                  {rule.field && needsValue && (
                    <>
                      {fieldConfig?.type === 'boolean' ? (
                        <Select
                          value={String(rule.value)}
                          onValueChange={(v) => updateRule(rule.id, { value: v === 'true' })}
                        >
                          <SelectTrigger className="h-9">
                            <SelectValue placeholder="Select value" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="true">Yes / True</SelectItem>
                            <SelectItem value="false">No / False</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : fieldConfig?.type === 'enum' && fieldConfig.options ? (
                        ['in_list', 'not_in_list'].includes(rule.operator) ? (
                          <Select
                            value={Array.isArray(rule.value) ? rule.value.join(',') : String(rule.value || '')}
                            onValueChange={(v) => updateRule(rule.id, { value: v.split(',') })}
                          >
                            <SelectTrigger className="h-9">
                              <SelectValue placeholder="Select values" />
                            </SelectTrigger>
                            <SelectContent>
                              {fieldConfig.options.map((opt) => (
                                <SelectItem key={opt} value={opt}>
                                  {opt}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Select
                            value={String(rule.value || '')}
                            onValueChange={(v) => updateRule(rule.id, { value: v })}
                          >
                            <SelectTrigger className="h-9">
                              <SelectValue placeholder="Select value" />
                            </SelectTrigger>
                            <SelectContent>
                              {fieldConfig.options.map((opt) => (
                                <SelectItem key={opt} value={opt}>
                                  {opt}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )
                      ) : fieldConfig?.type === 'number' ? (
                        <Input
                          type="number"
                          value={(rule.value as number) || ''}
                          onChange={(e) => updateRule(rule.id, { value: parseFloat(e.target.value) || 0 })}
                          placeholder="Enter number"
                          className="h-9"
                        />
                      ) : fieldConfig?.type === 'date' ? (
                        <Input
                          type="date"
                          value={(rule.value as string) || ''}
                          onChange={(e) => updateRule(rule.id, { value: e.target.value })}
                          className="h-9"
                        />
                      ) : (
                        <Input
                          value={(rule.value as string) || ''}
                          onChange={(e) => updateRule(rule.id, { value: e.target.value })}
                          placeholder="Enter value"
                          className="h-9"
                        />
                      )}
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          )
        })}

        {/* Add Rule Button */}
        <Button variant="outline" className="w-full" onClick={addRule}>
          <Plus className="h-4 w-4 mr-2" />
          Add Condition Rule
        </Button>
      </div>

      {/* Branch Preview */}
      <div className="rounded-lg border bg-muted/50 p-4">
        <div className="flex items-center gap-2 mb-3">
          <GitBranch className="h-4 w-4" />
          <span className="text-sm font-medium">Branch Preview</span>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-lg border border-green-500/30 bg-green-500/10 p-3">
            <Badge variant="outline" className="text-green-600 mb-2">
              True Branch
            </Badge>
            <p className="text-xs text-muted-foreground">
              Contacts matching {config.logic === 'AND' ? 'all' : 'any'} conditions go here
            </p>
          </div>
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3">
            <Badge variant="outline" className="text-red-600 mb-2">
              False Branch
            </Badge>
            <p className="text-xs text-muted-foreground">Contacts not matching conditions go here</p>
          </div>
        </div>
      </div>

      {/* Validation Summary */}
      {errors.length === 0 && (config.rules || []).length > 0 && (
        <div className="flex items-center gap-2 text-sm text-green-600">
          <CheckCircle2 className="h-4 w-4" />
          Condition node configured correctly
        </div>
      )}
    </div>
  )
}

export default ConditionNodeEditor
