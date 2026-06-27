import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Loader2, Eye, EyeOff, Copy, CheckCircle2, XCircle } from 'lucide-react'
import { IntegrationDetailLayout } from '@/components/settings/integrations'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { usePayfastSettings, useUpdatePayfastSettings, useTestPayfastConnection } from '@/hooks/api/usePayfastSettings'

const payfastSchema = z.object({
  payfastEnabled: z.boolean(),
  payfastMerchantId: z.string().min(1, 'Merchant ID is required').max(100),
  payfastMerchantKey: z.string().min(1, 'Merchant Key is required').max(100),
  payfastPassphrase: z.string().min(1, 'Passphrase is required').max(100),
  payfastSandbox: z.boolean(),
})

type PayfastFormData = z.infer<typeof payfastSchema>

export default function PayfastDetailPage() {
  const [showMerchantKey, setShowMerchantKey] = useState(false)
  const [showPassphrase, setShowPassphrase] = useState(false)

  const { data: settingsData, refetch } = usePayfastSettings()
  const updateSettings = useUpdatePayfastSettings()
  const testConnection = useTestPayfastConnection()

  const settings = settingsData?.settings

  const form = useForm<PayfastFormData>({
    resolver: zodResolver(payfastSchema),
    defaultValues: {
      payfastEnabled: false,
      payfastMerchantId: '',
      payfastMerchantKey: '',
      payfastPassphrase: '',
      payfastSandbox: true,
    },
  })

  // Update form when settings load
  useEffect(() => {
    if (settings) {
      form.reset({
        payfastEnabled: settings.payfastEnabled,
        payfastMerchantId: settings.payfastMerchantId || '',
        payfastMerchantKey: settings.payfastMerchantKey || '',
        payfastPassphrase: settings.payfastPassphrase || '',
        payfastSandbox: settings.payfastSandbox,
      })
    }
  }, [settings, form])

  const onSubmit = async (data: PayfastFormData) => {
    try {
      await updateSettings.mutateAsync(data)
      toast.success('PayFast settings saved successfully')
      refetch()
    } catch {
      toast.error('Failed to save PayFast settings')
    }
  }

  const handleTestConnection = async () => {
    try {
      const result = await testConnection.mutateAsync()
      if (result.success) {
        toast.success('Connection test successful!')
      } else {
        toast.error(result.error || 'Connection test failed')
      }
    } catch {
      toast.error('Failed to test connection')
    }
  }

  const handleCopyWebhookUrl = async () => {
    if (!settings?.webhookUrl) return
    try {
      await navigator.clipboard.writeText(settings.webhookUrl)
      toast.success('Webhook URL copied to clipboard')
    } catch {
      toast.error('Failed to copy webhook URL')
    }
  }

  const isConnected = settings?.payfastEnabled && settings?.payfastMerchantId

  return (
    <IntegrationDetailLayout
      integrationId="payfast"
      overview={
        <div className="space-y-3 text-sm text-muted-foreground">
          <p>PayFast is South Africa's leading payment gateway, allowing you to accept payments via:</p>
          <ul className="list-inside list-disc space-y-1">
            <li>Credit and debit cards (Visa, Mastercard, American Express)</li>
            <li>Instant EFT (Capitec, FNB, Standard Bank, etc.)</li>
            <li>SnapScan and Zapper</li>
            <li>Mobicred and other payment methods</li>
          </ul>
          <p className="pt-2">
            Once configured, a "Pay Now" button will appear on your public invoices, allowing customers to pay securely
            via PayFast's hosted payment page.
          </p>
        </div>
      }
      connectedSection={
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Connection Status</h2>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-3">
              {isConnected ? (
                <>
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                  <div>
                    <p className="font-medium text-green-600">Connected</p>
                    <p className="text-sm text-muted-foreground">Merchant ID: {settings?.payfastMerchantId}</p>
                    <p className="text-sm text-muted-foreground">
                      Environment: {settings?.payfastSandbox ? 'Sandbox' : 'Production'}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <XCircle className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="font-medium text-muted-foreground">Not Connected</p>
                    <p className="text-sm text-muted-foreground">Configure your PayFast credentials below</p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      }
      addSection={
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Enable PayFast */}
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="payfastEnabled">Enable PayFast</Label>
              <p className="text-xs text-muted-foreground">Show "Pay Now" button on public invoices</p>
            </div>
            <Switch
              id="payfastEnabled"
              checked={form.watch('payfastEnabled')}
              onCheckedChange={(checked) => form.setValue('payfastEnabled', checked)}
            />
          </div>

          {/* Merchant ID */}
          <div className="space-y-2">
            <Label htmlFor="payfastMerchantId">Merchant ID *</Label>
            <Input id="payfastMerchantId" {...form.register('payfastMerchantId')} placeholder="10000100" />
            {form.formState.errors.payfastMerchantId && (
              <p className="text-sm text-destructive">{form.formState.errors.payfastMerchantId.message}</p>
            )}
            <p className="text-xs text-muted-foreground">
              Find this in your PayFast dashboard under Settings → Integration
            </p>
          </div>

          {/* Merchant Key */}
          <div className="space-y-2">
            <Label htmlFor="payfastMerchantKey">Merchant Key *</Label>
            <div className="relative">
              <Input
                id="payfastMerchantKey"
                type={showMerchantKey ? 'text' : 'password'}
                {...form.register('payfastMerchantKey')}
                placeholder="Your merchant key"
                className="pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0 top-0 h-full px-3"
                onClick={() => setShowMerchantKey(!showMerchantKey)}
              >
                {showMerchantKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
            {form.formState.errors.payfastMerchantKey && (
              <p className="text-sm text-destructive">{form.formState.errors.payfastMerchantKey.message}</p>
            )}
          </div>

          {/* Passphrase */}
          <div className="space-y-2">
            <Label htmlFor="payfastPassphrase">Passphrase *</Label>
            <div className="relative">
              <Input
                id="payfastPassphrase"
                type={showPassphrase ? 'text' : 'password'}
                {...form.register('payfastPassphrase')}
                placeholder="Your passphrase"
                className="pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0 top-0 h-full px-3"
                onClick={() => setShowPassphrase(!showPassphrase)}
              >
                {showPassphrase ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
            {form.formState.errors.payfastPassphrase && (
              <p className="text-sm text-destructive">{form.formState.errors.payfastPassphrase.message}</p>
            )}
            <p className="text-xs text-muted-foreground">
              Used to verify webhook authenticity. Set this in your PayFast dashboard.
            </p>
          </div>

          {/* Environment Toggle */}
          <div className="flex items-center justify-between rounded-lg border p-4">
            <div className="space-y-0.5">
              <Label htmlFor="payfastSandbox">Sandbox Mode</Label>
              <p className="text-xs text-muted-foreground">Use PayFast sandbox for testing (no real payments)</p>
            </div>
            <Switch
              id="payfastSandbox"
              checked={form.watch('payfastSandbox')}
              onCheckedChange={(checked) => form.setValue('payfastSandbox', checked)}
            />
          </div>

          {/* Webhook URL */}
          {settings?.webhookUrl && (
            <div className="space-y-2">
              <Label>Webhook URL (ITN)</Label>
              <div className="flex gap-2">
                <Input value={settings.webhookUrl} readOnly className="font-mono text-xs" />
                <Button type="button" variant="outline" size="icon" onClick={handleCopyWebhookUrl} className="shrink-0">
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Add this URL to your PayFast dashboard under Settings → Integration → Notify URL
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3">
            <Button type="submit" disabled={updateSettings.isPending}>
              {updateSettings.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Settings'
              )}
            </Button>

            {isConnected && (
              <Button
                type="button"
                variant="outline"
                onClick={handleTestConnection}
                disabled={testConnection.isPending}
              >
                {testConnection.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Testing...
                  </>
                ) : (
                  'Test Connection'
                )}
              </Button>
            )}
          </div>
        </form>
      }
    />
  )
}
