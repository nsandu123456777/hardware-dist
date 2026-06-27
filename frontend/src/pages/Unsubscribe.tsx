/**
 * Unsubscribe Page
 *
 * Public page for handling email unsubscribe requests.
 * No authentication required.
 */

import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle, AlertCircle, Loader2, Mail, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent } from '@/components/ui/card'
import api from '@/lib/api'

type PageStatus = 'loading' | 'ready' | 'success' | 'error' | 'already'

interface UnsubscribeData {
  email?: string
  firstName?: string
  companyName?: string
  privacyPolicyUrl?: string
  alreadyUnsubscribed?: boolean
}

export function UnsubscribePage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')

  const [status, setStatus] = useState<PageStatus>('loading')
  const [data, setData] = useState<UnsubscribeData>({})
  const [reason, setReason] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    if (!token) {
      setStatus('error')
      setErrorMessage('Missing unsubscribe token')
      return
    }

    // Fetch unsubscribe page data
    api
      .get(`/compliance/unsubscribe?token=${token}`)
      .then((response) => {
        const responseData = response.data.data || response.data
        setData(responseData)
        if (responseData.alreadyUnsubscribed) {
          setStatus('already')
        } else {
          setStatus('ready')
        }
      })
      .catch((error) => {
        setStatus('error')
        setErrorMessage(error.response?.data?.error || 'Invalid or expired unsubscribe link')
      })
  }, [token])

  const handleUnsubscribe = async () => {
    if (!token) return

    setIsSubmitting(true)
    try {
      await api.post('/compliance/unsubscribe/with-reason', {
        token,
        reason: reason || undefined,
      })
      setStatus('success')
    } catch (error: unknown) {
      setStatus('error')
      const apiError = error as { response?: { data?: { error?: string } } }
      setErrorMessage(apiError.response?.data?.error || 'Failed to process unsubscribe request')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Loading state
  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  // Error state
  if (status === 'error') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 p-4">
        <Card className="max-w-md w-full shadow-lg">
          <CardContent className="pt-8 pb-8 text-center">
            <div className="rounded-full bg-red-100 dark:bg-red-900/30 p-4 w-20 h-20 mx-auto mb-6 flex items-center justify-center">
              <XCircle className="h-10 w-10 text-red-500" />
            </div>
            <h1 className="text-2xl font-bold mb-3">Invalid Link</h1>
            <p className="text-muted-foreground mb-6">{errorMessage}</p>
            <p className="text-sm text-muted-foreground">If you need assistance, please contact support.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Already unsubscribed state
  if (status === 'already') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 p-4">
        <Card className="max-w-md w-full shadow-lg">
          <CardContent className="pt-8 pb-8 text-center">
            <div className="rounded-full bg-blue-100 dark:bg-blue-900/30 p-4 w-20 h-20 mx-auto mb-6 flex items-center justify-center">
              <Mail className="h-10 w-10 text-blue-500" />
            </div>
            <h1 className="text-2xl font-bold mb-3">Already Unsubscribed</h1>
            <p className="text-muted-foreground">
              <strong>{data.email}</strong> has already been removed from our mailing list.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Success state
  if (status === 'success') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 p-4">
        <Card className="max-w-md w-full shadow-lg">
          <CardContent className="pt-8 pb-8 text-center">
            <div className="rounded-full bg-green-100 dark:bg-green-900/30 p-4 w-20 h-20 mx-auto mb-6 flex items-center justify-center">
              <CheckCircle className="h-10 w-10 text-green-500" />
            </div>
            <h1 className="text-2xl font-bold mb-3">Unsubscribed Successfully</h1>
            <p className="text-muted-foreground mb-4">
              <strong>{data.email}</strong> has been removed from our mailing list. You will no longer receive marketing
              emails from us.
            </p>
            <p className="text-sm text-muted-foreground">If you unsubscribed by mistake, please contact support.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Ready state - show unsubscribe form
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 p-4">
      <Card className="max-w-md w-full shadow-lg">
        <CardContent className="pt-8 pb-8">
          <div className="text-center mb-6">
            <div className="rounded-full bg-orange-100 dark:bg-orange-900/30 p-4 w-20 h-20 mx-auto mb-6 flex items-center justify-center">
              <AlertCircle className="h-10 w-10 text-orange-500" />
            </div>
            <h1 className="text-2xl font-bold mb-3">Unsubscribe</h1>
            <p className="text-muted-foreground">
              {data.firstName ? `Hi ${data.firstName}, ` : ''}
              You are about to unsubscribe <strong>{data.email}</strong> from emails sent by {data.companyName || 'us'}.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Help us improve (optional)</label>
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Why are you unsubscribing? Your feedback helps us improve."
                rows={3}
                className="resize-none"
              />
            </div>

            <Button
              onClick={handleUnsubscribe}
              disabled={isSubmitting}
              variant="destructive"
              className="w-full"
              size="lg"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Unsubscribe
            </Button>
          </div>

          {data.privacyPolicyUrl && (
            <div className="mt-6 text-center">
              <a
                href={data.privacyPolicyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-muted-foreground hover:text-foreground underline"
              >
                Privacy Policy
              </a>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default UnsubscribePage
