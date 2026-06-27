import { useState } from 'react'
import { Key, Plus, Copy, Trash2, XCircle, Check } from 'lucide-react'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DatePicker } from '@/components/ui/date-picker'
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
import {
  useApiKeys,
  useCreateApiKey,
  useRevokeApiKey,
  useDeleteApiKey,
  type ApiKeyWithSecret,
} from '@/hooks/api/useSettings'
import { toast } from 'sonner'
import { formatDistanceToNow } from 'date-fns'

/**
 * API Keys section with full CRUD functionality.
 *
 * Features:
 * - List all API keys (masked display)
 * - Create new keys with name, environment, optional expiration
 * - Show full key ONCE on creation with copy button
 * - Revoke keys (soft disable)
 * - Delete keys (hard delete)
 */
export function ApiKeysSection() {
  const { data: keys, isLoading } = useApiKeys()
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [createdKey, setCreatedKey] = useState<ApiKeyWithSecret | null>(null)
  const [deleteKeyId, setDeleteKeyId] = useState<string | null>(null)

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>API Keys</CardTitle>
              <CardDescription>Manage API keys for programmatic access to your data</CardDescription>
            </div>
            <Button onClick={() => setCreateDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create Key
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-sm text-muted-foreground">Loading keys...</div>
          ) : !keys || keys.length === 0 ? (
            <EmptyState
              icon={Key}
              title="No API keys"
              description="Create your first API key to integrate Zorah with external applications and automate your workflows."
            />
          ) : (
            <div className="space-y-3">
              {keys.map((key) => (
                <ApiKeyRow key={key.id} apiKey={key} onDelete={() => setDeleteKeyId(key.id)} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Environment Info */}
      <Card>
        <CardHeader>
          <CardTitle>Test vs Live Keys</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>
            <strong>Test keys</strong> (<code className="bg-muted px-1 rounded">zrh_test_</code>) are for development
            and testing. They have access to test data only.
          </p>
          <p>
            <strong>Live keys</strong> (<code className="bg-muted px-1 rounded">zrh_live_</code>) are for production
            use. They have access to real data and should be kept secure.
          </p>
        </CardContent>
      </Card>

      {/* Create Key Dialog */}
      <CreateKeyDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        onKeyCreated={(key) => {
          setCreatedKey(key)
          setCreateDialogOpen(false)
        }}
      />

      {/* Show Created Key Dialog (one-time display) */}
      {createdKey && <KeyCreatedDialog apiKey={createdKey} onClose={() => setCreatedKey(null)} />}

      {/* Delete Confirmation */}
      {deleteKeyId && <DeleteKeyDialog keyId={deleteKeyId} onClose={() => setDeleteKeyId(null)} />}
    </div>
  )
}

/**
 * Single API key row with actions
 */
function ApiKeyRow({
  apiKey,
  onDelete,
}: {
  apiKey: {
    id: string
    name: string
    environment: string
    keyPrefix: string
    lastUsedAt: string | null
    revokedAt: string | null
    createdAt: string
  }
  onDelete: () => void
}) {
  const revokeKey = useRevokeApiKey()

  const handleRevoke = () => {
    revokeKey.mutate(apiKey.id, {
      onSuccess: () => {
        toast.success('API key revoked')
      },
      onError: () => {
        toast.error('Failed to revoke key')
      },
    })
  }

  const isRevoked = !!apiKey.revokedAt

  return (
    <div className={`flex items-center justify-between border rounded-lg p-3 ${isRevoked ? 'opacity-50' : ''}`}>
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <span className={`font-mono text-sm ${isRevoked ? 'line-through' : ''}`}>{apiKey.keyPrefix}...</span>
          <Badge variant={apiKey.environment === 'live' ? 'default' : 'secondary'}>{apiKey.environment}</Badge>
          {isRevoked && <Badge variant="destructive">Revoked</Badge>}
        </div>
        <div className="text-sm text-muted-foreground mt-1">{apiKey.name}</div>
        <div className="text-xs text-muted-foreground mt-0.5">
          Created {formatDistanceToNow(new Date(apiKey.createdAt), { addSuffix: true })}
          {apiKey.lastUsedAt && ` • Last used ${formatDistanceToNow(new Date(apiKey.lastUsedAt), { addSuffix: true })}`}
        </div>
      </div>
      <div className="flex items-center gap-2">
        {!isRevoked && (
          <Button variant="outline" size="sm" onClick={handleRevoke} disabled={revokeKey.isPending}>
            <XCircle className="mr-2 h-4 w-4" />
            Revoke
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={onDelete}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}

/**
 * Create API Key Dialog
 */
function CreateKeyDialog({
  open,
  onOpenChange,
  onKeyCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onKeyCreated: (key: ApiKeyWithSecret) => void
}) {
  const createKey = useCreateApiKey()
  const [name, setName] = useState('')
  const [environment, setEnvironment] = useState<'test' | 'live'>('test')
  const [expiresAt, setExpiresAt] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    createKey.mutate(
      {
        name,
        environment,
        expiresAt: expiresAt || undefined,
      },
      {
        onSuccess: (data) => {
          onKeyCreated(data)
          setName('')
          setEnvironment('test')
          setExpiresAt('')
          toast.success('API key created')
        },
        onError: () => {
          toast.error('Failed to create API key')
        },
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create API Key</DialogTitle>
          <DialogDescription>
            Create a new API key for programmatic access. The key will only be shown once.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="key-name">Name</Label>
              <Input
                id="key-name"
                placeholder="e.g., Production Integration"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="environment">Environment</Label>
              <Select value={environment} onValueChange={(val) => setEnvironment(val as 'test' | 'live')}>
                <SelectTrigger id="environment">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="test">Test</SelectItem>
                  <SelectItem value="live">Live</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="expires-at">Expiration (optional)</Label>
              <DatePicker
                id="expires-at"
                value={expiresAt}
                onChange={(date) => setExpiresAt(date || '')}
                placeholder="No expiration"
                minDate={new Date()}
              />
              <p className="text-xs text-muted-foreground">Leave empty for no expiration</p>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createKey.isPending}>
              {createKey.isPending ? 'Creating...' : 'Create Key'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Show created key dialog (one-time display with copy)
 */
function KeyCreatedDialog({ apiKey, onClose }: { apiKey: ApiKeyWithSecret; onClose: () => void }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(apiKey.key)
    setCopied(true)
    toast.success('API key copied to clipboard')
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>API Key Created</DialogTitle>
          <DialogDescription>Copy your API key now. For security reasons, it won't be shown again.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Your API Key</Label>
            <div className="flex gap-2">
              <Input value={apiKey.key} readOnly className="font-mono text-sm" />
              <Button onClick={handleCopy}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          </div>
          <div className="bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              <strong>Important:</strong> Make sure to copy your API key now. You won't be able to see it again!
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Delete key confirmation dialog
 */
function DeleteKeyDialog({ keyId, onClose }: { keyId: string; onClose: () => void }) {
  const deleteKey = useDeleteApiKey()

  const handleDelete = () => {
    deleteKey.mutate(keyId, {
      onSuccess: () => {
        toast.success('API key deleted')
        onClose()
      },
      onError: () => {
        toast.error('Failed to delete API key')
      },
    })
  }

  return (
    <AlertDialog open onOpenChange={onClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete API Key</AlertDialogTitle>
          <AlertDialogDescription>
            This will permanently delete this API key. Any applications using this key will stop working. This action
            cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleDelete} disabled={deleteKey.isPending}>
            {deleteKey.isPending ? 'Deleting...' : 'Delete'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
