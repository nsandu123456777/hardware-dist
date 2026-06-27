/**
 * Group Automation Dialog
 *
 * Create/edit automation rules for contact groups.
 * Supports different action types with type-specific configuration.
 */

import { useState, useEffect } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import {
  useCreateGroupAutomation,
  useUpdateGroupAutomation,
  type GroupAutomation,
  type AutomationTrigger,
  type AutomationAction,
  type StartSequenceConfig,
  type SendNotificationConfig,
  type UpdateFieldConfig,
  type WebhookConfig,
} from '@/hooks/api/useGroupAutomations'
import { useSequences } from '@/hooks/api/useSequences'
import { useTeamMembers } from '@/hooks/api/useTeamMembers'

interface GroupAutomationDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  groupId: string
  groupName: string
  automation?: GroupAutomation
}

const TRIGGER_OPTIONS: { value: AutomationTrigger; label: string; description: string }[] = [
  {
    value: 'on_group_enter',
    label: 'Contact Enters Group',
    description: 'Triggers when a contact is added to this group',
  },
  {
    value: 'on_group_leave',
    label: 'Contact Leaves Group',
    description: 'Triggers when a contact is removed from this group',
  },
]

const ACTION_OPTIONS: { value: AutomationAction; label: string; description: string }[] = [
  {
    value: 'start_sequence',
    label: 'Start Sequence',
    description: 'Enroll the contact in an email sequence',
  },
  {
    value: 'send_notification',
    label: 'Send Notification',
    description: 'Notify team members about the contact',
  },
  {
    value: 'update_field',
    label: 'Update Field',
    description: 'Update a contact field value',
  },
  {
    value: 'webhook',
    label: 'Call Webhook',
    description: 'Send data to an external URL',
  },
]

const CONTACT_FIELDS = [
  { value: 'lifecycleStage', label: 'Lifecycle Stage' },
  { value: 'leadScore', label: 'Lead Score' },
  { value: 'source', label: 'Source' },
  { value: 'jobTitle', label: 'Job Title' },
  { value: 'department', label: 'Department' },
  { value: 'city', label: 'City' },
  { value: 'state', label: 'State' },
  { value: 'country', label: 'Country' },
]

export default function GroupAutomationDialog({
  open,
  onOpenChange,
  groupId,
  groupName,
  automation,
}: GroupAutomationDialogProps) {
  const isEditMode = !!automation

  // Form state
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [triggerType, setTriggerType] = useState<AutomationTrigger>('on_group_enter')
  const [actionType, setActionType] = useState<AutomationAction>('start_sequence')

  // Action config state
  const [sequenceId, setSequenceId] = useState('')
  const [skipIfEnrolled, setSkipIfEnrolled] = useState(true)
  const [notifyUserIds, setNotifyUserIds] = useState<string[]>([])
  const [notifyMessage, setNotifyMessage] = useState('')
  const [updateField, setUpdateField] = useState('')
  const [updateValue, setUpdateValue] = useState('')
  const [webhookUrl, setWebhookUrl] = useState('')
  const [webhookMethod, setWebhookMethod] = useState<'POST' | 'PUT'>('POST')
  const [includeContactData, setIncludeContactData] = useState(true)

  // Data queries
  const { data: sequencesData } = useSequences({ status: 'active' })
  const { data: teamData } = useTeamMembers()

  // Mutations
  const createMutation = useCreateGroupAutomation()
  const updateMutation = useUpdateGroupAutomation()

  const isLoading = createMutation.isPending || updateMutation.isPending

  // Reset form when opening/closing
  useEffect(() => {
    if (open) {
      if (automation) {
        // Edit mode - populate from automation
        setName(automation.name)
        setDescription(automation.description || '')
        setIsActive(automation.isActive)
        setTriggerType(automation.triggerType)
        setActionType(automation.actionType)

        // Populate action config
        switch (automation.actionType) {
          case 'start_sequence': {
            const config = automation.actionConfig as StartSequenceConfig
            setSequenceId(config.sequenceId)
            setSkipIfEnrolled(config.skipIfEnrolled)
            break
          }
          case 'send_notification': {
            const config = automation.actionConfig as SendNotificationConfig
            setNotifyUserIds(config.userIds)
            setNotifyMessage(config.message)
            break
          }
          case 'update_field': {
            const config = automation.actionConfig as UpdateFieldConfig
            setUpdateField(config.field)
            setUpdateValue(String(config.value))
            break
          }
          case 'webhook': {
            const config = automation.actionConfig as WebhookConfig
            setWebhookUrl(config.url)
            setWebhookMethod(config.method)
            setIncludeContactData(config.includeContactData)
            break
          }
        }
      } else {
        // Create mode - reset to defaults
        setName('')
        setDescription('')
        setIsActive(true)
        setTriggerType('on_group_enter')
        setActionType('start_sequence')
        setSequenceId('')
        setSkipIfEnrolled(true)
        setNotifyUserIds([])
        setNotifyMessage('Contact {{contact.firstName}} {{contact.lastName}} has been added to the group.')
        setUpdateField('')
        setUpdateValue('')
        setWebhookUrl('')
        setWebhookMethod('POST')
        setIncludeContactData(true)
      }
    }
  }, [open, automation])

  const buildActionConfig = (): Record<string, unknown> => {
    switch (actionType) {
      case 'start_sequence':
        return {
          sequenceId,
          skipIfEnrolled,
        }
      case 'send_notification':
        return {
          userIds: notifyUserIds,
          message: notifyMessage,
          channel: 'in_app',
        }
      case 'update_field':
        return {
          field: updateField,
          value: updateValue,
        }
      case 'webhook':
        return {
          url: webhookUrl,
          method: webhookMethod,
          headers: {},
          includeContactData,
        }
    }
  }

  const validateForm = (): boolean => {
    if (!name.trim()) {
      toast.error('Please enter a name for the automation')
      return false
    }

    switch (actionType) {
      case 'start_sequence':
        if (!sequenceId) {
          toast.error('Please select a sequence')
          return false
        }
        break
      case 'send_notification':
        if (!notifyMessage.trim()) {
          toast.error('Please enter a notification message')
          return false
        }
        break
      case 'update_field':
        if (!updateField) {
          toast.error('Please select a field to update')
          return false
        }
        if (!updateValue.trim()) {
          toast.error('Please enter a value')
          return false
        }
        break
      case 'webhook':
        if (!webhookUrl.trim()) {
          toast.error('Please enter a webhook URL')
          return false
        }
        try {
          new URL(webhookUrl)
        } catch {
          toast.error('Please enter a valid URL')
          return false
        }
        break
    }

    return true
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) return

    try {
      const actionConfig = buildActionConfig()

      if (isEditMode && automation) {
        await updateMutation.mutateAsync({
          id: automation.id,
          data: {
            name,
            description: description || null,
            isActive,
            triggerType,
            actionType,
            actionConfig,
          },
        })
        toast.success('Automation updated')
      } else {
        await createMutation.mutateAsync({
          groupId,
          name,
          description: description || null,
          isActive,
          triggerType,
          actionType,
          actionConfig,
        })
        toast.success('Automation created')
      }

      onOpenChange(false)
    } catch {
      toast.error(isEditMode ? 'Failed to update automation' : 'Failed to create automation')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditMode ? 'Edit Automation' : 'Create Automation'}</DialogTitle>
          <DialogDescription>
            {isEditMode ? `Edit automation rules for "${groupName}"` : `Create automation rules for "${groupName}"`}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Basic Info */}
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Welcome sequence for new leads"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description (optional)</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what this automation does"
              rows={2}
            />
          </div>

          {/* Trigger Type */}
          <div className="space-y-2">
            <Label>When</Label>
            <Select value={triggerType} onValueChange={(v) => setTriggerType(v as AutomationTrigger)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TRIGGER_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    <div>
                      <div className="font-medium">{option.label}</div>
                      <div className="text-xs text-muted-foreground">{option.description}</div>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Action Type */}
          <div className="space-y-2">
            <Label>Then</Label>
            <Select value={actionType} onValueChange={(v) => setActionType(v as AutomationAction)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ACTION_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    <div>
                      <div className="font-medium">{option.label}</div>
                      <div className="text-xs text-muted-foreground">{option.description}</div>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Action-specific Config */}
          <div className="border-t pt-4">
            {actionType === 'start_sequence' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Select Sequence</Label>
                  <Select value={sequenceId} onValueChange={setSequenceId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a sequence" />
                    </SelectTrigger>
                    <SelectContent>
                      {sequencesData?.sequences.map((seq) => (
                        <SelectItem key={seq.id} value={seq.id}>
                          {seq.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="skipIfEnrolled">Skip if already enrolled</Label>
                  <Switch id="skipIfEnrolled" checked={skipIfEnrolled} onCheckedChange={setSkipIfEnrolled} />
                </div>
              </div>
            )}

            {actionType === 'send_notification' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Notify Users</Label>
                  <Select value={notifyUserIds[0] || ''} onValueChange={(v) => setNotifyUserIds(v ? [v] : [])}>
                    <SelectTrigger>
                      <SelectValue placeholder="Contact owner (default)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Contact owner (default)</SelectItem>
                      {teamData?.members.map((member) => (
                        <SelectItem key={member.user.id} value={member.user.id}>
                          {member.user.firstName} {member.user.lastName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Message</Label>
                  <Textarea
                    value={notifyMessage}
                    onChange={(e) => setNotifyMessage(e.target.value)}
                    placeholder="Use {{contact.firstName}}, {{contact.lastName}}, {{contact.email}}"
                    rows={3}
                  />
                  <p className="text-xs text-muted-foreground">
                    Variables: {'{{contact.firstName}}'}, {'{{contact.lastName}}'}, {'{{contact.email}}'}
                  </p>
                </div>
              </div>
            )}

            {actionType === 'update_field' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Field to Update</Label>
                  <Select value={updateField} onValueChange={setUpdateField}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select field" />
                    </SelectTrigger>
                    <SelectContent>
                      {CONTACT_FIELDS.map((field) => (
                        <SelectItem key={field.value} value={field.value}>
                          {field.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>New Value</Label>
                  <Input
                    value={updateValue}
                    onChange={(e) => setUpdateValue(e.target.value)}
                    placeholder="Enter new value"
                  />
                </div>
              </div>
            )}

            {actionType === 'webhook' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Webhook URL</Label>
                  <Input
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    placeholder="https://example.com/webhook"
                    type="url"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Method</Label>
                  <Select value={webhookMethod} onValueChange={(v) => setWebhookMethod(v as 'POST' | 'PUT')}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="POST">POST</SelectItem>
                      <SelectItem value="PUT">PUT</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="includeContactData">Include contact data</Label>
                  <Switch
                    id="includeContactData"
                    checked={includeContactData}
                    onCheckedChange={setIncludeContactData}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Active Toggle */}
          <div className="flex items-center justify-between border-t pt-4">
            <div>
              <Label htmlFor="isActive">Active</Label>
              <p className="text-xs text-muted-foreground">Enable or disable this automation</p>
            </div>
            <Switch id="isActive" checked={isActive} onCheckedChange={setIsActive} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEditMode ? 'Save Changes' : 'Create Automation'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
