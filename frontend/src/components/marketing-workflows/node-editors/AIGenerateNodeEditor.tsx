/**
 * AI Generate Node Editor
 *
 * Configuration panel for AI content generation nodes in the workflow builder.
 * Supports generating copy, subject lines, images, and personalized content.
 */

import { Sparkles, AlertCircle, CheckCircle2, FileText, Image, Mail, MessageSquare } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import type { WorkflowNode } from '@/types/marketing-hub'

interface AIGenerateConfig {
  generationType?: 'copy' | 'subject_line' | 'sms' | 'image'
  prompt?: string
  tone?: 'professional' | 'casual' | 'urgent' | 'friendly' | 'persuasive'
  maxLength?: number
  outputVariable?: string
  // Image-specific
  imageStyle?: string
  imageWidth?: number
  imageHeight?: number
  // Advanced
  model?: string
  temperature?: number
  useContext?: boolean
  contextFields?: string[]
}

interface AIGenerateNodeEditorProps {
  node: WorkflowNode
  onUpdate: (updates: Partial<WorkflowNode>) => void
}

// Generation types
const GENERATION_TYPES = [
  {
    value: 'copy',
    label: 'Marketing Copy',
    description: 'Generate email body, landing page copy, etc.',
    icon: FileText,
  },
  { value: 'subject_line', label: 'Subject Line', description: 'Generate email subject lines', icon: Mail },
  { value: 'sms', label: 'SMS Message', description: 'Generate short SMS messages', icon: MessageSquare },
  { value: 'image', label: 'Image', description: 'Generate marketing images', icon: Image },
]

// Tone options
const TONES = [
  { value: 'professional', label: 'Professional', description: 'Formal, business-appropriate' },
  { value: 'casual', label: 'Casual', description: 'Relaxed, conversational' },
  { value: 'friendly', label: 'Friendly', description: 'Warm, personable' },
  { value: 'urgent', label: 'Urgent', description: 'Time-sensitive, action-oriented' },
  { value: 'persuasive', label: 'Persuasive', description: 'Compelling, sales-focused' },
]

// Image styles
const IMAGE_STYLES = [
  { value: 'photo_realistic', label: 'Photo Realistic' },
  { value: 'illustration', label: 'Illustration' },
  { value: 'minimalist', label: 'Minimalist' },
  { value: 'corporate', label: 'Corporate' },
  { value: 'automotive', label: 'Automotive' },
  { value: 'lifestyle', label: 'Lifestyle' },
]

// Context fields available
const CONTEXT_FIELDS = [
  { value: 'contact.firstName', label: 'First Name' },
  { value: 'contact.lastName', label: 'Last Name' },
  { value: 'contact.company', label: 'Company' },
  { value: 'contact.lifecycleStage', label: 'Lifecycle Stage' },
  { value: 'vehicle.make', label: 'Vehicle Make' },
  { value: 'vehicle.model', label: 'Vehicle Model' },
  { value: 'vehicle.year', label: 'Vehicle Year' },
  { value: 'vehicle.price', label: 'Vehicle Price' },
  { value: 'deal.value', label: 'Deal Value' },
  { value: 'deal.stage', label: 'Deal Stage' },
  { value: 'branch.name', label: 'Branch Name' },
  { value: 'previousInteraction', label: 'Previous Interaction' },
]

export function AIGenerateNodeEditor({ node, onUpdate }: AIGenerateNodeEditorProps) {
  const config = (node.config || {
    generationType: 'copy',
    outputVariable: 'ai_generated_content',
    tone: 'professional',
    useContext: true,
  }) as AIGenerateConfig

  const updateConfig = (updates: Partial<AIGenerateConfig>) => {
    onUpdate({
      config: { ...config, ...updates },
    })
  }

  const validateAIGenerate = () => {
    const errors: string[] = []
    if (!config.generationType) errors.push('Select a generation type')
    if (!config.prompt?.trim()) errors.push('Enter a prompt')
    if (!config.outputVariable?.trim()) errors.push('Specify an output variable name')
    if (config.generationType === 'image') {
      if (!config.imageWidth || !config.imageHeight) {
        errors.push('Specify image dimensions')
      }
    }
    return errors
  }

  const errors = validateAIGenerate()
  const selectedType = GENERATION_TYPES.find((t) => t.value === config.generationType)
  const TypeIcon = selectedType?.icon || FileText

  return (
    <div className="space-y-6">
      {/* Info Banner */}
      <Alert>
        <Sparkles className="h-4 w-4 text-purple-500" />
        <AlertDescription className="text-xs">
          AI-generated content will be created at runtime using the latest context data. The output will be stored in a
          variable for use in subsequent nodes.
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

      {/* Generation Type */}
      <div className="space-y-2">
        <Label>Generation Type</Label>
        <div className="grid grid-cols-2 gap-2">
          {GENERATION_TYPES.map((type) => (
            <button
              key={type.value}
              onClick={() => updateConfig({ generationType: type.value as AIGenerateConfig['generationType'] })}
              className={`flex items-center gap-2 rounded-lg border p-3 text-left transition-colors ${
                config.generationType === type.value ? 'border-primary bg-primary/5' : 'hover:bg-muted'
              }`}
            >
              <type.icon className="h-4 w-4 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-medium truncate">{type.label}</div>
                <div className="text-xs text-muted-foreground truncate">{type.description}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Prompt */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="ai-prompt">Prompt *</Label>
          <Badge variant="outline" className="text-xs">
            {(config.prompt || '').length} chars
          </Badge>
        </div>
        <Textarea
          id="ai-prompt"
          value={config.prompt || ''}
          onChange={(e) => updateConfig({ prompt: e.target.value })}
          placeholder={
            config.generationType === 'subject_line'
              ? 'Write a compelling subject line for a follow-up email to a customer who recently test drove a vehicle...'
              : config.generationType === 'sms'
                ? 'Write a brief SMS reminder for an upcoming service appointment...'
                : config.generationType === 'image'
                  ? 'Create a professional automotive marketing image showing...'
                  : 'Write marketing copy for an email about our latest vehicle promotion...'
          }
          rows={4}
        />
        <p className="text-xs text-muted-foreground">
          Describe what you want the AI to generate. Be specific about tone, style, and purpose.
        </p>
      </div>

      {/* Tone Selection (for text generation) */}
      {config.generationType !== 'image' && (
        <div className="space-y-2">
          <Label>Tone</Label>
          <Select
            value={config.tone || 'professional'}
            onValueChange={(v) => updateConfig({ tone: v as AIGenerateConfig['tone'] })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TONES.map((tone) => (
                <SelectItem key={tone.value} value={tone.value}>
                  <div>
                    <div className="font-medium">{tone.label}</div>
                    <div className="text-xs text-muted-foreground">{tone.description}</div>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Max Length (for text generation) */}
      {config.generationType !== 'image' && (
        <div className="space-y-2">
          <Label htmlFor="max-length">Max Length (characters)</Label>
          <Input
            id="max-length"
            type="number"
            min={10}
            max={config.generationType === 'sms' ? 160 : 5000}
            value={config.maxLength || ''}
            onChange={(e) => updateConfig({ maxLength: parseInt(e.target.value) || undefined })}
            placeholder={
              config.generationType === 'subject_line' ? '100' : config.generationType === 'sms' ? '160' : '500'
            }
          />
          <p className="text-xs text-muted-foreground">
            {config.generationType === 'sms'
              ? 'Recommended: 160 characters for single SMS'
              : 'Leave empty for automatic length'}
          </p>
        </div>
      )}

      {/* Image Settings */}
      {config.generationType === 'image' && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Image Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Style</Label>
              <Select
                value={config.imageStyle || 'photo_realistic'}
                onValueChange={(v) => updateConfig({ imageStyle: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {IMAGE_STYLES.map((style) => (
                    <SelectItem key={style.value} value={style.value}>
                      {style.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Width (px)</Label>
                <Input
                  type="number"
                  min={256}
                  max={2048}
                  value={config.imageWidth || ''}
                  onChange={(e) => updateConfig({ imageWidth: parseInt(e.target.value) || undefined })}
                  placeholder="1024"
                />
              </div>
              <div className="space-y-2">
                <Label>Height (px)</Label>
                <Input
                  type="number"
                  min={256}
                  max={2048}
                  value={config.imageHeight || ''}
                  onChange={(e) => updateConfig({ imageHeight: parseInt(e.target.value) || undefined })}
                  placeholder="1024"
                />
              </div>
            </div>

            {/* Preset dimensions */}
            <div className="flex flex-wrap gap-2">
              {[
                { w: 1024, h: 1024, label: 'Square' },
                { w: 1200, h: 628, label: 'Social' },
                { w: 1920, h: 1080, label: 'HD' },
                { w: 600, h: 400, label: 'Email' },
              ].map((preset) => (
                <Badge
                  key={preset.label}
                  variant="outline"
                  className="cursor-pointer"
                  onClick={() => updateConfig({ imageWidth: preset.w, imageHeight: preset.h })}
                >
                  {preset.label} ({preset.w}x{preset.h})
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Output Variable */}
      <div className="space-y-2">
        <Label htmlFor="output-var">Output Variable Name *</Label>
        <Input
          id="output-var"
          value={config.outputVariable || ''}
          onChange={(e) => updateConfig({ outputVariable: e.target.value.replace(/[^a-zA-Z0-9_]/g, '_') })}
          placeholder="ai_generated_content"
        />
        <p className="text-xs text-muted-foreground">
          Use this variable in subsequent nodes:{' '}
          <code className="bg-muted px-1 rounded">{`{{${config.outputVariable || 'ai_generated_content'}}}`}</code>
        </p>
      </div>

      {/* Context Settings */}
      <Accordion type="single" collapsible>
        <AccordionItem value="context">
          <AccordionTrigger className="text-sm">Context & Personalization</AccordionTrigger>
          <AccordionContent className="space-y-4 pt-2">
            <div className="flex items-center justify-between">
              <div>
                <Label>Use Contact Context</Label>
                <p className="text-xs text-muted-foreground">Include contact/deal data for personalization</p>
              </div>
              <Switch
                checked={config.useContext !== false}
                onCheckedChange={(checked) => updateConfig({ useContext: checked })}
              />
            </div>

            {config.useContext !== false && (
              <div className="space-y-2">
                <Label className="text-xs">Context Fields to Include</Label>
                <div className="grid grid-cols-2 gap-1">
                  {CONTEXT_FIELDS.map((field) => (
                    <label key={field.value} className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={(config.contextFields || []).includes(field.value)}
                        onChange={(e) => {
                          const current = config.contextFields || []
                          if (e.target.checked) {
                            updateConfig({ contextFields: [...current, field.value] })
                          } else {
                            updateConfig({ contextFields: current.filter((f) => f !== field.value) })
                          }
                        }}
                        className="rounded"
                      />
                      {field.label}
                    </label>
                  ))}
                </div>
              </div>
            )}
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="advanced">
          <AccordionTrigger className="text-sm">Advanced Settings</AccordionTrigger>
          <AccordionContent className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label>Temperature</Label>
              <Input
                type="number"
                min={0}
                max={1}
                step={0.1}
                value={config.temperature ?? 0.7}
                onChange={(e) => updateConfig({ temperature: parseFloat(e.target.value) })}
              />
              <p className="text-xs text-muted-foreground">0 = More focused/deterministic, 1 = More creative/varied</p>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      {/* Preview */}
      <div className="rounded-lg border bg-muted/50 p-4">
        <div className="flex items-center gap-2 mb-2">
          <TypeIcon className="h-4 w-4" />
          <span className="text-sm font-medium">Generation Preview</span>
        </div>
        <div className="space-y-1 text-sm">
          <p>
            <strong>Type:</strong> {selectedType?.label}
          </p>
          <p>
            <strong>Tone:</strong> {TONES.find((t) => t.value === config.tone)?.label || 'Professional'}
          </p>
          <p>
            <strong>Output:</strong>{' '}
            <code className="bg-muted px-1 rounded">{config.outputVariable || 'ai_generated_content'}</code>
          </p>
        </div>
      </div>

      {/* Validation Summary */}
      {errors.length === 0 && config.prompt && config.outputVariable && (
        <div className="flex items-center gap-2 text-sm text-green-600">
          <CheckCircle2 className="h-4 w-4" />
          AI Generate node configured correctly
        </div>
      )}
    </div>
  )
}

export default AIGenerateNodeEditor
