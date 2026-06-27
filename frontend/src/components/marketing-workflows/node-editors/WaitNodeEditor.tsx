/**
 * Wait Node Editor
 *
 * Configuration panel for wait/delay nodes in the workflow builder.
 * Supports fixed duration waits, wait until specific time, and wait for event.
 */

import { Clock, AlertCircle, CheckCircle2, Calendar, Zap, Info } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { WorkflowNode } from '@/types/marketing-hub'

interface WaitConfig {
  waitType?: 'duration' | 'until' | 'event'
  duration?: number
  unit?: 'minutes' | 'hours' | 'days' | 'weeks'
  waitUntil?: string
  waitUntilTime?: string
  waitForEvent?: string
  eventTimeout?: number
  eventTimeoutUnit?: 'hours' | 'days'
  respectBusinessHours?: boolean
  businessHoursStart?: number
  businessHoursEnd?: number
  timezone?: string
}

interface WaitNodeEditorProps {
  node: WorkflowNode
  onUpdate: (updates: Partial<WorkflowNode>) => void
}

// Event types to wait for
const WAIT_EVENTS = [
  { value: 'email.opened', label: 'Email Opened', description: 'Wait until recipient opens an email' },
  { value: 'email.clicked', label: 'Email Clicked', description: 'Wait until recipient clicks a link' },
  { value: 'email.replied', label: 'Email Replied', description: 'Wait until recipient replies' },
  { value: 'sms.replied', label: 'SMS Replied', description: 'Wait until recipient replies to SMS' },
  { value: 'form.submitted', label: 'Form Submitted', description: 'Wait until form is submitted' },
  { value: 'deal.created', label: 'Deal Created', description: 'Wait until a deal is created' },
  { value: 'deal.stage_changed', label: 'Deal Stage Changed', description: 'Wait until deal stage changes' },
  { value: 'test_drive.booked', label: 'Test Drive Booked', description: 'Wait until test drive is booked' },
  { value: 'test_drive.completed', label: 'Test Drive Completed', description: 'Wait until test drive is completed' },
  { value: 'purchase.completed', label: 'Purchase Completed', description: 'Wait until purchase is completed' },
  { value: 'webhook.received', label: 'Webhook Received', description: 'Wait for external webhook' },
]

// Timezones
const TIMEZONES = [
  { value: 'Africa/Johannesburg', label: 'South Africa (SAST)' },
  { value: 'Europe/London', label: 'London (GMT/BST)' },
  { value: 'America/New_York', label: 'New York (EST/EDT)' },
  { value: 'America/Los_Angeles', label: 'Los Angeles (PST/PDT)' },
  { value: 'Asia/Dubai', label: 'Dubai (GST)' },
  { value: 'Australia/Sydney', label: 'Sydney (AEST/AEDT)' },
]

export function WaitNodeEditor({ node, onUpdate }: WaitNodeEditorProps) {
  const config = (node.config || { waitType: 'duration', unit: 'days' }) as WaitConfig

  const updateConfig = (updates: Partial<WaitConfig>) => {
    onUpdate({
      config: { ...config, ...updates },
    })
  }

  const validateWait = () => {
    const errors: string[] = []
    if (config.waitType === 'duration') {
      if (!config.duration || config.duration <= 0) errors.push('Duration must be greater than 0')
      if (!config.unit) errors.push('Select a time unit')
    } else if (config.waitType === 'until') {
      if (!config.waitUntil) errors.push('Select a date')
    } else if (config.waitType === 'event') {
      if (!config.waitForEvent) errors.push('Select an event to wait for')
      if (!config.eventTimeout) errors.push('Set an event timeout')
    }
    return errors
  }

  const errors = validateWait()

  // Calculate human-readable wait description
  const getWaitDescription = () => {
    if (config.waitType === 'duration' && config.duration && config.unit) {
      return `Wait ${config.duration} ${config.unit}`
    } else if (config.waitType === 'until' && config.waitUntil) {
      const date = new Date(config.waitUntil)
      return `Wait until ${date.toLocaleDateString()} ${config.waitUntilTime || ''}`
    } else if (config.waitType === 'event' && config.waitForEvent) {
      const event = WAIT_EVENTS.find((e) => e.value === config.waitForEvent)
      return `Wait for: ${event?.label || config.waitForEvent}`
    }
    return 'Configure wait settings'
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

      {/* Wait Type Selection */}
      <Tabs
        value={config.waitType || 'duration'}
        onValueChange={(v) => updateConfig({ waitType: v as WaitConfig['waitType'] })}
      >
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="duration" className="text-xs">
            <Clock className="h-3 w-3 mr-1" />
            Duration
          </TabsTrigger>
          <TabsTrigger value="until" className="text-xs">
            <Calendar className="h-3 w-3 mr-1" />
            Until Date
          </TabsTrigger>
          <TabsTrigger value="event" className="text-xs">
            <Zap className="h-3 w-3 mr-1" />
            Event
          </TabsTrigger>
        </TabsList>

        {/* Duration Wait */}
        <TabsContent value="duration" className="space-y-4 mt-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="wait-duration">Duration</Label>
              <Input
                id="wait-duration"
                type="number"
                min={1}
                value={config.duration || ''}
                onChange={(e) => updateConfig({ duration: parseInt(e.target.value) || undefined })}
                placeholder="e.g., 3"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="wait-unit">Unit</Label>
              <Select
                value={config.unit || 'days'}
                onValueChange={(v) => updateConfig({ unit: v as WaitConfig['unit'] })}
              >
                <SelectTrigger id="wait-unit">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="minutes">Minutes</SelectItem>
                  <SelectItem value="hours">Hours</SelectItem>
                  <SelectItem value="days">Days</SelectItem>
                  <SelectItem value="weeks">Weeks</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Quick presets */}
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Quick Presets</Label>
            <div className="flex flex-wrap gap-2">
              {[
                { duration: 1, unit: 'hours', label: '1 hour' },
                { duration: 24, unit: 'hours', label: '24 hours' },
                { duration: 3, unit: 'days', label: '3 days' },
                { duration: 1, unit: 'weeks', label: '1 week' },
                { duration: 2, unit: 'weeks', label: '2 weeks' },
              ].map((preset) => (
                <Badge
                  key={preset.label}
                  variant={config.duration === preset.duration && config.unit === preset.unit ? 'default' : 'outline'}
                  className="cursor-pointer"
                  onClick={() => updateConfig({ duration: preset.duration, unit: preset.unit as WaitConfig['unit'] })}
                >
                  {preset.label}
                </Badge>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* Until Date Wait */}
        <TabsContent value="until" className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label htmlFor="wait-until-date">Wait Until Date</Label>
            <Input
              id="wait-until-date"
              type="date"
              value={config.waitUntil || ''}
              onChange={(e) => updateConfig({ waitUntil: e.target.value })}
              min={new Date().toISOString().split('T')[0]}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="wait-until-time">Time (optional)</Label>
            <Input
              id="wait-until-time"
              type="time"
              value={config.waitUntilTime || ''}
              onChange={(e) => updateConfig({ waitUntilTime: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label>Timezone</Label>
            <Select
              value={config.timezone || 'Africa/Johannesburg'}
              onValueChange={(v) => updateConfig({ timezone: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIMEZONES.map((tz) => (
                  <SelectItem key={tz.value} value={tz.value}>
                    {tz.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </TabsContent>

        {/* Event Wait */}
        <TabsContent value="event" className="space-y-4 mt-4">
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription className="text-xs">
              Wait for a specific event to occur before continuing. If the event doesn't happen within the timeout
              period, the workflow will continue.
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <Label>Wait For Event</Label>
            <Select value={config.waitForEvent || ''} onValueChange={(v) => updateConfig({ waitForEvent: v })}>
              <SelectTrigger>
                <SelectValue placeholder="Select event" />
              </SelectTrigger>
              <SelectContent>
                {WAIT_EVENTS.map((event) => (
                  <SelectItem key={event.value} value={event.value}>
                    <div>
                      <div className="font-medium">{event.label}</div>
                      <div className="text-xs text-muted-foreground">{event.description}</div>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Event Timeout</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs text-muted-foreground">How long to wait for the event before continuing anyway</p>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Timeout</Label>
                  <Input
                    type="number"
                    min={1}
                    value={config.eventTimeout || ''}
                    onChange={(e) => updateConfig({ eventTimeout: parseInt(e.target.value) || undefined })}
                    placeholder="e.g., 7"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Unit</Label>
                  <Select
                    value={config.eventTimeoutUnit || 'days'}
                    onValueChange={(v) => updateConfig({ eventTimeoutUnit: v as 'hours' | 'days' })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hours">Hours</SelectItem>
                      <SelectItem value="days">Days</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Business Hours */}
      <Card>
        <CardContent className="pt-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label>Respect Business Hours</Label>
              <p className="text-xs text-muted-foreground">Continue workflow only during business hours</p>
            </div>
            <Switch
              checked={config.respectBusinessHours || false}
              onCheckedChange={(checked) => updateConfig({ respectBusinessHours: checked })}
            />
          </div>

          {config.respectBusinessHours && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Start Hour</Label>
                <Select
                  value={String(config.businessHoursStart || 8)}
                  onValueChange={(v) => updateConfig({ businessHoursStart: parseInt(v) })}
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
                  value={String(config.businessHoursEnd || 18)}
                  onValueChange={(v) => updateConfig({ businessHoursEnd: parseInt(v) })}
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
        </CardContent>
      </Card>

      {/* Preview */}
      <div className="rounded-lg border bg-muted/50 p-4">
        <div className="flex items-center gap-2 mb-2">
          <Clock className="h-4 w-4" />
          <span className="text-sm font-medium">Wait Preview</span>
        </div>
        <p className="text-sm">{getWaitDescription()}</p>
        {config.respectBusinessHours && (
          <p className="text-xs text-muted-foreground mt-1">
            Will only continue between {config.businessHoursStart || 8}:00 - {config.businessHoursEnd || 18}:00
          </p>
        )}
      </div>

      {/* Validation Summary */}
      {errors.length === 0 && (config.duration || config.waitUntil || config.waitForEvent) && (
        <div className="flex items-center gap-2 text-sm text-green-600">
          <CheckCircle2 className="h-4 w-4" />
          Wait node configured correctly
        </div>
      )}
    </div>
  )
}

export default WaitNodeEditor
