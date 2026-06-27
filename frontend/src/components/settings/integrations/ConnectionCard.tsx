import type { ReactNode } from 'react'
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Star,
  RefreshCw,
  Settings2,
  Trash2,
  Copy,
  Loader2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/utils/cn'
import { toast } from 'sonner'
import { formatDistanceToNow } from 'date-fns'

type ConnectionStatus = 'active' | 'inactive' | 'error' | 'pending'

interface ConnectionCardProps {
  identifier: string
  status: ConnectionStatus
  isDefault?: boolean
  isPersonal?: boolean
  lastSyncAt?: string | Date | null
  copyable?: boolean
  actions?: {
    onTest?: () => void
    onSync?: () => void
    onSetDefault?: () => void
    onSettings?: () => void
    onDelete?: () => void
  }
  loading?: {
    testing?: boolean
    syncing?: boolean
    deleting?: boolean
  }
  children?: ReactNode
}

/**
 * Card displaying a single connected account/channel with status and actions.
 */
export function ConnectionCard({
  identifier,
  status,
  isDefault,
  isPersonal,
  lastSyncAt,
  copyable,
  actions,
  loading = {},
  children,
}: ConnectionCardProps) {
  const handleCopy = () => {
    navigator.clipboard.writeText(identifier)
    toast.success('Copied to clipboard')
  }

  const statusConfig = {
    active: {
      icon: CheckCircle2,
      color: 'text-green-600',
      bgColor: 'bg-green-50',
      label: 'Active',
    },
    inactive: {
      icon: AlertTriangle,
      color: 'text-yellow-600',
      bgColor: 'bg-yellow-50',
      label: 'Inactive',
    },
    error: {
      icon: AlertCircle,
      color: 'text-red-600',
      bgColor: 'bg-red-50',
      label: 'Error',
    },
    pending: {
      icon: Loader2,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50',
      label: 'Pending',
    },
  }

  const StatusIcon = statusConfig[status].icon

  return (
    <div className="rounded-lg border p-3">
      <div className="flex items-start justify-between gap-3">
        {/* Identifier and Status */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-medium">{identifier}</span>
            {copyable && (
              <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={handleCopy}>
                <Copy className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>

          {/* Badges */}
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge
              variant="secondary"
              className={cn('gap-1', statusConfig[status].bgColor, statusConfig[status].color)}
            >
              <StatusIcon className={cn('h-3 w-3', status === 'pending' && 'animate-spin')} />
              {statusConfig[status].label}
            </Badge>
            {isDefault && (
              <Badge variant="secondary" className="gap-1 bg-amber-50 text-amber-600">
                <Star className="h-3 w-3 fill-current" />
                Default
              </Badge>
            )}
            {isPersonal !== undefined && <Badge variant="outline">{isPersonal ? 'Personal' : 'Shared'}</Badge>}
          </div>

          {/* Last Sync */}
          {lastSyncAt && (
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              Last sync: {formatDistanceToNow(new Date(lastSyncAt), { addSuffix: true })}
            </p>
          )}

          {/* Custom content */}
          {children}
        </div>

        {/* Action Buttons */}
        <div className="flex shrink-0 gap-0.5">
          {actions?.onTest && (
            <Button
              variant="ghost"
              size="icon"
              onClick={actions.onTest}
              disabled={loading.testing}
              title="Test connection"
              className="h-8 w-8"
            >
              {loading.testing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
            </Button>
          )}
          {actions?.onSync && (
            <Button
              variant="ghost"
              size="icon"
              onClick={actions.onSync}
              disabled={loading.syncing}
              title="Sync"
              className="h-8 w-8"
            >
              {loading.syncing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
            </Button>
          )}
          {actions?.onSetDefault && !isDefault && (
            <Button
              variant="ghost"
              size="icon"
              onClick={actions.onSetDefault}
              title="Set as default"
              className="h-8 w-8"
            >
              <Star className="h-3.5 w-3.5" />
            </Button>
          )}
          {actions?.onSettings && (
            <Button variant="ghost" size="icon" onClick={actions.onSettings} title="Settings" className="h-8 w-8">
              <Settings2 className="h-3.5 w-3.5" />
            </Button>
          )}
          {actions?.onDelete && (
            <Button
              variant="ghost"
              size="icon"
              onClick={actions.onDelete}
              disabled={loading.deleting}
              className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
              title="Delete"
            >
              {loading.deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
