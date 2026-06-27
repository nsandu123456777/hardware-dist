import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Shield,
  ShieldCheck,
  ShieldOff,
  Monitor,
  Trash2,
  Key,
  Copy,
  Check,
  Smartphone,
  Globe,
  Laptop,
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { SettingsPageWrapper } from '@/components/settings'
import { TeamSettings } from '@/components/settings'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { toast } from 'sonner'
import { useAuthStore } from '@/store/auth'
import {
  useTwoFactorStatus,
  useSetupTwoFactor,
  useVerifyTwoFactor,
  useDisableTwoFactor,
  useRegenerateBackupCodes,
  useSessions,
  useRevokeSession,
  useRevokeAllSessions,
  useLoginHistory,
  useDeleteAccount,
} from '@/hooks/api/useSettings'
import type { Session, LoginHistoryEntry } from '@/hooks/api/useSettings'
import { formatDistanceToNow } from 'date-fns'
import { getErrorMessage } from '@/utils/errors'

/**
 * Team & Security settings page.
 *
 * Combines TeamSettings component with Security section using tabs.
 */
export default function TeamSecurityPage(): JSX.Element {
  const [activeTab, setActiveTab] = useState('team')

  return (
    <SettingsPageWrapper
      title="Team & Security"
      description="Manage team members, roles, and security settings"
      breadcrumbs={[{ label: 'Team & Security' }]}
    >
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-6">
          <TabsTrigger value="team">Team Members</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>

        <TabsContent value="team" className="mt-0">
          <TeamSettings />
        </TabsContent>

        <TabsContent value="security" className="mt-0">
          <SecuritySection />
        </TabsContent>
      </Tabs>
    </SettingsPageWrapper>
  )
}

function SecuritySection(): JSX.Element {
  return (
    <div className="space-y-6">
      <TwoFactorSection />
      <SessionsSection />
      <LoginHistorySection />
      <DangerZone />
    </div>
  )
}

function TwoFactorSection(): JSX.Element {
  const { data: status, isLoading } = useTwoFactorStatus()
  const setupMutation = useSetupTwoFactor()
  const verifyMutation = useVerifyTwoFactor()
  const disableMutation = useDisableTwoFactor()
  const regenerateMutation = useRegenerateBackupCodes()

  const [showSetupDialog, setShowSetupDialog] = useState(false)
  const [showDisableDialog, setShowDisableDialog] = useState(false)
  const [showRegenerateDialog, setShowRegenerateDialog] = useState(false)
  const [showBackupCodesDialog, setShowBackupCodesDialog] = useState(false)
  const [setupData, setSetupData] = useState<{ secret: string; otpAuthUrl: string } | null>(null)
  const [backupCodes, setBackupCodes] = useState<string[]>([])
  const [token, setToken] = useState('')
  const [copiedSecret, setCopiedSecret] = useState(false)

  const handleStartSetup = async () => {
    try {
      const data = await setupMutation.mutateAsync()
      setSetupData(data)
      setShowSetupDialog(true)
    } catch {
      toast.error('Failed to start 2FA setup')
    }
  }

  const handleVerifySetup = async () => {
    try {
      const result = await verifyMutation.mutateAsync(token)
      setBackupCodes(result.backupCodes)
      setShowSetupDialog(false)
      setShowBackupCodesDialog(true)
      setToken('')
      toast.success('Two-factor authentication enabled')
    } catch {
      toast.error('Invalid verification code')
    }
  }

  const handleDisable = async () => {
    try {
      await disableMutation.mutateAsync(token)
      setShowDisableDialog(false)
      setToken('')
      toast.success('Two-factor authentication disabled')
    } catch {
      toast.error('Invalid verification code')
    }
  }

  const handleRegenerate = async () => {
    try {
      const result = await regenerateMutation.mutateAsync(token)
      setBackupCodes(result.backupCodes)
      setShowRegenerateDialog(false)
      setShowBackupCodesDialog(true)
      setToken('')
      toast.success('Backup codes regenerated')
    } catch {
      toast.error('Invalid verification code')
    }
  }

  const copySecret = () => {
    if (setupData) {
      navigator.clipboard.writeText(setupData.secret)
      setCopiedSecret(true)
      setTimeout(() => setCopiedSecret(false), 2000)
    }
  }

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-24 w-full" />
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
                <Shield className="h-5 w-5 text-muted-foreground" />
              </div>
              <div>
                <CardTitle>Two-Factor Authentication</CardTitle>
                <CardDescription>Add an extra layer of security to your account</CardDescription>
              </div>
            </div>
            <Badge variant={status?.isEnabled ? 'default' : 'outline'}>
              {status?.isEnabled ? (
                <>
                  <ShieldCheck className="w-3 h-3 mr-1" />
                  Enabled
                </>
              ) : (
                <>
                  <ShieldOff className="w-3 h-3 mr-1" />
                  Not Configured
                </>
              )}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {status?.isEnabled ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Two-factor authentication is enabled. Your account is protected with an authenticator app.
              </p>
              <div className="flex items-center gap-2 text-sm">
                <Key className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">{status.backupCodesRemaining} backup codes remaining</span>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setShowRegenerateDialog(true)}>
                  Regenerate Backup Codes
                </Button>
                <Button variant="destructive" onClick={() => setShowDisableDialog(true)}>
                  Disable 2FA
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Protect your account with two-factor authentication using an authenticator app like Google Authenticator
                or Authy.
              </p>
              <Button onClick={handleStartSetup} disabled={setupMutation.isPending}>
                <Shield className="h-4 w-4 mr-2" />
                Enable 2FA
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Setup Dialog */}
      <Dialog open={showSetupDialog} onOpenChange={setShowSetupDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Set up Two-Factor Authentication</DialogTitle>
            <DialogDescription>
              Scan the QR code with your authenticator app or enter the secret key manually.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {setupData && (
              <>
                <div className="flex justify-center p-4 bg-white dark:bg-gray-800 rounded-lg border">
                  <QRCodeSVG value={setupData.otpAuthUrl} size={160} level="M" includeMargin={true} />
                </div>
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">Or enter this secret key manually:</p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 p-2 bg-muted rounded text-sm font-mono break-all">{setupData.secret}</code>
                    <Button variant="outline" size="icon" onClick={copySecret}>
                      {copiedSecret ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">Enter verification code</p>
                  <Input placeholder="000000" value={token} onChange={(e) => setToken(e.target.value)} maxLength={6} />
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSetupDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleVerifySetup} disabled={token.length < 6 || verifyMutation.isPending}>
              Verify and Enable
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Disable Dialog */}
      <Dialog open={showDisableDialog} onOpenChange={setShowDisableDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Disable Two-Factor Authentication</DialogTitle>
            <DialogDescription>
              Enter your current verification code to disable 2FA. This will make your account less secure.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Input placeholder="000000" value={token} onChange={(e) => setToken(e.target.value)} maxLength={8} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDisableDialog(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDisable}
              disabled={token.length < 6 || disableMutation.isPending}
            >
              Disable 2FA
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Regenerate Dialog */}
      <Dialog open={showRegenerateDialog} onOpenChange={setShowRegenerateDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Regenerate Backup Codes</DialogTitle>
            <DialogDescription>
              Enter your verification code to generate new backup codes. Your old codes will be invalidated.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Input placeholder="000000" value={token} onChange={(e) => setToken(e.target.value)} maxLength={8} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRegenerateDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleRegenerate} disabled={token.length < 6 || regenerateMutation.isPending}>
              Regenerate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Backup Codes Dialog */}
      <Dialog open={showBackupCodesDialog} onOpenChange={setShowBackupCodesDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Your Backup Codes</DialogTitle>
            <DialogDescription>Save these codes in a secure place. Each code can only be used once.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2 p-4 bg-muted rounded-lg">
            {backupCodes.map((code, i) => (
              <code key={i} className="text-sm font-mono text-center py-1">
                {code}
              </code>
            ))}
          </div>
          <DialogFooter>
            <Button onClick={() => setShowBackupCodesDialog(false)}>I've saved these codes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function SessionsSection(): JSX.Element {
  const { data: sessions, isLoading } = useSessions()
  const revokeMutation = useRevokeSession()
  const revokeAllMutation = useRevokeAllSessions()

  const handleRevoke = async (sessionId: string) => {
    try {
      await revokeMutation.mutateAsync(sessionId)
      toast.success('Session revoked')
    } catch {
      toast.error('Failed to revoke session')
    }
  }

  const handleRevokeAll = async () => {
    try {
      await revokeAllMutation.mutateAsync()
      toast.success('All other sessions revoked')
    } catch {
      toast.error('Failed to revoke sessions')
    }
  }

  const getDeviceIcon = (deviceType: string) => {
    switch (deviceType.toLowerCase()) {
      case 'mobile':
        return <Smartphone className="h-5 w-5" />
      case 'tablet':
        return <Laptop className="h-5 w-5" />
      default:
        return <Monitor className="h-5 w-5" />
    }
  }

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-4 w-48" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Active Sessions</CardTitle>
            <CardDescription>Devices where you're currently logged in</CardDescription>
          </div>
          {sessions && sessions.length > 1 && (
            <Button variant="outline" size="sm" onClick={handleRevokeAll}>
              Sign out all other sessions
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {!sessions || sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">No active sessions found</p>
        ) : (
          <div className="space-y-3">
            {sessions.map((session: Session) => (
              <div key={session.id} className="flex items-center justify-between p-3 rounded-lg border">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
                    {getDeviceIcon(session.deviceType)}
                  </div>
                  <div>
                    <p className="font-medium text-sm">
                      {session.browser} on {session.os}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Globe className="h-3 w-3" />
                      <span>{session.ipAddress}</span>
                      {session.location && <span>- {session.location}</span>}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Last active {formatDistanceToNow(new Date(session.lastActiveAt), { addSuffix: true })}
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleRevoke(session.id)}
                  disabled={revokeMutation.isPending}
                >
                  Revoke
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function LoginHistorySection(): JSX.Element {
  const { data: history, isLoading } = useLoginHistory(20)

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-48" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-40 w-full" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Login History</CardTitle>
        <CardDescription>Recent login attempts to your account</CardDescription>
      </CardHeader>
      <CardContent>
        {!history || history.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">No login history found</p>
        ) : (
          <div className="space-y-2">
            {history.map((entry: LoginHistoryEntry) => (
              <div key={entry.id} className="flex items-center justify-between py-2 border-b last:border-0">
                <div className="flex items-center gap-3">
                  <div className={`h-2 w-2 rounded-full ${entry.success ? 'bg-green-500' : 'bg-red-500'}`} />
                  <div>
                    <p className="text-sm">
                      {entry.success ? 'Successful login' : 'Failed login attempt'}
                      {entry.failReason && ` - ${entry.failReason}`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {entry.browser} on {entry.os} - {entry.ipAddress}
                      {entry.location && ` (${entry.location})`}
                    </p>
                  </div>
                </div>
                <span className="text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true })}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function DangerZone(): JSX.Element {
  const navigate = useNavigate()
  const logout = useAuthStore((state) => state.logout)
  const { data: twoFactorStatus } = useTwoFactorStatus()
  const deleteAccountMutation = useDeleteAccount()

  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmEmail, setConfirmEmail] = useState('')
  const [twoFactorCode, setTwoFactorCode] = useState('')

  async function handleDeleteAccount(): Promise<void> {
    if (!password || !confirmEmail) {
      toast.error('Please fill in all fields')
      return
    }

    if (twoFactorStatus?.isEnabled && !twoFactorCode) {
      toast.error('Two-factor authentication code required')
      return
    }

    try {
      const result = await deleteAccountMutation.mutateAsync({
        password,
        confirmEmail,
        twoFactorCode: twoFactorCode || undefined,
      })

      toast.success(`${result.message}. You have ${result.gracePeriodDays} days to cancel.`)

      setTimeout(() => {
        logout()
        navigate('/login')
      }, 2000)
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to delete account'))
    }
  }

  return (
    <Card className="border-destructive/50">
      <CardHeader>
        <div className="flex items-center gap-3">
          <Trash2 className="h-5 w-5 text-destructive" />
          <div>
            <CardTitle className="text-base text-destructive">Danger Zone</CardTitle>
            <CardDescription>Irreversible actions for your account</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between p-4 rounded-lg border border-destructive/20 bg-destructive/5">
          <div>
            <p className="font-medium">Delete Account</p>
            <p className="text-sm text-muted-foreground">
              Permanently delete your account and all associated data. 30-day grace period applies.
            </p>
          </div>
          <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
            <AlertDialogTrigger asChild>
              <Button variant="destructive">Delete Account</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will schedule your account for deletion in 30 days. You can cancel anytime before then. All your
                  data will be permanently removed.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="confirmEmail">Confirm your email</Label>
                  <Input
                    id="confirmEmail"
                    type="email"
                    placeholder="your.email@example.com"
                    value={confirmEmail}
                    onChange={(e) => setConfirmEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Enter your password</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                {twoFactorStatus?.isEnabled && (
                  <div className="space-y-2">
                    <Label htmlFor="twoFactorCode">2FA Code</Label>
                    <Input
                      id="twoFactorCode"
                      type="text"
                      placeholder="000000"
                      maxLength={6}
                      value={twoFactorCode}
                      onChange={(e) => setTwoFactorCode(e.target.value)}
                    />
                  </div>
                )}
              </div>
              <AlertDialogFooter>
                <AlertDialogCancel
                  onClick={() => {
                    setPassword('')
                    setConfirmEmail('')
                    setTwoFactorCode('')
                  }}
                >
                  Cancel
                </AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive hover:bg-destructive/90"
                  onClick={handleDeleteAccount}
                  disabled={deleteAccountMutation.isPending}
                >
                  {deleteAccountMutation.isPending ? 'Deleting...' : 'Delete Account'}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </CardContent>
    </Card>
  )
}
