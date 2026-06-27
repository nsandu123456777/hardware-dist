/**
 * SMS Node Editor
 *
 * Configuration panel for SMS nodes in the workflow builder.
 * Supports message editing with character count, merge tags, and sender ID.
 */

import { useState } from 'react'
import { MessageSquare, AlertCircle, CheckCircle2, Info, Sparkles } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Progress } from '@/components/ui/progress'
import type { WorkflowNode } from '@/types/marketing-hub'

interface SMSConfig {
  message?: string
  senderId?: string
  useShortLinks?: boolean
  useAI?: boolean
  aiPrompt?: string
  scheduleSend?: boolean
  sendWindow?: {
    startHour: number
    endHour: number
    timezone: string
  }
}

interface SMSNodeEditorProps {
  node: WorkflowNode
  onUpdate: (updates: Partial<WorkflowNode>) => void
}

// Available merge tags for personalization
const MERGE_TAGS = [
  { tag: '{{first_name}}', label: 'First Name', chars: 15 },
  { tag: '{{last_name}}', label: 'Last Name', chars: 15 },
  { tag: '{{company_name}}', label: 'Company', chars: 20 },
  { tag: '{{vehicle}}', label: 'Vehicle', chars: 25 },
  { tag: '{{appointment_date}}', label: 'Appointment', chars: 20 },
  { tag: '{{link}}', label: 'Tracking Link', chars: 25 },
]

// SMS Templates
const SMS_TEMPLATES = [
  {
    id: 'appointment_reminder',
    name: 'Appointment Reminder',
    message: 'Hi {{first_name}}, reminder: your appointment at {{company_name}} is tomorrow. Reply YES to confirm.',
  },
  {
    id: 'test_drive_confirm',
    name: 'Test Drive Confirmation',
    message: 'Your test drive is confirmed for {{appointment_date}}. See you at {{company_name}}!',
  },
  {
    id: 'service_reminder',
    name: 'Service Reminder',
    message: 'Hi {{first_name}}, your vehicle is due for service. Book now: {{link}}',
  },
  {
    id: 'promo_alert',
    name: 'Promo Alert',
    message: 'Special offer at {{company_name}}! Limited time deals on select vehicles. Details: {{link}}',
  },
]

// Character limits
const SINGLE_SMS_LIMIT = 160
const CONCAT_SMS_LIMIT = 153 // Each segment after first is 153 chars

export function SMSNodeEditor({ node, onUpdate }: SMSNodeEditorProps) {
  const config = (node.config || {}) as SMSConfig
  const [showTemplates, setShowTemplates] = useState(false)

  const updateConfig = (updates: Partial<SMSConfig>) => {
    onUpdate({
      config: { ...config, ...updates },
    })
  }

  const insertMergeTag = (tag: string) => {
    const currentValue = config.message || ''
    updateConfig({ message: currentValue + tag })
  }

  const applyTemplate = (template: (typeof SMS_TEMPLATES)[0]) => {
    updateConfig({ message: template.message })
    setShowTemplates(false)
  }

  // Calculate character count and SMS segments
  const messageLength = (config.message || '').length
  const estimatedLength =
    messageLength +
    MERGE_TAGS.reduce((acc, tag) => {
      const count = (config.message || '').split(tag.tag).length - 1
      return acc + count * (tag.chars - tag.tag.length)
    }, 0)

  const smsSegments =
    estimatedLength <= SINGLE_SMS_LIMIT ? 1 : Math.ceil((estimatedLength - SINGLE_SMS_LIMIT) / CONCAT_SMS_LIMIT) + 1

  const charProgress = Math.min((messageLength / SINGLE_SMS_LIMIT) * 100, 100)

  const validateSMS = () => {
    const errors: string[] = []
    if (!config.message?.trim()) errors.push('Message is required')
    if (messageLength > 1600) errors.push('Message exceeds maximum length (1600 characters)')
    return errors
  }

  const errors = validateSMS()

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

      {/* Quick Templates */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Quick Templates</Label>
          <Button variant="ghost" size="sm" onClick={() => setShowTemplates(!showTemplates)}>
            {showTemplates ? 'Hide' : 'Show'} Templates
          </Button>
        </div>

        {showTemplates && (
          <div className="grid grid-cols-2 gap-2">
            {SMS_TEMPLATES.map((template) => (
              <button
                key={template.id}
                onClick={() => applyTemplate(template)}
                className="rounded-lg border p-2 text-left hover:bg-muted transition-colors"
              >
                <div className="text-sm font-medium">{template.name}</div>
                <div className="text-xs text-muted-foreground truncate">{template.message}</div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Message Input */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="sms-message">Message *</Label>
          <div className="flex items-center gap-2">
            <Badge variant={messageLength > SINGLE_SMS_LIMIT ? 'secondary' : 'outline'} className="text-xs">
              {messageLength} chars
            </Badge>
            <Badge variant="outline" className="text-xs">
              {smsSegments} SMS{smsSegments > 1 ? 's' : ''}
            </Badge>
          </div>
        </div>

        <Textarea
          id="sms-message"
          value={config.message || ''}
          onChange={(e) => updateConfig({ message: e.target.value })}
          placeholder="Enter your SMS message..."
          rows={4}
          maxLength={1600}
          className="resize-none"
        />

        {/* Character progress bar */}
        <div className="space-y-1">
          <Progress value={charProgress} className="h-1.5" />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{estimatedLength} estimated characters (with merge tags)</span>
            <span>{SINGLE_SMS_LIMIT} per SMS</span>
          </div>
        </div>

        {/* Cost estimate */}
        {smsSegments > 1 && (
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription className="text-xs">
              This message will be sent as {smsSegments} SMS segments. Cost: ~R{(smsSegments * 0.25).toFixed(2)} per
              recipient
            </AlertDescription>
          </Alert>
        )}

        {/* Merge Tags */}
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Insert Personalization</Label>
          <div className="flex flex-wrap gap-1">
            {MERGE_TAGS.map((tag) => (
              <Button
                key={tag.tag}
                variant="outline"
                size="sm"
                className="h-6 text-xs"
                onClick={() => insertMergeTag(tag.tag)}
              >
                {tag.label}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {/* Sender ID */}
      <div className="space-y-2">
        <Label htmlFor="sender-id">Sender ID</Label>
        <Input
          id="sender-id"
          value={config.senderId || ''}
          onChange={(e) => updateConfig({ senderId: e.target.value })}
          placeholder="e.g., AcmeMotors"
          maxLength={11}
        />
        <p className="text-xs text-muted-foreground">
          Alphanumeric sender ID (max 11 characters). Leave empty to use default.
        </p>
      </div>

      {/* Link Shortening */}
      <div className="flex items-center justify-between rounded-lg border p-3">
        <div>
          <Label>Shorten Links</Label>
          <p className="text-xs text-muted-foreground">Automatically shorten URLs to save characters</p>
        </div>
        <Switch
          checked={config.useShortLinks !== false}
          onCheckedChange={(checked) => updateConfig({ useShortLinks: checked })}
        />
      </div>

      {/* Advanced Options */}
      <Accordion type="single" collapsible>
        {/* AI Generation */}
        <AccordionItem value="ai">
          <AccordionTrigger className="text-sm">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-purple-500" />
              AI Message Generation
            </div>
          </AccordionTrigger>
          <AccordionContent className="space-y-4 pt-2">
            <div className="flex items-center justify-between">
              <div>
                <Label>Generate with AI</Label>
                <p className="text-xs text-muted-foreground">Let AI create an optimized SMS message</p>
              </div>
              <Switch checked={config.useAI || false} onCheckedChange={(checked) => updateConfig({ useAI: checked })} />
            </div>

            {config.useAI && (
              <div className="space-y-2">
                <Label htmlFor="ai-prompt">What should the SMS be about?</Label>
                <Textarea
                  id="ai-prompt"
                  value={config.aiPrompt || ''}
                  onChange={(e) => updateConfig({ aiPrompt: e.target.value })}
                  placeholder="e.g., Remind customers about their upcoming service appointment"
                  rows={2}
                />
              </div>
            )}
          </AccordionContent>
        </AccordionItem>

        {/* Send Window */}
        <AccordionItem value="timing">
          <AccordionTrigger className="text-sm">Send Window</AccordionTrigger>
          <AccordionContent className="space-y-4 pt-2">
            <div className="flex items-center justify-between">
              <div>
                <Label>Respect Business Hours</Label>
                <p className="text-xs text-muted-foreground">Only send during specified hours</p>
              </div>
              <Switch
                checked={config.scheduleSend || false}
                onCheckedChange={(checked) => updateConfig({ scheduleSend: checked })}
              />
            </div>

            {config.scheduleSend && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Start Hour</Label>
                  <Select
                    value={String(config.sendWindow?.startHour || 8)}
                    onValueChange={(v) =>
                      updateConfig({
                        sendWindow: {
                          ...config.sendWindow,
                          startHour: parseInt(v),
                          endHour: config.sendWindow?.endHour || 18,
                          timezone: config.sendWindow?.timezone || 'Africa/Johannesburg',
                        },
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 24 }, (_, i) => (
                        <SelectItem key={i} value={String(i)}>
                          {i.toString().padStart(2, '0')}:00
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>End Hour</Label>
                  <Select
                    value={String(config.sendWindow?.endHour || 18)}
                    onValueChange={(v) =>
                      updateConfig({
                        sendWindow: {
                          ...config.sendWindow,
                          endHour: parseInt(v),
                          startHour: config.sendWindow?.startHour || 8,
                          timezone: config.sendWindow?.timezone || 'Africa/Johannesburg',
                        },
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 24 }, (_, i) => (
                        <SelectItem key={i} value={String(i)}>
                          {i.toString().padStart(2, '0')}:00
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      {/* Preview */}
      <div className="rounded-lg border bg-muted/50 p-4">
        <div className="flex items-center gap-2 mb-2">
          <MessageSquare className="h-4 w-4" />
          <span className="text-sm font-medium">Preview</span>
        </div>
        <div className="rounded-lg bg-green-100 dark:bg-green-900/30 p-3 max-w-[280px]">
          <p className="text-sm whitespace-pre-wrap">
            {(config.message || 'Your message will appear here...').replace(/\{\{[^}]+\}\}/g, '[...]')}
          </p>
        </div>
      </div>

      {/* Validation Summary */}
      {errors.length === 0 && config.message && (
        <div className="flex items-center gap-2 text-sm text-green-600">
          <CheckCircle2 className="h-4 w-4" />
          SMS node configured correctly
        </div>
      )}
    </div>
  )
}

export default SMSNodeEditor
