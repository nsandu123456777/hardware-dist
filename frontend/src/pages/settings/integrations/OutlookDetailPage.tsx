import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { IntegrationDetailLayout, ConnectionCard, ChannelScopeSelector } from '@/components/settings/integrations'
import { Button } from '@/components/ui/button'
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
import {
  useEmailConnections,
  useDeleteEmailConnection,
  useTestEmailConnection,
  useSetDefaultEmailConnection,
  useSyncEmailConnection,
  type ChannelScope,
} from '@/hooks/api/useEmailConnections'
import { Loader2, Mail } from 'lucide-react'

export default function OutlookDetailPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [scope, setScope] = useState<ChannelScope>('workspace')
  const [branchId, setBranchId] = useState<string | null>(null)
  const [departmentId, setDepartmentId] = useState<string | null>(null)
  const [isConnecting, setIsConnecting] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [testingId, setTestingId] = useState<string | null>(null)
  const [syncingId, setSyncingId] = useState<string | null>(null)

  const { data: connections, refetch } = useEmailConnections()
  const deleteConnection = useDeleteEmailConnection()
  const testConnection = useTestEmailConnection()
  const setDefaultConnection = useSetDefaultEmailConnection()
  const syncConnection = useSyncEmailConnection()

  // Filter to Outlook connections only
  const outlookConnections = connections?.filter((c) => c.provider === 'outlook') ?? []

  // Handle OAuth callback
  useEffect(() => {
    const connected = searchParams.get('connected')
    const success = searchParams.get('success')
    const error = searchParams.get('error')

    if (connected === 'outlook') {
      if (success === 'true') {
        toast.success('Outlook connected successfully')
        refetch()
      } else if (error) {
        toast.error(`Failed to connect Outlook: ${error}`)
      }
      setSearchParams({}, { replace: true })
    }
  }, [searchParams, setSearchParams, refetch])

  const handleConnect = async () => {
    // Validate scope configuration
    if (scope === 'branch' && !branchId) {
      toast.error('Please select a branch for branch-scoped access')
      return
    }
    if (scope === 'department') {
      if (!branchId) {
        toast.error('Please select a branch for department-scoped access')
        return
      }
      if (!departmentId) {
        toast.error('Please select a department for department-scoped access')
        return
      }
    }

    setIsConnecting(true)
    try {
      const { startOAuthFlow } = await import('@/hooks/api/useEmailConnections')

      await startOAuthFlow('outlook', {
        scope,
        branchId,
        departmentId,
        onSuccess: () => {
          toast.success('Outlook connected successfully')
          refetch()
          setIsConnecting(false)
        },
        onError: (error) => {
          toast.error(`Failed to connect Outlook: ${error}`)
          setIsConnecting(false)
        },
      })
    } catch {
      toast.error('Failed to start OAuth flow')
      setIsConnecting(false)
    }
  }

  const handleTest = async (id: string) => {
    setTestingId(id)
    try {
      await testConnection.mutateAsync(id)
      toast.success('Connection test successful')
    } catch {
      toast.error('Connection test failed')
    } finally {
      setTestingId(null)
    }
  }

  const handleSync = async (id: string) => {
    setSyncingId(id)
    try {
      await syncConnection.mutateAsync({ id })
      toast.success('Sync started')
    } catch {
      toast.error('Failed to start sync')
    } finally {
      setSyncingId(null)
    }
  }

  const handleSetDefault = async (id: string) => {
    try {
      await setDefaultConnection.mutateAsync(id)
      toast.success('Set as default')
    } catch {
      toast.error('Failed to set as default')
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    try {
      await deleteConnection.mutateAsync(deleteId)
      toast.success('Connection deleted')
    } catch {
      toast.error('Failed to delete connection')
    } finally {
      setDeleteId(null)
    }
  }

  return (
    <>
      <IntegrationDetailLayout
        integrationId="outlook"
        overview={
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>Connect your Outlook or Microsoft 365 account to send and receive emails directly from Zorah CRM.</p>
            <ul className="list-inside list-disc space-y-1">
              <li>Send emails from your Outlook address</li>
              <li>Automatic email tracking and logging</li>
              <li>Works with Microsoft 365 business accounts</li>
              <li>Thread conversations with contacts</li>
            </ul>
          </div>
        }
        connectedSection={
          outlookConnections.length > 0 ? (
            <div className="space-y-4">
              <h2 className="text-base font-medium">Connected Accounts ({outlookConnections.length})</h2>
              <div className="space-y-3">
                {outlookConnections.map((connection) => (
                  <ConnectionCard
                    key={connection.id}
                    identifier={connection.email}
                    status={connection.isActive ? 'active' : 'inactive'}
                    isDefault={connection.isDefault}
                    isPersonal={connection.isPersonal}
                    lastSyncAt={connection.lastSyncAt}
                    actions={{
                      onTest: () => handleTest(connection.id),
                      onSync: () => handleSync(connection.id),
                      onSetDefault: !connection.isDefault ? () => handleSetDefault(connection.id) : undefined,
                      onDelete: () => setDeleteId(connection.id),
                    }}
                    loading={{
                      testing: testingId === connection.id,
                      syncing: syncingId === connection.id,
                      deleting: deleteConnection.isPending && deleteId === connection.id,
                    }}
                  />
                ))}
              </div>
            </div>
          ) : null
        }
        addSection={
          <div className="space-y-4">
            <ChannelScopeSelector
              scope={scope}
              branchId={branchId}
              departmentId={departmentId}
              onScopeChange={setScope}
              onBranchChange={setBranchId}
              onDepartmentChange={setDepartmentId}
              disabled={isConnecting}
            />
            <Button onClick={handleConnect} disabled={isConnecting}>
              {isConnecting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Connecting...
                </>
              ) : (
                <>
                  <Mail className="mr-2 h-4 w-4" />
                  Connect Outlook
                </>
              )}
            </Button>
          </div>
        }
      />

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Email Connection</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this email connection? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
