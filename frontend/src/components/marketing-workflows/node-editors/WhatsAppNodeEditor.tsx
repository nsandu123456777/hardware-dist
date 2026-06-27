/**
 * WhatsApp Node Editor
 *
 * Configuration panel for WhatsApp nodes in the workflow builder.
 * Supports template selection and parameter mapping for WhatsApp Business API.
 */

import { useState } from 'react'
import { Phone, AlertCircle, CheckCircle2, Info } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
// import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { WorkflowNode } from '@/types/marketing-hub'

interface WhatsAppConfig {
  messageType?: 'template' | 'text'
  templateName?: string
  templateLanguage?: string
  templateParams?: Record<string, string>
  headerParams?: Record<string, string>
  bodyParams?: Record<string, string>
  buttonParams?: Record<string, string>
  message?: string
  mediaUrl?: string
  mediaType?: 'image' | 'video' | 'document'
}

interface WhatsAppNodeEditorProps {
  node: WorkflowNode
  onUpdate: (updates: Partial<WorkflowNode>) => void
}

// Template component type
interface TemplateComponent {
  type: 'HEADER' | 'BODY' | 'FOOTER' | 'BUTTONS'
  format?: 'TEXT' | 'IMAGE'
  text?: string
  buttons?: Array<{ type: string; text: string; url?: string }>
}

// WhatsApp Business API approved templates
// In production, these would come from the WhatsApp Business API
const WHATSAPP_TEMPLATES: Array<{
  id: string
  name: string
  language: string
  category: string
  components: TemplateComponent[]
  params: { header?: string[]; body?: string[]; button?: string[] }
}> = [
  {
    id: 'welcome_message',
    name: 'Welcome Message',
    language: 'en',
    category: 'MARKETING',
    components: [
      {
        type: 'BODY',
        text: "Hi {{1}}, welcome to {{2}}! We're excited to have you. Let us know if you have any questions.",
      },
    ],
    params: { body: ['first_name', 'company_name'] },
  },
  {
    id: 'appointment_reminder',
    name: 'Appointment Reminder',
    language: 'en',
    category: 'UTILITY',
    components: [
      {
        type: 'BODY',
        text: 'Hi {{1}}, this is a reminder about your appointment on {{2}} at {{3}}. Reply YES to confirm or NO to reschedule.',
      },
    ],
    params: { body: ['first_name', 'date', 'time'] },
  },
  {
    id: 'test_drive_confirmation',
    name: 'Test Drive Confirmation',
    language: 'en',
    category: 'UTILITY',
    components: [
      { type: 'HEADER', format: 'TEXT', text: 'Test Drive Confirmed!' },
      {
        type: 'BODY',
        text: 'Hi {{1}}, your test drive for the {{2}} is confirmed for {{3}}. Looking forward to seeing you at {{4}}!',
      },
      { type: 'FOOTER', text: 'Reply CANCEL to cancel your booking' },
    ],
    params: { body: ['first_name', 'vehicle', 'date_time', 'location'] },
  },
  {
    id: 'service_reminder',
    name: 'Service Reminder',
    language: 'en',
    category: 'UTILITY',
    components: [
      {
        type: 'BODY',
        text: 'Hi {{1}}, your {{2}} is due for its scheduled service. Book now at {{3}} or call us at {{4}}.',
      },
    ],
    params: { body: ['first_name', 'vehicle', 'booking_link', 'phone'] },
  },
  {
    id: 'promotion_alert',
    name: 'Promotion Alert',
    language: 'en',
    category: 'MARKETING',
    components: [
      { type: 'HEADER', format: 'IMAGE' },
      { type: 'BODY', text: "{{1}}, exclusive offer just for you! {{2}}. Valid until {{3}}. Don't miss out!" },
      { type: 'BUTTONS', buttons: [{ type: 'URL', text: 'View Offer', url: '{{1}}' }] },
    ],
    params: { header: ['image_url'], body: ['first_name', 'offer_text', 'expiry_date'], button: ['offer_url'] },
  },
  {
    id: 'quote_follow_up',
    name: 'Quote Follow Up',
    language: 'en',
    category: 'MARKETING',
    components: [
      {
        type: 'BODY',
        text: "Hi {{1}}, following up on your quote for the {{2}}. Have any questions? I'm here to help! - {{3}}",
      },
    ],
    params: { body: ['first_name', 'vehicle', 'sales_rep'] },
  },
]

// Available data fields for parameter mapping
const DATA_FIELDS = [
  { value: 'contact.firstName', label: 'First Name' },
  { value: 'contact.lastName', label: 'Last Name' },
  { value: 'contact.email', label: 'Email' },
  { value: 'contact.phone', label: 'Phone' },
  { value: 'company.name', label: 'Company Name' },
  { value: 'vehicle.make', label: 'Vehicle Make' },
  { value: 'vehicle.model', label: 'Vehicle Model' },
  { value: 'vehicle.year', label: 'Vehicle Year' },
  { value: 'vehicle.fullName', label: 'Vehicle (Full)' },
  { value: 'deal.value', label: 'Deal Value' },
  { value: 'appointment.date', label: 'Appointment Date' },
  { value: 'appointment.time', label: 'Appointment Time' },
  { value: 'appointment.dateTime', label: 'Appointment Date & Time' },
  { value: 'salesRep.name', label: 'Sales Rep Name' },
  { value: 'salesRep.phone', label: 'Sales Rep Phone' },
  { value: 'branch.name', label: 'Branch Name' },
  { value: 'branch.address', label: 'Branch Address' },
  { value: 'branch.phone', label: 'Branch Phone' },
  { value: 'custom', label: 'Custom Value' },
]

export function WhatsAppNodeEditor({ node, onUpdate }: WhatsAppNodeEditorProps) {
  const config = (node.config || {}) as WhatsAppConfig
  const [customValues, setCustomValues] = useState<Record<string, string>>({})

  const updateConfig = (updates: Partial<WhatsAppConfig>) => {
    onUpdate({
      config: { ...config, ...updates },
    })
  }

  const selectedTemplate = WHATSAPP_TEMPLATES.find((t) => t.id === config.templateName)

  const updateParam = (section: 'body' | 'header' | 'button', index: number, value: string) => {
    const paramKey = `${section}Params`
    const currentParams = (config[paramKey as keyof WhatsAppConfig] as Record<string, string>) || {}
    updateConfig({
      [paramKey]: { ...currentParams, [index]: value },
    })
  }

  const validateWhatsApp = () => {
    const errors: string[] = []
    if (config.messageType === 'template' && !config.templateName) {
      errors.push('Please select a template')
    }
    if (config.messageType === 'text' && !config.message?.trim()) {
      errors.push('Message is required')
    }
    return errors
  }

  const errors = validateWhatsApp()

  return (
    <div className="space-y-6">
      {/* WhatsApp Info */}
      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription className="text-xs">
          WhatsApp Business API requires pre-approved message templates for outbound messages. Only template messages
          can be sent to contacts who haven't messaged you in the last 24 hours.
        </AlertDescription>
      </Alert>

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

      {/* Message Type Toggle */}
      <Tabs
        value={config.messageType || 'template'}
        onValueChange={(v) => updateConfig({ messageType: v as 'template' | 'text' })}
      >
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="template">Template Message</TabsTrigger>
          <TabsTrigger value="text">Free Text (24hr)</TabsTrigger>
        </TabsList>

        <TabsContent value="template" className="space-y-4 mt-4">
          {/* Template Selection */}
          <div className="space-y-2">
            <Label>Select Template</Label>
            <Select
              value={config.templateName || ''}
              onValueChange={(v) => {
                const template = WHATSAPP_TEMPLATES.find((t) => t.id === v)
                updateConfig({
                  templateName: v,
                  templateLanguage: template?.language || 'en',
                  bodyParams: {},
                  headerParams: {},
                  buttonParams: {},
                })
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a template" />
              </SelectTrigger>
              <SelectContent>
                {WHATSAPP_TEMPLATES.map((template) => (
                  <SelectItem key={template.id} value={template.id}>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">
                        {template.category}
                      </Badge>
                      {template.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Template Preview & Parameter Mapping */}
          {selectedTemplate && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Phone className="h-4 w-4" />
                  Template Preview
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Template components preview */}
                <div className="rounded-lg bg-green-50 dark:bg-green-900/20 p-4 space-y-2">
                  {selectedTemplate.components.map((component, i) => (
                    <div key={i}>
                      {component.type === 'HEADER' && (
                        <div className="font-semibold text-sm">
                          {component.format === 'IMAGE' ? '[Image Header]' : component.text}
                        </div>
                      )}
                      {component.type === 'BODY' && <p className="text-sm whitespace-pre-wrap">{component.text}</p>}
                      {component.type === 'FOOTER' && (
                        <p className="text-xs text-muted-foreground mt-2">{component.text}</p>
                      )}
                      {component.type === 'BUTTONS' && (
                        <div className="mt-2 flex gap-2">
                          {component.buttons?.map((btn, bi) => (
                            <Badge key={bi} variant="secondary">
                              {btn.text}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Parameter mapping */}
                <div className="space-y-4">
                  <Label className="text-sm font-medium">Map Parameters</Label>

                  {/* Body parameters */}
                  {selectedTemplate.params.body && selectedTemplate.params.body.length > 0 && (
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">Body Parameters</Label>
                      {selectedTemplate.params.body.map((param, index) => (
                        <div key={index} className="flex items-center gap-2">
                          <Badge variant="outline" className="shrink-0">
                            {`{{${index + 1}}}`}
                          </Badge>
                          <span className="text-xs text-muted-foreground shrink-0 w-24">{param}</span>
                          <Select
                            value={(config.bodyParams as Record<string, string>)?.[index] || ''}
                            onValueChange={(v) => updateParam('body', index, v)}
                          >
                            <SelectTrigger className="h-8">
                              <SelectValue placeholder="Select field" />
                            </SelectTrigger>
                            <SelectContent>
                              {DATA_FIELDS.map((field) => (
                                <SelectItem key={field.value} value={field.value}>
                                  {field.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {(config.bodyParams as Record<string, string>)?.[index] === 'custom' && (
                            <Input
                              value={customValues[`body_${index}`] || ''}
                              onChange={(e) => {
                                setCustomValues((prev) => ({ ...prev, [`body_${index}`]: e.target.value }))
                                updateParam('body', index, `custom:${e.target.value}`)
                              }}
                              placeholder="Custom value"
                              className="h-8"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Header parameters (for media templates) */}
                  {selectedTemplate.params.header && selectedTemplate.params.header.length > 0 && (
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">Header Parameters</Label>
                      {selectedTemplate.params.header.map((param, index) => (
                        <div key={index} className="flex items-center gap-2">
                          <Badge variant="outline" className="shrink-0">
                            Header
                          </Badge>
                          <span className="text-xs text-muted-foreground shrink-0 w-24">{param}</span>
                          <Input
                            value={(config.headerParams as Record<string, string>)?.[index] || ''}
                            onChange={(e) => updateParam('header', index, e.target.value)}
                            placeholder={param === 'image_url' ? 'https://...' : 'Enter value'}
                            className="h-8"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Button parameters */}
                  {selectedTemplate.params.button && selectedTemplate.params.button.length > 0 && (
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">Button Parameters</Label>
                      {selectedTemplate.params.button.map((param, index) => (
                        <div key={index} className="flex items-center gap-2">
                          <Badge variant="outline" className="shrink-0">
                            Button
                          </Badge>
                          <span className="text-xs text-muted-foreground shrink-0 w-24">{param}</span>
                          <Input
                            value={(config.buttonParams as Record<string, string>)?.[index] || ''}
                            onChange={(e) => updateParam('button', index, e.target.value)}
                            placeholder="https://..."
                            className="h-8"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="text" className="space-y-4 mt-4">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="text-xs">
              Free text messages can only be sent to contacts who have messaged you within the last 24 hours.
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <Label htmlFor="wa-message">Message</Label>
            <Textarea
              id="wa-message"
              value={config.message || ''}
              onChange={(e) => updateConfig({ message: e.target.value })}
              placeholder="Enter your message..."
              rows={4}
              maxLength={4096}
            />
            <p className="text-xs text-muted-foreground">{(config.message || '').length}/4096 characters</p>
          </div>

          {/* Media attachment */}
          <div className="space-y-2">
            <Label>Attach Media (optional)</Label>
            <div className="grid grid-cols-3 gap-2">
              {(['image', 'video', 'document'] as const).map((type) => (
                <button
                  key={type}
                  onClick={() => updateConfig({ mediaType: config.mediaType === type ? undefined : type })}
                  className={`rounded-lg border p-2 text-center transition-colors ${
                    config.mediaType === type ? 'border-primary bg-primary/5' : 'hover:bg-muted'
                  }`}
                >
                  <span className="text-sm capitalize">{type}</span>
                </button>
              ))}
            </div>

            {config.mediaType && (
              <Input
                value={config.mediaUrl || ''}
                onChange={(e) => updateConfig({ mediaUrl: e.target.value })}
                placeholder={`Enter ${config.mediaType} URL`}
              />
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Validation Summary */}
      {errors.length === 0 && (config.templateName || config.message) && (
        <div className="flex items-center gap-2 text-sm text-green-600">
          <CheckCircle2 className="h-4 w-4" />
          WhatsApp node configured correctly
        </div>
      )}
    </div>
  )
}

export default WhatsAppNodeEditor
