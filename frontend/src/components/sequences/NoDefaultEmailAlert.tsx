import { Link } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

interface NoDefaultEmailAlertProps {
  hasConnections: boolean
}

/**
 * Alert banner shown when no default email is configured for sequences
 *
 * Shows different messaging based on whether any email connections exist:
 * - No connections: Prompts to connect an email account
 * - Has connections but no default: Prompts to set a default
 */
export function NoDefaultEmailAlert({ hasConnections }: NoDefaultEmailAlertProps) {
  return (
    <Alert className="border-yellow-200 bg-yellow-50 dark:border-yellow-900/50 dark:bg-yellow-900/20">
      <AlertTriangle className="h-4 w-4 text-yellow-600 dark:text-yellow-500" />
      <AlertTitle className="text-yellow-800 dark:text-yellow-400">No Default Email Configured</AlertTitle>
      <AlertDescription className="text-yellow-700 dark:text-yellow-500">
        {hasConnections ? (
          <>
            You have email accounts connected but none is set as default. Sequences will not be able to send emails
            until you set a default.
          </>
        ) : (
          <>Connect an email account to send sequences. Sequences require a default email account to send from.</>
        )}
        <div className="mt-3">
          <Button variant="outline" size="sm" asChild>
            <Link to="/settings?tab=email">{hasConnections ? 'Set Default Email' : 'Connect Email Account'}</Link>
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  )
}
