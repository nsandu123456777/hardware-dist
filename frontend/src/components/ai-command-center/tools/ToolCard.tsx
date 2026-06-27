import * as React from 'react'
import { ChevronDown, ChevronUp, Loader2, CheckCircle2, XCircle, RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

interface ToolCardProps {
  title: string
  icon: React.ReactNode
  status: 'pending' | 'complete' | 'error'
  onRegenerate?: () => void
  defaultExpanded?: boolean
  children: React.ReactNode
  className?: string
}

export function ToolCard({
  title,
  icon,
  status,
  onRegenerate,
  defaultExpanded = true,
  children,
  className,
}: ToolCardProps) {
  const [expanded, setExpanded] = React.useState(defaultExpanded)

  const statusIcon = {
    pending: <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />,
    complete: <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />,
    error: <XCircle className="h-3.5 w-3.5 text-destructive" />,
  }

  return (
    <div
      className={cn(
        'rounded-lg border bg-background/50 overflow-hidden',
        status === 'error' && 'border-destructive/50',
        className
      )}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-3 py-2 bg-muted/30 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">{icon}</span>
          <span className="text-xs font-medium">{title}</span>
          {statusIcon[status]}
        </div>
        <div className="flex items-center gap-1">
          {onRegenerate && status !== 'pending' && (
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={(e) => {
                e.stopPropagation()
                onRegenerate()
              }}
              title="Regenerate"
            >
              <RefreshCw className="h-3 w-3" />
            </Button>
          )}
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </div>
      </div>

      {/* Content */}
      {expanded && <div className="p-3">{children}</div>}
    </div>
  )
}
