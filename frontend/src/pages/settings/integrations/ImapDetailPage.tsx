import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { IntegrationDetailLayout, ConnectionCard, ChannelScopeSelector } from '@/components/settings/integrations'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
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
  useCreateImapConnection,
  useDeleteEmailConnection,
  useTestEmailConnection,
  useSetDefaultEmailConnection,
  useSyncEmailConnection,
  type ChannelScope,
} from '@/hooks/api/useEmailConnections'
import { Loader2, Eye, EyeOff } from 'lucide-react'

const imapSchema = z.object({
  email: z.string().email('Invalid email address'),
  displayName: z.string().optional(),
  imapHost: z.string().min(1, 'IMAP host is required'),
  imapPort: z.coerce.number().int().min(1).max(65535).default(993),
  smtpHost: z.string().min(1, 'SMTP host is required'),
  smtpPort: z.coerce.number().int().min(1).max(65535).default(587),
  password: z.string().min(1, 'Password is required'),
  useTls: z.boolean().default(true),
})

type ImapFormData = z.infer<typeof imapSchema>

const PRESETS = [
  { name: 'Gmail', imapHost: 'imap.gmail.com', imapPort: 993, smtpHost: 'smtp.gmail.com', smtpPort: 587 },
  { name: 'Outlook', imapHost: 'outlook.office365.com', imapPort: 993, smtpHost: 'smtp.office365.com', smtpPort: 587 },
  { name: 'Yahoo', imapHost: 'imap.mail.yahoo.com', imapPort: 993, smtpHost: 'smtp.mail.yahoo.com', smtpPort: 587 },
  { name: 'iCloud', imapHost: 'imap.mail.me.com', imapPort: 993, smtpHost: 'smtp.mail.me.com', smtpPort: 587 },
]

export default function ImapDetailPage() {
  const [scope, setScope] = useState<ChannelScope>('workspace')
  const [branchId, setBranchId] = useState<string | null>(null)
  const [departmentId, setDepartmentId] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [testingId, setTestingId] = useState<string | null>(null)
  const [syncingId, setSyncingId] = useState<string | null>(null)

  const { data: connections, refetch } = useEmailConnections()
  const createConnection = useCreateImapConnection()
  const deleteConnection = useDeleteEmailConnection()
  const testConnection = useTestEmailConnection()
  const setDefaultConnection = useSetDefaultEmailConnection()
  const syncConnection = useSyncEmailConnection()

  // Filter to IMAP connections only
  const imapConnections = connections?.filter((c) => c.provider === 'imap') ?? []

  const form = useForm<ImapFormData>({
    resolver: zodResolver(imapSchema),
    defaultValues: {
      email: '',
      displayName: '',
      imapHost: '',
      imapPort: 993,
      smtpHost: '',
      smtpPort: 587,
      password: '',
      useTls: true,
    },
  })

  const handlePresetSelect = (presetName: string) => {
    const preset = PRESETS.find((p) => p.name === presetName)
    if (preset) {
      form.setValue('imapHost', preset.imapHost)
      form.setValue('imapPort', preset.imapPort)
      form.setValue('smtpHost', preset.smtpHost)
      form.setValue('smtpPort', preset.smtpPort)
    }
  }

  const onSubmit = async (data: ImapFormData) => {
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

    try {
      await createConnection.mutateAsync({
        ...data,
        scope,
        branchId,
        departmentId,
      })
      toast.success('IMAP connection created')
      form.reset()
      refetch()
    } catch {
      toast.error('Failed to create connection')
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
        integrationId="imap"
        overview={
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              Connect any email provider using standard IMAP and SMTP protocols. Use this option if your email provider
              doesn't have a dedicated integration.
            </p>
            <ul className="list-inside list-disc space-y-1">
              <li>Works with any email provider that supports IMAP</li>
              <li>Requires IMAP and SMTP server settings</li>
              <li>May require app-specific password for security</li>
            </ul>
          </div>
        }
        connectedSection={
          imapConnections.length > 0 ? (
            <div className="space-y-4">
              <h2 className="text-base font-medium">Connected Accounts ({imapConnections.length})</h2>
              <div className="space-y-3">
                {imapConnections.map((connection) => (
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
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Channel Scope */}
            <ChannelScopeSelector
              scope={scope}
              branchId={branchId}
              departmentId={departmentId}
              onScopeChange={setScope}
              onBranchChange={setBranchId}
              onDepartmentChange={setDepartmentId}
              disabled={createConnection.isPending}
            />

            {/* Preset Selector */}
            <div className="space-y-2">
              <Label>Quick Setup (Optional)</Label>
              <Select onValueChange={handlePresetSelect}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a provider preset..." />
                </SelectTrigger>
                <SelectContent>
                  {PRESETS.map((preset) => (
                    <SelectItem key={preset.name} value={preset.name}>
                      {preset.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                This will auto-fill server settings. You still need to enter your email and password.
              </p>
            </div>

            {/* Email */}
            <div className="space-y-2">
              <Label htmlFor="email">Email Address *</Label>
              <Input id="email" type="email" {...form.register('email')} placeholder="you@example.com" />
              {form.formState.errors.email && (
                <p className="text-sm text-destructive">{form.formState.errors.email.message}</p>
              )}
            </div>

            {/* Display Name */}
            <div className="space-y-2">
              <Label htmlFor="displayName">Display Name (Optional)</Label>
              <Input id="displayName" {...form.register('displayName')} placeholder="John Doe" />
            </div>

            {/* IMAP Settings */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="imapHost">IMAP Host *</Label>
                <Input id="imapHost" {...form.register('imapHost')} placeholder="imap.example.com" />
                {form.formState.errors.imapHost && (
                  <p className="text-sm text-destructive">{form.formState.errors.imapHost.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="imapPort">IMAP Port *</Label>
                <Input id="imapPort" type="number" {...form.register('imapPort')} />
              </div>
            </div>

            {/* SMTP Settings */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="smtpHost">SMTP Host *</Label>
                <Input id="smtpHost" {...form.register('smtpHost')} placeholder="smtp.example.com" />
                {form.formState.errors.smtpHost && (
                  <p className="text-sm text-destructive">{form.formState.errors.smtpHost.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="smtpPort">SMTP Port *</Label>
                <Input id="smtpPort" type="number" {...form.register('smtpPort')} />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-2">
              <Label htmlFor="password">Password *</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  {...form.register('password')}
                  placeholder="Your email password or app-specific password"
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-full px-3"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
              {form.formState.errors.password && (
                <p className="text-sm text-destructive">{form.formState.errors.password.message}</p>
              )}
            </div>

            {/* Use TLS */}
            <div className="flex items-center space-x-2">
              <Checkbox
                id="useTls"
                checked={form.watch('useTls')}
                onCheckedChange={(checked) => form.setValue('useTls', !!checked)}
              />
              <Label htmlFor="useTls" className="cursor-pointer">
                Use TLS encryption (recommended)
              </Label>
            </div>

            {/* Submit */}
            <Button type="submit" disabled={createConnection.isPending}>
              {createConnection.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Connecting...
                </>
              ) : (
                'Connect IMAP Account'
              )}
            </Button>
          </form>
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
