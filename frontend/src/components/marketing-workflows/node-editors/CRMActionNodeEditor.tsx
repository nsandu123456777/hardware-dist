/**
 * CRM Action Node Editor
 *
 * Configuration panel for CRM action nodes in the workflow builder.
 * Supports updating contacts, creating deals, adding tags, and more.
 */

import { Target, AlertCircle, CheckCircle2, Plus, Trash2, User, Briefcase, Building, Tag } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { WorkflowNode } from '@/types/marketing-hub'

interface FieldUpdate {
  id: string
  field: string
  value: string
  valueType: 'static' | 'variable'
}

interface CRMActionConfig {
  action?: string
  entityType?: 'contact' | 'deal' | 'company'
  fields?: FieldUpdate[]
  tags?: string[]
  ownerId?: string
  ownerVariable?: string
  lifecycleStage?: string
  dealStage?: string
  dealValue?: number
  dealName?: string
  activityType?: string
  activityNote?: string
}

interface CRMActionNodeEditorProps {
  node: WorkflowNode
  onUpdate: (updates: Partial<WorkflowNode>) => void
}

// CRM Actions
const CRM_ACTIONS = [
  { value: 'update_contact', label: 'Update Contact', icon: User, description: 'Update contact fields' },
  { value: 'add_tag', label: 'Add Tag', icon: Tag, description: 'Add tags to contact' },
  { value: 'remove_tag', label: 'Remove Tag', icon: Tag, description: 'Remove tags from contact' },
  {
    value: 'update_lifecycle_stage',
    label: 'Update Lifecycle Stage',
    icon: User,
    description: 'Change contact lifecycle stage',
  },
  { value: 'assign_owner', label: 'Assign Owner', icon: User, description: 'Assign contact to a team member' },
  { value: 'create_deal', label: 'Create Deal', icon: Briefcase, description: 'Create a new deal' },
  { value: 'update_deal', label: 'Update Deal', icon: Briefcase, description: 'Update existing deal fields' },
  { value: 'create_activity', label: 'Create Activity', icon: Target, description: 'Log an activity/task' },
  { value: 'update_company', label: 'Update Company', icon: Building, description: 'Update company fields' },
]

// Contact fields that can be updated
const CONTACT_FIELDS = [
  { value: 'firstName', label: 'First Name', type: 'string' },
  { value: 'lastName', label: 'Last Name', type: 'string' },
  { value: 'email', label: 'Email', type: 'string' },
  { value: 'phone', label: 'Phone', type: 'string' },
  { value: 'mobilePhone', label: 'Mobile Phone', type: 'string' },
  { value: 'jobTitle', label: 'Job Title', type: 'string' },
  { value: 'leadScore', label: 'Lead Score', type: 'number' },
  { value: 'lifecycleStage', label: 'Lifecycle Stage', type: 'enum' },
  { value: 'source', label: 'Source', type: 'string' },
  { value: 'notes', label: 'Notes', type: 'text' },
]

// Deal fields
const DEAL_FIELDS = [
  { value: 'name', label: 'Deal Name', type: 'string' },
  { value: 'value', label: 'Value', type: 'number' },
  { value: 'stage', label: 'Stage', type: 'enum' },
  { value: 'probability', label: 'Win Probability', type: 'number' },
  { value: 'expectedCloseDate', label: 'Expected Close Date', type: 'date' },
  { value: 'notes', label: 'Notes', type: 'text' },
]

// Lifecycle stages
const LIFECYCLE_STAGES = [
  { value: 'lead', label: 'Lead' },
  { value: 'prospect', label: 'Prospect' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'opportunity', label: 'Opportunity' },
  { value: 'customer', label: 'Customer' },
  { value: 'evangelist', label: 'Evangelist' },
  { value: 'churned', label: 'Churned' },
]

// Deal stages
const DEAL_STAGES = [
  { value: 'new', label: 'New' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'proposal', label: 'Proposal' },
  { value: 'negotiation', label: 'Negotiation' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
]

// Activity types
const ACTIVITY_TYPES = [
  { value: 'call', label: 'Call' },
  { value: 'email', label: 'Email' },
  { value: 'meeting', label: 'Meeting' },
  { value: 'task', label: 'Task' },
  { value: 'note', label: 'Note' },
  { value: 'follow_up', label: 'Follow Up' },
]

function generateFieldId() {
  return `field_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
}

export function CRMActionNodeEditor({ node, onUpdate }: CRMActionNodeEditorProps) {
  const config = (node.config || { action: 'update_contact' }) as CRMActionConfig

  const updateConfig = (updates: Partial<CRMActionConfig>) => {
    onUpdate({
      config: { ...config, ...updates },
    })
  }

  const addField = () => {
    const newField: FieldUpdate = {
      id: generateFieldId(),
      field: '',
      value: '',
      valueType: 'static',
    }
    updateConfig({
      fields: [...(config.fields || []), newField],
    })
  }

  const updateField = (fieldId: string, updates: Partial<FieldUpdate>) => {
    updateConfig({
      fields: (config.fields || []).map((f) => (f.id === fieldId ? { ...f, ...updates } : f)),
    })
  }

  const removeField = (fieldId: string) => {
    updateConfig({
      fields: (config.fields || []).filter((f) => f.id !== fieldId),
    })
  }

  const addTag = (tag: string) => {
    if (!tag.trim()) return
    const currentTags = config.tags || []
    if (!currentTags.includes(tag.trim())) {
      updateConfig({ tags: [...currentTags, tag.trim()] })
    }
  }

  const removeTag = (tag: string) => {
    updateConfig({
      tags: (config.tags || []).filter((t) => t !== tag),
    })
  }

  const validateCRMAction = () => {
    const errors: string[] = []
    if (!config.action) errors.push('Select an action')

    if (config.action === 'update_contact' || config.action === 'update_deal') {
      if (!config.fields || config.fields.length === 0) {
        errors.push('Add at least one field to update')
      }
    }

    if ((config.action === 'add_tag' || config.action === 'remove_tag') && (!config.tags || config.tags.length === 0)) {
      errors.push('Add at least one tag')
    }

    if (config.action === 'create_deal' && !config.dealName) {
      errors.push('Deal name is required')
    }

    if (config.action === 'create_activity' && !config.activityType) {
      errors.push('Activity type is required')
    }

    return errors
  }

  const errors = validateCRMAction()
  const selectedAction = CRM_ACTIONS.find((a) => a.value === config.action)
  const ActionIcon = selectedAction?.icon || Target

  // Get fields based on action
  const getFieldsForAction = () => {
    if (config.action === 'update_contact') return CONTACT_FIELDS
    if (config.action === 'update_deal' || config.action === 'create_deal') return DEAL_FIELDS
    return CONTACT_FIELDS
  }

  return (
    <div className="space-y-6">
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

      {/* Action Selection */}
      <div className="space-y-2">
        <Label>Action Type</Label>
        <Select value={config.action || ''} onValueChange={(v) => updateConfig({ action: v, fields: [], tags: [] })}>
          <SelectTrigger>
            <SelectValue placeholder="Select action" />
          </SelectTrigger>
          <SelectContent>
            {CRM_ACTIONS.map((action) => (
              <SelectItem key={action.value} value={action.value}>
                <div className="flex items-center gap-2">
                  <action.icon className="h-4 w-4" />
                  <div>
                    <div className="font-medium">{action.label}</div>
                    <div className="text-xs text-muted-foreground">{action.description}</div>
                  </div>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Update Contact/Deal Fields */}
      {(config.action === 'update_contact' || config.action === 'update_deal') && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center justify-between">
              <span>Fields to Update</span>
              <Button variant="outline" size="sm" onClick={addField}>
                <Plus className="h-3 w-3 mr-1" />
                Add Field
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(config.fields || []).map((field) => (
              <div key={field.id} className="flex items-start gap-2">
                <Select value={field.field} onValueChange={(v) => updateField(field.id, { field: v })}>
                  <SelectTrigger className="w-40">
                    <SelectValue placeholder="Field" />
                  </SelectTrigger>
                  <SelectContent>
                    {getFieldsForAction().map((f) => (
                      <SelectItem key={f.value} value={f.value}>
                        {f.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={field.valueType}
                  onValueChange={(v) => updateField(field.id, { valueType: v as 'static' | 'variable' })}
                >
                  <SelectTrigger className="w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="static">Static</SelectItem>
                    <SelectItem value="variable">Variable</SelectItem>
                  </SelectContent>
                </Select>

                <Input
                  value={field.value}
                  onChange={(e) => updateField(field.id, { value: e.target.value })}
                  placeholder={field.valueType === 'variable' ? '{{variable_name}}' : 'Value'}
                  className="flex-1"
                />

                <Button variant="ghost" size="icon" onClick={() => removeField(field.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}

            {(!config.fields || config.fields.length === 0) && (
              <p className="text-sm text-muted-foreground text-center py-4">
                No fields added. Click "Add Field" to start.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tag Management */}
      {(config.action === 'add_tag' || config.action === 'remove_tag') && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Tags to {config.action === 'add_tag' ? 'Add' : 'Remove'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {(config.tags || []).map((tag) => (
                <Badge key={tag} variant="secondary" className="gap-1">
                  {tag}
                  <button onClick={() => removeTag(tag)} className="ml-1 hover:text-destructive">
                    ×
                  </button>
                </Badge>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="Enter tag name"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    addTag((e.target as HTMLInputElement).value)
                    ;(e.target as HTMLInputElement).value = ''
                  }
                }}
              />
              <Button
                variant="outline"
                onClick={(e) => {
                  const input = (e.target as HTMLElement).parentElement?.querySelector('input')
                  if (input) {
                    addTag(input.value)
                    input.value = ''
                  }
                }}
              >
                Add
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Lifecycle Stage */}
      {config.action === 'update_lifecycle_stage' && (
        <div className="space-y-2">
          <Label>New Lifecycle Stage</Label>
          <Select value={config.lifecycleStage || ''} onValueChange={(v) => updateConfig({ lifecycleStage: v })}>
            <SelectTrigger>
              <SelectValue placeholder="Select stage" />
            </SelectTrigger>
            <SelectContent>
              {LIFECYCLE_STAGES.map((stage) => (
                <SelectItem key={stage.value} value={stage.value}>
                  {stage.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Assign Owner */}
      {config.action === 'assign_owner' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Assignment Method</Label>
            <Select
              value={config.ownerVariable ? 'variable' : 'static'}
              onValueChange={(v) => {
                if (v === 'variable') {
                  updateConfig({ ownerId: undefined, ownerVariable: '' })
                } else {
                  updateConfig({ ownerVariable: undefined, ownerId: '' })
                }
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="static">Select Team Member</SelectItem>
                <SelectItem value="variable">From Variable</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {config.ownerVariable !== undefined ? (
            <div className="space-y-2">
              <Label>Variable Name</Label>
              <Input
                value={config.ownerVariable || ''}
                onChange={(e) => updateConfig({ ownerVariable: e.target.value })}
                placeholder="{{assigned_owner_id}}"
              />
            </div>
          ) : (
            <div className="space-y-2">
              <Label>Team Member ID</Label>
              <Input
                value={config.ownerId || ''}
                onChange={(e) => updateConfig({ ownerId: e.target.value })}
                placeholder="Enter team member ID"
              />
              <p className="text-xs text-muted-foreground">
                In production, this would be a searchable dropdown of team members
              </p>
            </div>
          )}
        </div>
      )}

      {/* Create Deal */}
      {config.action === 'create_deal' && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Deal Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Deal Name *</Label>
              <Input
                value={config.dealName || ''}
                onChange={(e) => updateConfig({ dealName: e.target.value })}
                placeholder="e.g., {{contact.firstName}} - Vehicle Purchase"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Value</Label>
                <Input
                  type="number"
                  value={config.dealValue || ''}
                  onChange={(e) => updateConfig({ dealValue: parseFloat(e.target.value) || undefined })}
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-2">
                <Label>Stage</Label>
                <Select value={config.dealStage || 'new'} onValueChange={(v) => updateConfig({ dealStage: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DEAL_STAGES.map((stage) => (
                      <SelectItem key={stage.value} value={stage.value}>
                        {stage.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Create Activity */}
      {config.action === 'create_activity' && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Activity Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Activity Type *</Label>
              <Select value={config.activityType || ''} onValueChange={(v) => updateConfig({ activityType: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {ACTIVITY_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Note/Description</Label>
              <Input
                value={config.activityNote || ''}
                onChange={(e) => updateConfig({ activityNote: e.target.value })}
                placeholder="Activity notes..."
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Preview */}
      <div className="rounded-lg border bg-muted/50 p-4">
        <div className="flex items-center gap-2 mb-2">
          <ActionIcon className="h-4 w-4" />
          <span className="text-sm font-medium">Action Preview</span>
        </div>
        <p className="text-sm">{selectedAction?.description}</p>
      </div>

      {/* Validation Summary */}
      {errors.length === 0 && config.action && (
        <div className="flex items-center gap-2 text-sm text-green-600">
          <CheckCircle2 className="h-4 w-4" />
          CRM Action node configured correctly
        </div>
      )}
    </div>
  )
}

export default CRMActionNodeEditor
