import { useState } from 'react'
import {
  CreditCard,
  Receipt,
  Download,
  Plus,
  Info,
  Users,
  Database,
  ChevronDown,
  ChevronUp,
  ExternalLink,
} from 'lucide-react'
import { SettingsPageWrapper, SettingsTwoColumnLayout } from '@/components/settings'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/utils/cn'

// Hardcoded data - will be fetched from backend when billing is implemented

const currentPlan = {
  name: 'Free',
  displayName: 'Free Plan',
  price: 0,
  currency: 'ZAR',
  period: 'month',
  isTrial: true,
  trialEndsAt: null,
}

const usage = {
  contacts: { used: 142, limit: 250, label: 'Contacts' },
  teamMembers: { used: 1, limit: 1, label: 'Team Members' },
  storage: { used: 0.2, limit: 1, label: 'Storage (GB)' },
}

const upcomingInvoice = {
  periodStart: '2026-02-01',
  periodEnd: '2026-02-28',
  daysLeft: 19,
  lineItems: [{ description: 'Free Plan', amount: 0 }],
  subtotal: 0,
  total: 0,
}

const pastInvoices: Array<{
  id: string
  date: string
  amount: number
  invoiceNumber: string
  status: 'paid' | 'pending' | 'failed'
}> = []

const paymentMethod = null // No payment method on file

const billingDetails = {
  email: '',
  companyName: '',
  address: {
    line1: '',
    line2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'South Africa',
  },
  taxId: '',
}

/**
 * Billing & Plans settings page.
 *
 * Redesigned with Supabase-style two-column layout.
 * All data is hardcoded until billing backend is implemented.
 */
export default function BillingPage() {
  const [showAllLineItems, setShowAllLineItems] = useState(false)
  const [billingEmail, setBillingEmail] = useState(billingDetails.email)

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-ZA', {
      style: 'currency',
      currency: 'ZAR',
      minimumFractionDigits: 2,
    }).format(amount)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-ZA', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }

  return (
    <SettingsPageWrapper
      title="Billing"
      description="Manage your subscription, payment methods and billing information"
      breadcrumbs={[{ label: 'Billing' }]}
    >
      <div className="divide-y">
        {/* Subscription Plan */}
        <SettingsTwoColumnLayout
          title="Subscription Plan"
          description="Each organization has its own subscription plan, billing cycle, payment methods and usage quotas."
        >
          <div className="space-y-4">
            {/* Plan Name */}
            <div className="flex items-center justify-between">
              <span className="text-xl font-semibold text-primary">{currentPlan.displayName}</span>
              <Button variant="outline" size="sm" disabled>
                Change subscription plan
              </Button>
            </div>

            {/* Info Alert */}
            <div className="flex gap-3 rounded-lg border p-4">
              <Info className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium">You're on the free plan</p>
                <p className="text-muted-foreground mt-1">
                  Upgrade to a paid plan to unlock more contacts, team members, and premium features. Billing
                  integration coming soon.
                </p>
              </div>
            </div>
          </div>
        </SettingsTwoColumnLayout>

        <Separator />

        {/* Usage & Limits */}
        <SettingsTwoColumnLayout
          title="Usage & Limits"
          description="Monitor your current usage against your plan limits."
        >
          <div className="space-y-6">
            {Object.entries(usage).map(([key, { used, limit, label }]) => {
              const percentage = Math.min((used / limit) * 100, 100)
              const isNearLimit = percentage >= 80
              const IconComponent = key === 'contacts' ? Users : key === 'teamMembers' ? Users : Database

              return (
                <div key={key} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <IconComponent className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium">{label}</span>
                    </div>
                    <span className={cn('tabular-nums', isNearLimit && 'text-amber-600')}>
                      {used.toLocaleString()} / {limit.toLocaleString()}
                    </span>
                  </div>
                  <Progress value={percentage} className={cn('h-2', isNearLimit && '[&>div]:bg-amber-500')} />
                </div>
              )
            })}

            <p className="text-xs text-muted-foreground">Need more? Upgrade your plan to increase these limits.</p>
          </div>
        </SettingsTwoColumnLayout>

        <Separator />

        {/* Upcoming Invoice */}
        <SettingsTwoColumnLayout
          title="Upcoming Invoice"
          description="Your upcoming invoice will continue to update until the end of your billing cycle."
        >
          <div className="rounded-lg border">
            {/* Billing Period */}
            <div className="p-4 border-b">
              <div className="flex items-center justify-between text-sm">
                <span>
                  {formatDate(upcomingInvoice.periodStart)} - {formatDate(upcomingInvoice.periodEnd)}
                </span>
                <span className="text-muted-foreground">{upcomingInvoice.daysLeft} days left</span>
              </div>
              <Progress value={((28 - upcomingInvoice.daysLeft) / 28) * 100} className="mt-2 h-1.5" />
            </div>

            {/* Line Items */}
            <div className="p-4 space-y-3">
              {upcomingInvoice.lineItems.slice(0, showAllLineItems ? undefined : 3).map((item, index) => (
                <div key={index} className="flex items-center justify-between text-sm">
                  <span>{item.description}</span>
                  <span className="tabular-nums">{formatCurrency(item.amount)}</span>
                </div>
              ))}

              {upcomingInvoice.lineItems.length > 3 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full text-xs"
                  onClick={() => setShowAllLineItems(!showAllLineItems)}
                >
                  {showAllLineItems ? (
                    <>
                      <ChevronUp className="h-3 w-3 mr-1" />
                      Show less
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-3 w-3 mr-1" />
                      Show {upcomingInvoice.lineItems.length - 3} more items
                    </>
                  )}
                </Button>
              )}
            </div>

            {/* Total */}
            <div className="p-4 border-t bg-muted/30">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Total</span>
                <span className="text-lg font-semibold tabular-nums">{formatCurrency(upcomingInvoice.total)}</span>
              </div>
            </div>
          </div>
        </SettingsTwoColumnLayout>

        <Separator />

        {/* Past Invoices */}
        <SettingsTwoColumnLayout
          title="Past Invoices"
          description="You get an invoice every time you change your plan or when your monthly billing cycle resets."
        >
          {pastInvoices.length === 0 ? (
            <div className="rounded-lg border p-8 text-center">
              <Receipt className="h-8 w-8 mx-auto text-muted-foreground mb-3" />
              <p className="text-sm font-medium">No invoices yet</p>
              <p className="text-xs text-muted-foreground mt-1">
                Your billing history will appear here once you upgrade to a paid plan.
              </p>
            </div>
          ) : (
            <div className="rounded-lg border overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="text-left text-xs font-medium text-muted-foreground p-3">DATE</th>
                    <th className="text-left text-xs font-medium text-muted-foreground p-3">AMOUNT</th>
                    <th className="text-left text-xs font-medium text-muted-foreground p-3">INVOICE NUMBER</th>
                    <th className="text-left text-xs font-medium text-muted-foreground p-3">STATUS</th>
                    <th className="p-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {pastInvoices.map((invoice) => (
                    <tr key={invoice.id} className="border-b last:border-0">
                      <td className="p-3 text-sm">{formatDate(invoice.date)}</td>
                      <td className="p-3 text-sm tabular-nums">{formatCurrency(invoice.amount)}</td>
                      <td className="p-3 text-sm font-mono text-muted-foreground">{invoice.invoiceNumber}</td>
                      <td className="p-3">
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-xs',
                            invoice.status === 'paid' && 'bg-green-50 text-green-700 border-green-200',
                            invoice.status === 'pending' && 'bg-amber-50 text-amber-700 border-amber-200',
                            invoice.status === 'failed' && 'bg-red-50 text-red-700 border-red-200'
                          )}
                        >
                          {invoice.status.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="p-3">
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <Download className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SettingsTwoColumnLayout>

        <Separator />

        {/* Payment Method */}
        <SettingsTwoColumnLayout
          title="Payment Methods"
          description="Payments for your subscription are made using the default card."
        >
          {paymentMethod === null ? (
            <div className="rounded-lg border p-8 text-center">
              <CreditCard className="h-8 w-8 mx-auto text-muted-foreground mb-3" />
              <p className="text-sm font-medium">No payment method</p>
              <p className="text-xs text-muted-foreground mt-1 mb-4">
                Add a payment method to upgrade your plan. Payment integration coming soon.
              </p>
              <Button variant="outline" size="sm" disabled>
                <Plus className="h-4 w-4 mr-2" />
                Add new card
              </Button>
            </div>
          ) : (
            <div className="rounded-lg border p-4">{/* Card display would go here */}</div>
          )}
        </SettingsTwoColumnLayout>

        <Separator />

        {/* Billing Email */}
        <SettingsTwoColumnLayout
          title="Email Recipient"
          description="All billing correspondence will go to this email."
        >
          <div className="rounded-lg border p-4 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="billing-email" className="text-sm">
                Email address
              </Label>
              <Input
                id="billing-email"
                type="email"
                placeholder="billing@company.com"
                value={billingEmail}
                onChange={(e) => setBillingEmail(e.target.value)}
                disabled
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" disabled>
                Cancel
              </Button>
              <Button size="sm" disabled>
                Save
              </Button>
            </div>
          </div>
        </SettingsTwoColumnLayout>

        <Separator />

        {/* Billing Address */}
        <SettingsTwoColumnLayout
          title="Billing Address & Tax ID"
          description="Changes will be reflected in every upcoming invoice, past invoices are not affected."
        >
          <div className="rounded-lg border p-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="company-name" className="text-sm">
                  Company name
                </Label>
                <Input id="company-name" placeholder="Acme Inc." disabled />
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="address-1" className="text-sm">
                  Address line 1
                </Label>
                <Input id="address-1" placeholder="123 Main Street" disabled />
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="address-2" className="text-sm">
                  Address line 2 (optional)
                </Label>
                <Input id="address-2" placeholder="Suite 100" disabled />
              </div>

              <div className="space-y-2">
                <Label htmlFor="city" className="text-sm">
                  City
                </Label>
                <Input id="city" placeholder="Cape Town" disabled />
              </div>

              <div className="space-y-2">
                <Label htmlFor="postal-code" className="text-sm">
                  Postal code
                </Label>
                <Input id="postal-code" placeholder="8001" disabled />
              </div>

              <div className="space-y-2">
                <Label htmlFor="state" className="text-sm">
                  Province
                </Label>
                <Input id="state" placeholder="Western Cape" disabled />
              </div>

              <div className="space-y-2">
                <Label htmlFor="country" className="text-sm">
                  Country
                </Label>
                <Input id="country" value="South Africa" disabled />
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="tax-id" className="text-sm">
                  VAT Number (optional)
                </Label>
                <Input id="tax-id" placeholder="4123456789" disabled />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" disabled>
                Cancel
              </Button>
              <Button size="sm" disabled>
                Save
              </Button>
            </div>
          </div>
        </SettingsTwoColumnLayout>

        {/* Available Plans Link */}
        <div className="py-8">
          <div className="rounded-lg border p-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Looking to upgrade?</p>
              <p className="text-xs text-muted-foreground mt-0.5">View all available plans and their features.</p>
            </div>
            <Button variant="outline" size="sm" disabled>
              View plans
              <ExternalLink className="h-3 w-3 ml-2" />
            </Button>
          </div>
        </div>
      </div>
    </SettingsPageWrapper>
  )
}
