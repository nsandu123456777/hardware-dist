/**
 * Email Node Editor
 *
 * Configuration panel for email nodes in the workflow builder.
 * Supports template selection, subject/body editing, tracking options, and AI generation.
 */

import { useState } from 'react'
import { Mail, Sparkles, Eye, Code2, AlertCircle, CheckCircle2 } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Alert, AlertDescription } from '@/components/ui/alert'
import type { WorkflowNode } from '@/types/marketing-hub'

interface EmailConfig {
  templateId?: string
  subject?: string
  body?: string
  fromName?: string
  replyTo?: string
  trackOpens?: boolean
  trackClicks?: boolean
  preheader?: string
  useAI?: boolean
  aiPrompt?: string
  aiTone?: 'professional' | 'casual' | 'urgent' | 'friendly'
}

interface EmailNodeEditorProps {
  node: WorkflowNode
  onUpdate: (updates: Partial<WorkflowNode>) => void
}

// Mock email templates - in production, these would come from API
const EMAIL_TEMPLATES = [
  { id: 'welcome', name: 'Welcome Email', subject: 'Welcome to {{company_name}}!', category: 'onboarding' },
  { id: 'follow_up', name: 'Follow Up', subject: 'Following up on your inquiry', category: 'sales' },
  { id: 'promotional', name: 'Promotional Offer', subject: 'Special offer just for you', category: 'marketing' },
  {
    id: 'test_drive_confirm',
    name: 'Test Drive Confirmation',
    subject: 'Your test drive is confirmed',
    category: 'automotive',
  },
  {
    id: 'service_reminder',
    name: 'Service Reminder',
    subject: 'Time for your vehicle service',
    category: 'automotive',
  },
  { id: 'quote_sent', name: 'Quote Sent', subject: 'Your quote from {{company_name}}', category: 'sales' },
  { id: 'deal_update', name: 'Deal Update', subject: 'Update on your vehicle purchase', category: 'sales' },
  {
    id: 'birthday',
    name: 'Birthday Greeting',
    subject: 'Happy Birthday from {{company_name}}!',
    category: 'engagement',
  },
]

// Available merge tags for personalization
const MERGE_TAGS = [
  { tag: '{{first_name}}', label: 'First Name' },
  { tag: '{{last_name}}', label: 'Last Name' },
  { tag: '{{email}}', label: 'Email' },
  { tag: '{{phone}}', label: 'Phone' },
  { tag: '{{company_name}}', label: 'Company Name' },
  { tag: '{{vehicle_make}}', label: 'Vehicle Make' },
  { tag: '{{vehicle_model}}', label: 'Vehicle Model' },
  { tag: '{{vehicle_year}}', label: 'Vehicle Year' },
  { tag: '{{deal_value}}', label: 'Deal Value' },
  { tag: '{{sales_rep_name}}', label: 'Sales Rep Name' },
]

export function EmailNodeEditor({ node, onUpdate }: EmailNodeEditorProps) {
  const config = (node.config || {}) as EmailConfig
  const [activeTab, setActiveTab] = useState<'template' | 'custom'>('template')
  const [showPreview, setShowPreview] = useState(false)

  const updateConfig = (updates: Partial<EmailConfig>) => {
    onUpdate({
      config: { ...config, ...updates },
    })
  }

  const insertMergeTag = (tag: string, field: 'subject' | 'body') => {
    const currentValue = config[field] || ''
    updateConfig({ [field]: currentValue + tag })
  }

  const selectedTemplate = EMAIL_TEMPLATES.find((t) => t.id === config.templateId)

  const validateEmail = () => {
    const errors: string[] = []
    if (!config.subject?.trim()) errors.push('Subject is required')
    if (!config.body?.trim() && !config.templateId) errors.push('Email body is required')
    return errors
  }

  const errors = validateEmail()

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

      {/* Template vs Custom Toggle */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'template' | 'custom')}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="template">Use Template</TabsTrigger>
          <TabsTrigger value="custom">Custom Email</TabsTrigger>
        </TabsList>

        <TabsContent value="template" className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label>Email Template</Label>
            <Select
              value={config.templateId || ''}
              onValueChange={(v) => {
                const template = EMAIL_TEMPLATES.find((t) => t.id === v)
                updateConfig({
                  templateId: v,
                  subject: template?.subject || config.subject,
                })
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a template" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(
                  EMAIL_TEMPLATES.reduce(
                    (acc, t) => {
                      if (!acc[t.category]) acc[t.category] = []
                      acc[t.category].push(t)
                      return acc
                    },
                    {} as Record<string, typeof EMAIL_TEMPLATES>
                  )
                ).map(([category, templates]) => (
                  <div key={category}>
                    <div className="px-2 py-1 text-xs font-medium text-muted-foreground capitalize">{category}</div>
                    {templates.map((template) => (
                      <SelectItem key={template.id} value={template.id}>
                        <div className="flex items-center gap-2">
                          <Mail className="h-3 w-3" />
                          {template.name}
                        </div>
                      </SelectItem>
                    ))}
                  </div>
                ))}
              </SelectContent>
            </Select>
            {selectedTemplate && (
              <p className="text-xs text-muted-foreground">Default subject: {selectedTemplate.subject}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="subject-override">Subject Override (optional)</Label>
            <Input
              id="subject-override"
              value={config.subject || ''}
              onChange={(e) => updateConfig({ subject: e.target.value })}
              placeholder="Leave empty to use template subject"
            />
          </div>
        </TabsContent>

        <TabsContent value="custom" className="space-y-4 mt-4">
          {/* Subject Line */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="email-subject">Subject Line *</Label>
              <Badge variant="outline" className="text-xs">
                {(config.subject || '').length}/100
              </Badge>
            </div>
            <Input
              id="email-subject"
              value={config.subject || ''}
              onChange={(e) => updateConfig({ subject: e.target.value })}
              placeholder="Enter email subject"
              maxLength={100}
            />
            <div className="flex flex-wrap gap-1">
              {MERGE_TAGS.slice(0, 4).map((tag) => (
                <Button
                  key={tag.tag}
                  variant="outline"
                  size="sm"
                  className="h-6 text-xs"
                  onClick={() => insertMergeTag(tag.tag, 'subject')}
                >
                  {tag.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Preheader */}
          <div className="space-y-2">
            <Label htmlFor="preheader">Preheader Text</Label>
            <Input
              id="preheader"
              value={config.preheader || ''}
              onChange={(e) => updateConfig({ preheader: e.target.value })}
              placeholder="Preview text shown in inbox"
              maxLength={150}
            />
            <p className="text-xs text-muted-foreground">This appears after the subject in the inbox preview</p>
          </div>

          {/* Email Body */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="email-body">Email Body *</Label>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" className="h-7" onClick={() => setShowPreview(!showPreview)}>
                  {showPreview ? <Code2 className="h-3 w-3 mr-1" /> : <Eye className="h-3 w-3 mr-1" />}
                  {showPreview ? 'Edit' : 'Preview'}
                </Button>
              </div>
            </div>

            {showPreview ? (
              <div className="min-h-[200px] rounded-md border bg-white p-4 prose prose-sm max-w-none">
                <div dangerouslySetInnerHTML={{ __html: config.body || '<p>No content</p>' }} />
              </div>
            ) : (
              <Textarea
                id="email-body"
                value={config.body || ''}
                onChange={(e) => updateConfig({ body: e.target.value })}
                placeholder="Enter email content (HTML supported)"
                rows={8}
                className="font-mono text-sm"
              />
            )}

            <div className="flex flex-wrap gap-1">
              {MERGE_TAGS.map((tag) => (
                <Button
                  key={tag.tag}
                  variant="outline"
                  size="sm"
                  className="h-6 text-xs"
                  onClick={() => insertMergeTag(tag.tag, 'body')}
                >
                  {tag.label}
                </Button>
              ))}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* AI Content Generation */}
      <Accordion type="single" collapsible>
        <AccordionItem value="ai">
          <AccordionTrigger className="text-sm">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-purple-500" />
              AI Content Generation
            </div>
          </AccordionTrigger>
          <AccordionContent className="space-y-4 pt-2">
            <div className="flex items-center justify-between">
              <div>
                <Label>Generate with AI</Label>
                <p className="text-xs text-muted-foreground">Let AI create or enhance your email content</p>
              </div>
              <Switch checked={config.useAI || false} onCheckedChange={(checked) => updateConfig({ useAI: checked })} />
            </div>

            {config.useAI && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="ai-prompt">What should the email be about?</Label>
                  <Textarea
                    id="ai-prompt"
                    value={config.aiPrompt || ''}
                    onChange={(e) => updateConfig({ aiPrompt: e.target.value })}
                    placeholder="e.g., Write a follow-up email for customers who test drove a vehicle but haven't purchased yet"
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Tone</Label>
                  <Select
                    value={config.aiTone || 'professional'}
                    onValueChange={(v) => updateConfig({ aiTone: v as EmailConfig['aiTone'] })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="professional">Professional</SelectItem>
                      <SelectItem value="casual">Casual & Friendly</SelectItem>
                      <SelectItem value="urgent">Urgent</SelectItem>
                      <SelectItem value="friendly">Warm & Personal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
          </AccordionContent>
        </AccordionItem>

        {/* Sender Settings */}
        <AccordionItem value="sender">
          <AccordionTrigger className="text-sm">Sender Settings</AccordionTrigger>
          <AccordionContent className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label htmlFor="from-name">From Name</Label>
              <Input
                id="from-name"
                value={config.fromName || ''}
                onChange={(e) => updateConfig({ fromName: e.target.value })}
                placeholder="e.g., John from Acme Motors"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="reply-to">Reply-To Email</Label>
              <Input
                id="reply-to"
                type="email"
                value={config.replyTo || ''}
                onChange={(e) => updateConfig({ replyTo: e.target.value })}
                placeholder="replies@example.com"
              />
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Tracking Options */}
        <AccordionItem value="tracking">
          <AccordionTrigger className="text-sm">Tracking Options</AccordionTrigger>
          <AccordionContent className="space-y-4 pt-2">
            <div className="flex items-center justify-between">
              <div>
                <Label>Track Opens</Label>
                <p className="text-xs text-muted-foreground">Track when recipients open the email</p>
              </div>
              <Switch
                checked={config.trackOpens !== false}
                onCheckedChange={(checked) => updateConfig({ trackOpens: checked })}
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label>Track Clicks</Label>
                <p className="text-xs text-muted-foreground">Track link clicks in the email</p>
              </div>
              <Switch
                checked={config.trackClicks !== false}
                onCheckedChange={(checked) => updateConfig({ trackClicks: checked })}
              />
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      {/* Validation Summary */}
      {errors.length === 0 && (config.subject || config.templateId) && (
        <div className="flex items-center gap-2 text-sm text-green-600">
          <CheckCircle2 className="h-4 w-4" />
          Email node configured correctly
        </div>
      )}
    </div>
  )
}

export default EmailNodeEditor
