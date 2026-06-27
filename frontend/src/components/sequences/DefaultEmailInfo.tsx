import { Link } from 'react-router-dom'
import { Mail, Settings } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { type EmailConnection } from '@/hooks/api/useEmailConnections'

interface DefaultEmailInfoProps {
  connection: EmailConnection
}

/**
 * Format provider name for display
 */
function formatProvider(provider: string): string {
  switch (provider) {
    case 'gmail':
      return 'Gmail'
    case 'outlook':
      return 'Outlook'
    case 'imap':
      return 'IMAP'
    default:
      return provider.charAt(0).toUpperCase() + provider.slice(1)
  }
}

/**
 * Displays the default email connection info for sequence sending
 *
 * Shows email address, provider badge, and link to settings.
 * Used in SequenceDetail page to show which email sequences will send from.
 */
export function DefaultEmailInfo({ connection }: DefaultEmailInfoProps) {
  return (
    <div className="flex items-center justify-between rounded-lg border p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          <Mail className="h-5 w-5 text-primary" />
        </div>
        <div>
          <p className="font-medium">{connection.email}</p>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-xs">
              {formatProvider(connection.provider)}
            </Badge>
            {connection.displayName && <span className="text-sm text-muted-foreground">{connection.displayName}</span>}
          </div>
        </div>
      </div>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              to="/settings?tab=email"
              className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Settings className="h-4 w-4" />
              <span className="sr-only">Email settings</span>
            </Link>
          </TooltipTrigger>
          <TooltipContent>Change default email</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  )
}
