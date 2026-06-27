/**
 * Payment Success Page
 *
 * Shown after successful payment via payment gateway.
 * Displays success message and link to view invoice.
 *
 * Route: /payment/success?token=xxx
 */

import { useEffect } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { CheckCircle, FileText, Home } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export default function PaymentSuccessPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const invoiceNumber = searchParams.get('invoice')

  useEffect(() => {
    // Confetti or celebration animation could be added here
    document.title = 'Payment Successful - Zorah CRM'
  }, [])

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-white flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full">
        {/* Success Icon */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-green-100 mb-4">
            <CheckCircle className="w-12 h-12 text-green-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Payment Successful!</h1>
          <p className="text-gray-600">Your payment has been received and is being processed.</p>
        </div>

        {/* Invoice Info Card */}
        <Card className="mb-6">
          <CardContent className="p-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-500">Status</span>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                  <span className="text-sm font-medium text-green-600">Processing</span>
                </div>
              </div>

              {invoiceNumber && (
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-500">Invoice</span>
                  <span className="text-sm font-medium text-gray-900">{invoiceNumber}</span>
                </div>
              )}

              <div className="pt-4 border-t space-y-2">
                <p className="text-sm text-gray-600">
                  <strong>What happens next?</strong>
                </p>
                <ul className="text-sm text-gray-600 space-y-1 list-disc list-inside">
                  <li>You'll receive a confirmation email shortly</li>
                  <li>The invoice will be updated as paid</li>
                  <li>Receipt will be available on the invoice page</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3">
          {token && (
            <Button asChild className="flex-1">
              <Link to={`/i/${token}`}>
                <FileText className="mr-2 h-4 w-4" />
                View Invoice
              </Link>
            </Button>
          )}
          <Button asChild variant="outline" className="flex-1">
            <a href="https://zorah.io">
              <Home className="mr-2 h-4 w-4" />
              Return Home
            </a>
          </Button>
        </div>

        {/* Support Note */}
        <p className="text-center text-sm text-gray-500 mt-8">
          Questions about your payment?{' '}
          <a href="mailto:support@zorah.io" className="text-blue-600 hover:underline">
            Contact Support
          </a>
        </p>
      </div>
    </div>
  )
}
