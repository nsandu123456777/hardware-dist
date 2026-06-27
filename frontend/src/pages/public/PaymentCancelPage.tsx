/**
 * Payment Cancel Page
 *
 * Shown when user cancels payment or payment fails.
 * Provides option to try again or return to invoice.
 *
 * Route: /payment/cancel?token=xxx
 */

import { useEffect } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { XCircle, FileText, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export default function PaymentCancelPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const invoiceNumber = searchParams.get('invoice')

  useEffect(() => {
    document.title = 'Payment Cancelled - Zorah CRM'
  }, [])

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 to-white flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full">
        {/* Cancel Icon */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-amber-100 mb-4">
            <XCircle className="w-12 h-12 text-amber-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Payment Cancelled</h1>
          <p className="text-gray-600">Your payment was not completed. No charges were made.</p>
        </div>

        {/* Info Card */}
        <Card className="mb-6">
          <CardContent className="p-6">
            <div className="space-y-4">
              {invoiceNumber && (
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-500">Invoice</span>
                  <span className="text-sm font-medium text-gray-900">{invoiceNumber}</span>
                </div>
              )}

              <div className="pt-4 border-t space-y-2">
                <p className="text-sm text-gray-600">
                  <strong>Common reasons for cancellation:</strong>
                </p>
                <ul className="text-sm text-gray-600 space-y-1 list-disc list-inside">
                  <li>You clicked the back or cancel button</li>
                  <li>Payment took too long to complete</li>
                  <li>Payment details were incorrect</li>
                  <li>Your bank declined the transaction</li>
                </ul>
              </div>

              <div className="pt-4 border-t">
                <p className="text-sm text-gray-700">
                  You can try again or use the manual payment options on the invoice.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="flex flex-col gap-3">
          {token && (
            <>
              <Button asChild className="w-full">
                <Link to={`/i/${token}`}>
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Return to Invoice & Try Again
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full">
                <Link to={`/i/${token}`}>
                  <FileText className="mr-2 h-4 w-4" />
                  View Manual Payment Options
                </Link>
              </Button>
            </>
          )}
        </div>

        {/* Support Note */}
        <p className="text-center text-sm text-gray-500 mt-8">
          Need help?{' '}
          <a href="mailto:support@zorah.io" className="text-blue-600 hover:underline">
            Contact Support
          </a>
        </p>
      </div>
    </div>
  )
}
