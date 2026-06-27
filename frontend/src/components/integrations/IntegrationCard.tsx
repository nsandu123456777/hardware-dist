import { Check, AlertCircle, Loader2 } from 'lucide-react'
import * as Icons from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/utils/cn'
import type { IntegrationDefinition, IntegrationStatus } from '@/types/integrations'

export interface IntegrationCardProps {
  integration: IntegrationDefinition
  status: IntegrationStatus
  statusDetail?: string // e.g., email address, phone number
  isLoading?: boolean
  onConnect?: () => void
  onConfigure?: () => void
  onDisconnect?: () => void
}

// Get icon component from lucide-react
function getIcon(iconName: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Dynamic icon lookup from lucide-react module
  const IconComponent = (Icons as any)[iconName]
  return IconComponent || Icons.Plug
}

/**
 * Integration card for the marketplace.
 *
 * Displays integration with logo, name, description, status, and actions.
 * Handles connected, disconnected, error, and loading states.
 */
export function IntegrationCard({
  integration,
  status,
  statusDetail,
  isLoading = false,
  onConnect,
  onConfigure,
  onDisconnect,
}: IntegrationCardProps) {
  const Icon = getIcon(integration.icon)
  const isConnected = status === 'connected'
  const hasError = status === 'error'

  return (
    <div className={cn('rounded-lg border p-5 transition-all hover:shadow-sm', hasError && 'border-destructive/50')}>
      {/* Header with icon and badge */}
      <div className="flex items-start justify-between mb-4">
        <div
          className={cn(
            'flex h-12 w-12 items-center justify-center rounded-lg',
            isConnected ? 'bg-primary/10' : 'bg-muted'
          )}
        >
          <Icon className={cn('h-6 w-6', isConnected ? 'text-primary' : 'text-muted-foreground')} />
        </div>
        <div className="flex gap-1.5">
          {integration.badge && (
            <Badge variant={integration.badge === 'official' ? 'secondary' : 'outline'} className="text-xs">
              {integration.badge === 'official' ? 'OFFICIAL' : integration.badge.toUpperCase()}
            </Badge>
          )}
        </div>
      </div>

      {/* Title & Description */}
      <h3 className="font-semibold mb-1">{integration.name}</h3>
      <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{integration.description}</p>

      {/* Status */}
      {isConnected && statusDetail && (
        <div className="flex items-center gap-2 mb-4 text-sm">
          <Check className="h-4 w-4 text-green-500" />
          <span className="text-muted-foreground truncate">{statusDetail}</span>
        </div>
      )}
      {hasError && (
        <div className="flex items-center gap-2 mb-4 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" />
          <span>Connection error</span>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2">
        {isLoading ? (
          <Button disabled className="flex-1">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Connecting...
          </Button>
        ) : isConnected ? (
          <>
            <Button variant="outline" size="sm" onClick={onConfigure} className="flex-1">
              Configure
            </Button>
            <Button variant="ghost" size="sm" onClick={onDisconnect} className="text-destructive">
              Disconnect
            </Button>
          </>
        ) : (
          <Button onClick={onConnect} className="w-full">
            Connect
          </Button>
        )}
      </div>
    </div>
  )
}
