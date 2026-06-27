import { useState } from 'react'
import { Webhook, Plus, Settings, Trash2, RefreshCw, Eye, Send, CheckCircle, XCircle, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Switch } from '@/components/ui/switch'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import {
  useWebhooks,
  useCreateWebhook,
  useUpdateWebhook,
  useDeleteWebhook,
  useRotateWebhookSecret,
  useWebhookDeliveries,
  useTestWebhook,
  type WebhookEndpoint,
} from '@/hooks/api/useSettings'
import { toast } from 'sonner'
import { formatDistanceToNow } from 'date-fns'

const WEBHOOK_EVENTS = [
  { category: 'Contacts', events: ['contact.created', 'contact.updated', 'contact.deleted'] },
  { category: 'Deals', events: ['deal.created', 'deal.stage_changed', 'deal.won', 'deal.lost'] },
  { category: 'Invoices', events: ['invoice.created', 'invoice.paid', 'invoice.overdue'] },
  { category: 'Tasks', events: ['task.created', 'task.completed', 'task.overdue'] },
  { category: 'Sequences', events: ['sequence.started', 'sequence.completed', 'sequence.error'] },
]

/**
 * Webhooks section with full CRUD functionality.
 *
 * Features:
 * - List webhook endpoints
 * - Create endpoint with URL, description, event selection
 * - Edit endpoint (URL, description, events, active status)
 * - View deliveries with status and error details
 * - Test webhook (sends test event)
 * - Rotate secret
 * - Delete endpoint
 */
export function WebhooksSection() {
  const { data: webhooks, isLoading } = useWebhooks()
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editingWebhook, setEditingWebhook] = useState<WebhookEndpoint | null>(null)
  const [deliveriesWebhookId, setDeliveriesWebhookId] = useState<string | null>(null)
  const [deleteWebhookId, setDeleteWebhookId] = useState<string | null>(null)
  const [rotateSecretId, setRotateSecretId] = useState<string | null>(null)

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Webhook Endpoints</CardTitle>
              <CardDescription>Receive real-time notifications when events occur in your CRM</CardDescription>
            </div>
            <Button onClick={() => setCreateDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Endpoint
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-sm text-muted-foreground">Loading webhooks...</div>
          ) : !webhooks || webhooks.length === 0 ? (
            <EmptyState
              icon={Webhook}
              title="No webhooks configured"
              description="Set up webhook endpoints to receive notifications when contacts are created, deals close, or other events occur."
            />
          ) : (
            <div className="space-y-3">
              {webhooks.map((webhook) => (
                <WebhookRow
                  key={webhook.id}
                  webhook={webhook}
                  onEdit={() => setEditingWebhook(webhook)}
                  onViewDeliveries={() => setDeliveriesWebhookId(webhook.id)}
                  onRotateSecret={() => setRotateSecretId(webhook.id)}
                  onDelete={() => setDeleteWebhookId(webhook.id)}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Available Events */}
      <Card>
        <CardHeader>
          <CardTitle>Available Events</CardTitle>
          <CardDescription>Webhooks can be triggered for the following events</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 sm:grid-cols-2">
            {WEBHOOK_EVENTS.flatMap(({ events }) => events).map((event) => (
              <div key={event} className="flex items-center gap-2 text-sm">
                <code className="bg-muted px-2 py-0.5 rounded text-xs">{event}</code>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <WebhookDialog open={createDialogOpen} onOpenChange={setCreateDialogOpen} mode="create" />

      {/* Edit Dialog */}
      {editingWebhook && (
        <WebhookDialog
          open={true}
          onOpenChange={(open) => !open && setEditingWebhook(null)}
          mode="edit"
          webhook={editingWebhook}
        />
      )}

      {/* Deliveries Sheet */}
      {deliveriesWebhookId && (
        <DeliveriesSheet webhookId={deliveriesWebhookId} onClose={() => setDeliveriesWebhookId(null)} />
      )}

      {/* Rotate Secret Confirmation */}
      {rotateSecretId && <RotateSecretDialog webhookId={rotateSecretId} onClose={() => setRotateSecretId(null)} />}

      {/* Delete Confirmation */}
      {deleteWebhookId && <DeleteWebhookDialog webhookId={deleteWebhookId} onClose={() => setDeleteWebhookId(null)} />}
    </div>
  )
}

/**
 * Single webhook row with actions
 */
function WebhookRow({
  webhook,
  onEdit,
  onViewDeliveries,
  onRotateSecret,
  onDelete,
}: {
  webhook: WebhookEndpoint
  onEdit: () => void
  onViewDeliveries: () => void
  onRotateSecret: () => void
  onDelete: () => void
}) {
  const testWebhook = useTestWebhook()

  const handleTest = () => {
    testWebhook.mutate(webhook.id, {
      onSuccess: () => {
        toast.success('Test webhook sent')
      },
      onError: () => {
        toast.error('Failed to send test webhook')
      },
    })
  }

  return (
    <div className="flex items-center justify-between border rounded-lg p-3">
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm truncate max-w-md">{webhook.url}</span>
          <Badge variant={webhook.isActive ? 'default' : 'secondary'}>{webhook.isActive ? 'Active' : 'Inactive'}</Badge>
          <Badge variant="outline">{webhook.events.length} events</Badge>
        </div>
        {webhook.description && <div className="text-sm text-muted-foreground mt-1">{webhook.description}</div>}
        <div className="text-xs text-muted-foreground mt-0.5">
          Created {formatDistanceToNow(new Date(webhook.createdAt), { addSuffix: true })}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={handleTest} disabled={testWebhook.isPending || !webhook.isActive}>
          <Send className="mr-2 h-4 w-4" />
          Test
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm">
              <Settings className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onEdit}>
              <Settings className="mr-2 h-4 w-4" />
              Edit
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onViewDeliveries}>
              <Eye className="mr-2 h-4 w-4" />
              View Deliveries
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onRotateSecret}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Rotate Secret
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onDelete} className="text-destructive">
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}

/**
 * Create/Edit Webhook Dialog
 */
function WebhookDialog({
  open,
  onOpenChange,
  mode,
  webhook,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: 'create' | 'edit'
  webhook?: WebhookEndpoint
}) {
  const createWebhook = useCreateWebhook()
  const updateWebhook = useUpdateWebhook()

  const [url, setUrl] = useState(webhook?.url || '')
  const [description, setDescription] = useState(webhook?.description || '')
  const [selectedEvents, setSelectedEvents] = useState<string[]>(webhook?.events || [])
  const [isActive, setIsActive] = useState(webhook?.isActive ?? true)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    if (!url.startsWith('https://')) {
      toast.error('Webhook URL must use HTTPS')
      return
    }

    if (selectedEvents.length === 0) {
      toast.error('Select at least one event')
      return
    }

    if (mode === 'create') {
      createWebhook.mutate(
        { url, description: description || undefined, events: selectedEvents },
        {
          onSuccess: () => {
            toast.success('Webhook created')
            onOpenChange(false)
          },
          onError: () => {
            toast.error('Failed to create webhook')
          },
        }
      )
    } else if (webhook) {
      updateWebhook.mutate(
        {
          id: webhook.id,
          data: { url, description: description || undefined, events: selectedEvents, isActive },
        },
        {
          onSuccess: () => {
            toast.success('Webhook updated')
            onOpenChange(false)
          },
          onError: () => {
            toast.error('Failed to update webhook')
          },
        }
      )
    }
  }

  const toggleEvent = (event: string) => {
    setSelectedEvents((prev) => (prev.includes(event) ? prev.filter((e) => e !== event) : [...prev, event]))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{mode === 'create' ? 'Create Webhook' : 'Edit Webhook'}</DialogTitle>
          <DialogDescription>Configure a webhook endpoint to receive real-time event notifications</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="url">Endpoint URL</Label>
              <Input
                id="url"
                type="url"
                placeholder="https://your-app.com/webhooks/zorah"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description (optional)</Label>
              <Textarea
                id="description"
                placeholder="e.g., Production webhook for contact sync"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
              />
            </div>

            <div className="space-y-2">
              <Label>Events</Label>
              <div className="border rounded-lg p-3 space-y-3 max-h-64 overflow-y-auto">
                {WEBHOOK_EVENTS.map(({ category, events }) => (
                  <div key={category}>
                    <div className="font-medium text-sm mb-2">{category}</div>
                    <div className="space-y-2 ml-4">
                      {events.map((event) => (
                        <div key={event} className="flex items-center gap-2">
                          <Checkbox
                            id={event}
                            checked={selectedEvents.includes(event)}
                            onCheckedChange={() => toggleEvent(event)}
                          />
                          <Label htmlFor={event} className="text-sm font-normal cursor-pointer">
                            {event}
                          </Label>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {mode === 'edit' && (
              <div className="flex items-center justify-between border rounded-lg p-3">
                <div>
                  <Label htmlFor="active">Active</Label>
                  <p className="text-sm text-muted-foreground">Enable or disable this webhook endpoint</p>
                </div>
                <Switch id="active" checked={isActive} onCheckedChange={setIsActive} />
              </div>
            )}

            {mode === 'edit' && webhook && (
              <div className="space-y-2">
                <Label>Webhook Secret</Label>
                <Input value={webhook.secret} readOnly className="font-mono text-sm" />
                <p className="text-xs text-muted-foreground">Use this secret to verify webhook signatures</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createWebhook.isPending || updateWebhook.isPending}>
              {createWebhook.isPending || updateWebhook.isPending ? 'Saving...' : mode === 'create' ? 'Create' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Deliveries Sheet - Shows recent deliveries for a webhook
 */
function DeliveriesSheet({ webhookId, onClose }: { webhookId: string; onClose: () => void }) {
  const { data: deliveries, isLoading } = useWebhookDeliveries(webhookId)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent className="w-full sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>Webhook Deliveries</SheetTitle>
          <SheetDescription>Recent delivery attempts for this webhook endpoint</SheetDescription>
        </SheetHeader>
        <div className="mt-6 space-y-3">
          {isLoading ? (
            <div className="text-sm text-muted-foreground">Loading deliveries...</div>
          ) : !deliveries || deliveries.length === 0 ? (
            <EmptyState
              icon={Webhook}
              title="No deliveries yet"
              description="Deliveries will appear here when events are triggered"
            />
          ) : (
            deliveries.map((delivery) => (
              <div key={delivery.id} className="border rounded-lg p-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <code className="text-sm">{delivery.eventType}</code>
                      <Badge
                        variant={
                          delivery.status === 'success'
                            ? 'default'
                            : delivery.status === 'failed'
                              ? 'destructive'
                              : 'secondary'
                        }
                      >
                        {delivery.status === 'success' && <CheckCircle className="mr-1 h-3 w-3" />}
                        {delivery.status === 'failed' && <XCircle className="mr-1 h-3 w-3" />}
                        {delivery.status === 'pending' && <Clock className="mr-1 h-3 w-3" />}
                        {delivery.status}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {formatDistanceToNow(new Date(delivery.createdAt), { addSuffix: true })}
                      {delivery.responseCode && ` • ${delivery.responseCode}`}
                      {delivery.responseTime && ` • ${delivery.responseTime}ms`}
                      {delivery.attempts > 1 && ` • ${delivery.attempts} attempts`}
                    </div>
                    {delivery.errorMessage && (
                      <div className="text-sm text-destructive mt-1">{delivery.errorMessage}</div>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setExpandedId(expandedId === delivery.id ? null : delivery.id)}
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                </div>
                {expandedId === delivery.id && (
                  <div className="mt-3 border-t pt-3">
                    <div className="text-xs text-muted-foreground mb-1">Payload:</div>
                    <pre className="bg-muted p-2 rounded text-xs overflow-x-auto">
                      {JSON.stringify(delivery.payload, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

/**
 * Rotate Secret Confirmation Dialog
 */
function RotateSecretDialog({ webhookId, onClose }: { webhookId: string; onClose: () => void }) {
  const rotateSecret = useRotateWebhookSecret()

  const handleRotate = () => {
    rotateSecret.mutate(webhookId, {
      onSuccess: () => {
        toast.success('Webhook secret rotated')
        onClose()
      },
      onError: () => {
        toast.error('Failed to rotate secret')
      },
    })
  }

  return (
    <AlertDialog open onOpenChange={onClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Rotate Webhook Secret</AlertDialogTitle>
          <AlertDialogDescription>
            This will generate a new secret for this webhook. You'll need to update your webhook handler to use the new
            secret for signature verification.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleRotate} disabled={rotateSecret.isPending}>
            {rotateSecret.isPending ? 'Rotating...' : 'Rotate Secret'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/**
 * Delete Webhook Confirmation Dialog
 */
function DeleteWebhookDialog({ webhookId, onClose }: { webhookId: string; onClose: () => void }) {
  const deleteWebhook = useDeleteWebhook()

  const handleDelete = () => {
    deleteWebhook.mutate(webhookId, {
      onSuccess: () => {
        toast.success('Webhook deleted')
        onClose()
      },
      onError: () => {
        toast.error('Failed to delete webhook')
      },
    })
  }

  return (
    <AlertDialog open onOpenChange={onClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Webhook</AlertDialogTitle>
          <AlertDialogDescription>
            This will permanently delete this webhook endpoint. You will no longer receive event notifications at this
            URL. This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleDelete} disabled={deleteWebhook.isPending}>
            {deleteWebhook.isPending ? 'Deleting...' : 'Delete'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
