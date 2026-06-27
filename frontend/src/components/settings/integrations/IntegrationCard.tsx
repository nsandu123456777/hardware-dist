import { Link } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { IntegrationDefinition } from '@/lib/integrations/registry'

interface IntegrationCardProps {
  integration: IntegrationDefinition
  installed?: boolean
  connectionCount?: number
}

/**
 * Square card for integration marketplace grid.
 * Displays brand logo, name, description, and "Installed" badge.
 * Click navigates to detail page.
 */
export function IntegrationCard({ integration, installed, connectionCount }: IntegrationCardProps) {
  const Logo = integration.logo

  return (
    <Link
      to={`/settings/integrations/${integration.id}`}
      className={cn(
        'group relative flex flex-col rounded-lg border bg-card p-4',
        'transition-all hover:border-primary/50 hover:shadow-md',
        'min-h-[160px]'
      )}
    >
      {/* Installed Badge */}
      {installed && (
        <div className="absolute right-3 top-3 flex items-center gap-1 text-green-600">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span className="text-[11px] font-medium">Installed</span>
        </div>
      )}

      {/* Logo */}
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-md border bg-background">
        <span style={integration.logoColor ? { color: integration.logoColor } : undefined}>
          <Logo className="h-5 w-5" />
        </span>
      </div>

      {/* Name */}
      <h3 className="text-sm font-medium text-foreground">{integration.name}</h3>

      {/* Description */}
      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{integration.description}</p>

      {/* Connection count (if multiple) */}
      {installed && connectionCount && connectionCount > 1 && (
        <p className="mt-1.5 text-[11px] text-muted-foreground">{connectionCount} connected</p>
      )}

      {/* Official badge */}
      <div className="mt-auto pt-2">
        <span className="inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
          Official
        </span>
      </div>
    </Link>
  )
}
