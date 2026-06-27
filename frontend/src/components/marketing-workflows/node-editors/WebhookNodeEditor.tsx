/**
 * Webhook Node Editor
 *
 * Configuration panel for webhook nodes in the workflow builder.
 * Supports calling external APIs with custom headers, body, and retry logic.
 */

import { useState } from 'react'
import { Webhook, AlertCircle, CheckCircle2, Plus, Trash2, Code2, Eye, TestTube } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import type { WorkflowNode } from '@/types/marketing-hub'

interface HeaderItem {
  id: string
  key: string
  value: string
}

interface WebhookConfig {
  url?: string
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  headers?: HeaderItem[]
  body?: string
  bodyType?: 'json' | 'form' | 'raw'
  contentType?: string
  retryOnFailure?: boolean
  maxRetries?: number
  retryDelay?: number
  timeout?: number
  outputVariable?: string
  validateSSL?: boolean
  followRedirects?: boolean
}

interface WebhookNodeEditorProps {
  node: WorkflowNode
  onUpdate: (updates: Partial<WorkflowNode>) => void
}

// HTTP Methods with colors
const HTTP_METHODS = [
  { value: 'GET', label: 'GET', color: 'bg-green-500' },
  { value: 'POST', label: 'POST', color: 'bg-blue-500' },
  { value: 'PUT', label: 'PUT', color: 'bg-amber-500' },
  { value: 'PATCH', label: 'PATCH', color: 'bg-purple-500' },
  { value: 'DELETE', label: 'DELETE', color: 'bg-red-500' },
]

// Common headers
const COMMON_HEADERS = [
  { key: 'Authorization', value: 'Bearer {{api_token}}' },
  { key: 'Content-Type', value: 'application/json' },
  { key: 'Accept', value: 'application/json' },
  { key: 'X-API-Key', value: '{{api_key}}' },
]

function generateHeaderId() {
  return `header_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
}

export function WebhookNodeEditor({ node, onUpdate }: WebhookNodeEditorProps) {
  const [activeBodyTab, setActiveBodyTab] = useState<'editor' | 'preview'>('editor')

  const config = (node.config || {
    method: 'POST',
    bodyType: 'json',
    retryOnFailure: true,
    maxRetries: 3,
    timeout: 30000,
    validateSSL: true,
    followRedirects: true,
  }) as WebhookConfig

  const updateConfig = (updates: Partial<WebhookConfig>) => {
    onUpdate({
      config: { ...config, ...updates },
    })
  }

  const addHeader = (preset?: { key: string; value: string }) => {
    const newHeader: HeaderItem = {
      id: generateHeaderId(),
      key: preset?.key || '',
      value: preset?.value || '',
    }
    updateConfig({
      headers: [...(config.headers || []), newHeader],
    })
  }

  const updateHeader = (headerId: string, updates: Partial<HeaderItem>) => {
    updateConfig({
      headers: (config.headers || []).map((h) => (h.id === headerId ? { ...h, ...updates } : h)),
    })
  }

  const removeHeader = (headerId: string) => {
    updateConfig({
      headers: (config.headers || []).filter((h) => h.id !== headerId),
    })
  }

  const validateWebhook = () => {
    const errors: string[] = []
    if (!config.url?.trim()) errors.push('URL is required')
    else {
      try {
        new URL(config.url.replace(/\{\{[^}]+\}\}/g, 'placeholder'))
      } catch {
        errors.push('Invalid URL format')
      }
    }
    if (!config.method) errors.push('Select an HTTP method')
    if (config.method && ['POST', 'PUT', 'PATCH'].includes(config.method) && !config.body?.trim()) {
      // Body is optional but recommended
    }
    return errors
  }

  const errors = validateWebhook()

  // Format body for preview
  const formatBody = () => {
    if (!config.body) return ''
    try {
      return JSON.stringify(JSON.parse(config.body), null, 2)
    } catch {
      return config.body
    }
  }

  const methodColor = HTTP_METHODS.find((m) => m.value === config.method)?.color || 'bg-gray-500'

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

      {/* URL & Method */}
      <div className="space-y-2">
        <Label>Request URL *</Label>
        <div className="flex gap-2">
          <Select
            value={config.method || 'POST'}
            onValueChange={(v) => updateConfig({ method: v as WebhookConfig['method'] })}
          >
            <SelectTrigger className="w-28">
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${methodColor}`} />
                <SelectValue />
              </div>
            </SelectTrigger>
            <SelectContent>
              {HTTP_METHODS.map((method) => (
                <SelectItem key={method.value} value={method.value}>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${method.color}`} />
                    {method.label}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            value={config.url || ''}
            onChange={(e) => updateConfig({ url: e.target.value })}
            placeholder="https://api.example.com/webhook"
            className="flex-1 font-mono text-sm"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Use variables like <code className="bg-muted px-1 rounded">{`{{contact.id}}`}</code> for dynamic URLs
        </p>
      </div>

      {/* Headers */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center justify-between">
            <span>Headers</span>
            <div className="flex gap-1">
              <Select onValueChange={(v) => addHeader(COMMON_HEADERS.find((h) => h.key === v))}>
                <SelectTrigger className="h-7 w-28 text-xs">
                  <SelectValue placeholder="Add common" />
                </SelectTrigger>
                <SelectContent>
                  {COMMON_HEADERS.map((header) => (
                    <SelectItem key={header.key} value={header.key}>
                      {header.key}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="outline" size="sm" className="h-7" onClick={() => addHeader()}>
                <Plus className="h-3 w-3" />
              </Button>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {(config.headers || []).map((header) => (
            <div key={header.id} className="flex items-center gap-2">
              <Input
                value={header.key}
                onChange={(e) => updateHeader(header.id, { key: e.target.value })}
                placeholder="Header name"
                className="w-40 font-mono text-sm"
              />
              <Input
                value={header.value}
                onChange={(e) => updateHeader(header.id, { value: e.target.value })}
                placeholder="Header value"
                className="flex-1 font-mono text-sm"
              />
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => removeHeader(header.id)}>
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          ))}
          {(!config.headers || config.headers.length === 0) && (
            <p className="text-xs text-muted-foreground text-center py-2">No headers added</p>
          )}
        </CardContent>
      </Card>

      {/* Request Body */}
      {config.method && ['POST', 'PUT', 'PATCH'].includes(config.method) && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Request Body</Label>
            <Tabs value={activeBodyTab} onValueChange={(v) => setActiveBodyTab(v as 'editor' | 'preview')}>
              <TabsList className="h-7">
                <TabsTrigger value="editor" className="text-xs h-6">
                  <Code2 className="h-3 w-3 mr-1" />
                  Edit
                </TabsTrigger>
                <TabsTrigger value="preview" className="text-xs h-6">
                  <Eye className="h-3 w-3 mr-1" />
                  Preview
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <Select
            value={config.bodyType || 'json'}
            onValueChange={(v) => updateConfig({ bodyType: v as 'json' | 'form' | 'raw' })}
          >
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="json">JSON</SelectItem>
              <SelectItem value="form">Form Data</SelectItem>
              <SelectItem value="raw">Raw</SelectItem>
            </SelectContent>
          </Select>

          {activeBodyTab === 'editor' ? (
            <Textarea
              value={config.body || ''}
              onChange={(e) => updateConfig({ body: e.target.value })}
              placeholder={
                config.bodyType === 'json'
                  ? `{
  "contactId": "{{contact.id}}",
  "email": "{{contact.email}}",
  "event": "workflow_triggered"
}`
                  : 'key=value&key2=value2'
              }
              rows={8}
              className="font-mono text-sm"
            />
          ) : (
            <pre className="rounded-lg border bg-muted p-4 text-sm overflow-auto max-h-48 font-mono">
              {formatBody() || 'No body content'}
            </pre>
          )}
        </div>
      )}

      {/* Output Variable */}
      <div className="space-y-2">
        <Label>Output Variable Name</Label>
        <Input
          value={config.outputVariable || ''}
          onChange={(e) => updateConfig({ outputVariable: e.target.value.replace(/[^a-zA-Z0-9_]/g, '_') })}
          placeholder="webhook_response"
        />
        <p className="text-xs text-muted-foreground">Store the response in a variable for use in subsequent nodes</p>
      </div>

      {/* Retry & Timeout Settings */}
      <Accordion type="single" collapsible>
        <AccordionItem value="retry">
          <AccordionTrigger className="text-sm">Retry & Timeout Settings</AccordionTrigger>
          <AccordionContent className="space-y-4 pt-2">
            <div className="flex items-center justify-between">
              <div>
                <Label>Retry on Failure</Label>
                <p className="text-xs text-muted-foreground">Automatically retry failed requests</p>
              </div>
              <Switch
                checked={config.retryOnFailure !== false}
                onCheckedChange={(checked) => updateConfig({ retryOnFailure: checked })}
              />
            </div>

            {config.retryOnFailure !== false && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Max Retries</Label>
                  <Input
                    type="number"
                    min={1}
                    max={5}
                    value={config.maxRetries || 3}
                    onChange={(e) => updateConfig({ maxRetries: parseInt(e.target.value) || 3 })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Retry Delay (ms)</Label>
                  <Input
                    type="number"
                    min={1000}
                    value={config.retryDelay || 5000}
                    onChange={(e) => updateConfig({ retryDelay: parseInt(e.target.value) || 5000 })}
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label>Timeout (ms)</Label>
              <Input
                type="number"
                min={1000}
                max={120000}
                value={config.timeout || 30000}
                onChange={(e) => updateConfig({ timeout: parseInt(e.target.value) || 30000 })}
              />
              <p className="text-xs text-muted-foreground">Maximum time to wait for response (1-120 seconds)</p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Validate SSL Certificate</Label>
                <Switch
                  checked={config.validateSSL !== false}
                  onCheckedChange={(checked) => updateConfig({ validateSSL: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label>Follow Redirects</Label>
                <Switch
                  checked={config.followRedirects !== false}
                  onCheckedChange={(checked) => updateConfig({ followRedirects: checked })}
                />
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      {/* Preview */}
      <div className="rounded-lg border bg-muted/50 p-4">
        <div className="flex items-center gap-2 mb-3">
          <Webhook className="h-4 w-4" />
          <span className="text-sm font-medium">Request Preview</span>
        </div>
        <div className="space-y-2 text-sm font-mono">
          <div className="flex items-center gap-2">
            <Badge className={`${methodColor} text-white`}>{config.method || 'POST'}</Badge>
            <span className="truncate text-muted-foreground">{config.url || 'https://...'}</span>
          </div>
          {config.headers && config.headers.length > 0 && (
            <div className="text-xs text-muted-foreground">{config.headers.length} header(s) configured</div>
          )}
          {config.body && (
            <div className="text-xs text-muted-foreground">
              Body: {config.bodyType?.toUpperCase() || 'JSON'} ({config.body.length} chars)
            </div>
          )}
        </div>
      </div>

      {/* Test Button (placeholder) */}
      <Button variant="outline" className="w-full" disabled>
        <TestTube className="h-4 w-4 mr-2" />
        Test Webhook (Coming Soon)
      </Button>

      {/* Validation Summary */}
      {errors.length === 0 && config.url && (
        <div className="flex items-center gap-2 text-sm text-green-600">
          <CheckCircle2 className="h-4 w-4" />
          Webhook node configured correctly
        </div>
      )}
    </div>
  )
}

export default WebhookNodeEditor
