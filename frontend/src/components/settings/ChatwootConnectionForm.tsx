/**
 * Chatwoot Connection Form Component
 *
 * Form for adding or editing a Chatwoot connection.
 * Includes validation and testing of credentials before saving.
 */

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Check, Loader2, AlertCircle, Eye, EyeOff, HelpCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { getApiErrorMessage } from '@/lib/api-errors'
import { cn } from '@/utils/cn'

interface ChatwootConnectionFormProps {
  onSuccess: () => void
  onCancel: () => void
}

interface FormData {
  name: string
  baseUrl: string
  accountId: string
  apiAccessToken: string
  webhookSecret: string
}

interface TestResult {
  valid: boolean
  accountName?: string
  inboxCount?: number
  error?: string
}

export function ChatwootConnectionForm({ onSuccess, onCancel }: ChatwootConnectionFormProps) {
  const [formData, setFormData] = useState<FormData>({
    name: '',
    baseUrl: '',
    accountId: '',
    apiAccessToken: '',
    webhookSecret: '',
  })
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({})
  const [testResult, setTestResult] = useState<TestResult | null>(null)
  const [showToken, setShowToken] = useState(false)
  const [showSecret, setShowSecret] = useState(false)

  // Test connection mutation
  const testMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/chatwoot/connections/test', {
        baseUrl: formData.baseUrl,
        accountId: parseInt(formData.accountId, 10),
        apiAccessToken: formData.apiAccessToken,
      })
      return res.data as TestResult
    },
    onSuccess: (result) => {
      setTestResult(result)
    },
    onError: (error: Error) => {
      setTestResult({
        valid: false,
        error: getApiErrorMessage(error, 'Connection test failed'),
      })
    },
  })

  // Create connection mutation
  const createMutation = useMutation({
    mutationFn: async () => {
      await api.post('/chatwoot/connections', {
        name: formData.name,
        baseUrl: formData.baseUrl,
        accountId: parseInt(formData.accountId, 10),
        apiAccessToken: formData.apiAccessToken,
        webhookSecret: formData.webhookSecret || undefined,
      })
    },
    onSuccess: () => {
      onSuccess()
    },
    onError: (error: Error) => {
      const message = getApiErrorMessage(error, 'Failed to create connection')
      setErrors({ name: message })
    },
  })

  const validateForm = (): boolean => {
    const newErrors: Partial<Record<keyof FormData, string>> = {}

    if (!formData.name.trim()) {
      newErrors.name = 'Name is required'
    }

    if (!formData.baseUrl.trim()) {
      newErrors.baseUrl = 'Chatwoot URL is required'
    } else if (!formData.baseUrl.startsWith('https://') && !formData.baseUrl.includes('localhost')) {
      newErrors.baseUrl = 'URL must use HTTPS'
    }

    if (!formData.accountId.trim()) {
      newErrors.accountId = 'Account ID is required'
    } else if (!/^\d+$/.test(formData.accountId)) {
      newErrors.accountId = 'Account ID must be a number'
    }

    if (!formData.apiAccessToken.trim()) {
      newErrors.apiAccessToken = 'API Access Token is required'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleTest = () => {
    if (validateForm()) {
      setTestResult(null)
      testMutation.mutate()
    }
  }

  const handleSubmit = () => {
    if (validateForm()) {
      createMutation.mutate()
    }
  }

  const updateField = (field: keyof FormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => ({ ...prev, [field]: undefined }))
    setTestResult(null)
  }

  return (
    <div className="space-y-4">
      <h4 className="font-medium">Add Chatwoot Connection</h4>

      {/* Name */}
      <div>
        <label className="text-sm font-medium" htmlFor="name">
          Connection Name
        </label>
        <input
          id="name"
          type="text"
          value={formData.name}
          onChange={(e) => updateField('name', e.target.value)}
          placeholder="e.g., Main Support"
          className={cn(
            'mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm',
            errors.name && 'border-destructive'
          )}
        />
        {errors.name && <p className="mt-1 text-xs text-destructive">{errors.name}</p>}
      </div>

      {/* Base URL */}
      <div>
        <label className="text-sm font-medium" htmlFor="baseUrl">
          Chatwoot URL
        </label>
        <input
          id="baseUrl"
          type="url"
          value={formData.baseUrl}
          onChange={(e) => updateField('baseUrl', e.target.value)}
          placeholder="https://app.chatwoot.com"
          className={cn(
            'mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm',
            errors.baseUrl && 'border-destructive'
          )}
        />
        {errors.baseUrl && <p className="mt-1 text-xs text-destructive">{errors.baseUrl}</p>}
        <p className="mt-1 text-xs text-muted-foreground">Your Chatwoot instance URL (cloud or self-hosted)</p>
      </div>

      {/* Account ID */}
      <div>
        <div className="flex items-center gap-1">
          <label className="text-sm font-medium" htmlFor="accountId">
            Account ID
          </label>
          <a
            href="https://www.chatwoot.com/docs/product/others/account-id"
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground hover:text-foreground"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </a>
        </div>
        <input
          id="accountId"
          type="text"
          value={formData.accountId}
          onChange={(e) => updateField('accountId', e.target.value)}
          placeholder="1"
          className={cn(
            'mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm',
            errors.accountId && 'border-destructive'
          )}
        />
        {errors.accountId && <p className="mt-1 text-xs text-destructive">{errors.accountId}</p>}
        <p className="mt-1 text-xs text-muted-foreground">Found in Settings &gt; Account Settings</p>
      </div>

      {/* API Access Token */}
      <div>
        <div className="flex items-center gap-1">
          <label className="text-sm font-medium" htmlFor="apiAccessToken">
            API Access Token
          </label>
          <a
            href="https://www.chatwoot.com/docs/product/user-guide/features/profile-settings/#access-token"
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground hover:text-foreground"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </a>
        </div>
        <div className="relative mt-1">
          <input
            id="apiAccessToken"
            type={showToken ? 'text' : 'password'}
            value={formData.apiAccessToken}
            onChange={(e) => updateField('apiAccessToken', e.target.value)}
            placeholder="Enter your API access token"
            className={cn(
              'w-full rounded-md border bg-background px-3 py-2 pr-10 text-sm',
              errors.apiAccessToken && 'border-destructive'
            )}
          />
          <button
            type="button"
            onClick={() => setShowToken(!showToken)}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.apiAccessToken && <p className="mt-1 text-xs text-destructive">{errors.apiAccessToken}</p>}
        <p className="mt-1 text-xs text-muted-foreground">Found in Profile Settings &gt; Access Token</p>
      </div>

      {/* Webhook Secret (Optional) */}
      <div>
        <label className="text-sm font-medium" htmlFor="webhookSecret">
          Webhook Secret <span className="font-normal text-muted-foreground">(Optional)</span>
        </label>
        <div className="relative mt-1">
          <input
            id="webhookSecret"
            type={showSecret ? 'text' : 'password'}
            value={formData.webhookSecret}
            onChange={(e) => updateField('webhookSecret', e.target.value)}
            placeholder="Enter webhook secret for security"
            className="w-full rounded-md border bg-background px-3 py-2 pr-10 text-sm"
          />
          <button
            type="button"
            onClick={() => setShowSecret(!showSecret)}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">Used to verify webhook requests from Chatwoot</p>
      </div>

      {/* Test Result */}
      {testResult && (
        <div
          className={cn(
            'rounded-lg p-3 text-sm',
            testResult.valid
              ? 'bg-green-500/10 text-green-700 dark:text-green-400'
              : 'bg-destructive/10 text-destructive'
          )}
        >
          {testResult.valid ? (
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4" />
              <span>
                Connected to <strong>{testResult.accountName}</strong> with {testResult.inboxCount} inbox
                {testResult.inboxCount !== 1 ? 'es' : ''}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              <span>{testResult.error}</span>
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-2">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="outline" onClick={handleTest} disabled={testMutation.isPending}>
          {testMutation.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Testing...
            </>
          ) : (
            'Test Connection'
          )}
        </Button>
        <Button onClick={handleSubmit} disabled={!testResult?.valid || createMutation.isPending}>
          {createMutation.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Creating...
            </>
          ) : (
            'Create Connection'
          )}
        </Button>
      </div>
    </div>
  )
}
