/**
 * CustomerOverviewTab.tsx - Automotive Customer Profile Tab
 *
 * This component displays customer-specific information for automotive
 * dealerships. It's only shown when the contact is a customer (has
 * purchased a vehicle) and automotive features are enabled.
 *
 * Features:
 * - Current vehicle information card
 * - F&I (Finance & Insurance) product coverage
 * - Insurance claims history with status tracking
 * - Trade-in vehicle history
 *
 * This tab provides dealership staff with a complete view of the
 * customer's relationship with the dealership:
 * - What vehicle they currently own
 * - What warranty/protection products they have
 * - Any claims they've filed
 * - Previous trade-ins
 *
 * Uses the useCustomerContext hook to fetch all customer-related
 * data in a single optimized query.
 *
 * @module CustomerOverviewTab
 */

import { Link } from 'react-router-dom'
import { Car, AlertTriangle, CheckCircle2, XCircle, Clock, History, FileText, Loader2, Plus } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { cn } from '@/utils/cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { formatCurrency } from '@/lib/currency'
import { useCustomerContext } from '@/hooks/api'
import { CustomerVehicleCard, CustomerFICoverageCard } from '@/components/customer-context'
import type { Contact } from '@/types/api'

/**
 * Props for the CustomerOverviewTab component
 *
 * @property contact - The contact to display customer info for
 * @property onNewClaim - Optional callback to open new claim form
 */
interface CustomerOverviewTabProps {
  contact: Contact
  onNewClaim?: () => void
}

/**
 * Configuration for claim status display
 *
 * Maps claim status codes to visual styling:
 * - bg: Background color class
 * - text: Text color class
 * - icon: Status icon component
 *
 * Claim lifecycle: DRAFT -> SUBMITTED -> UNDER_REVIEW -> APPROVED/DENIED -> PAID -> CLOSED
 */
const CLAIM_STATUS_CONFIG: Record<string, { bg: string; text: string; icon: React.ElementType }> = {
  DRAFT: { bg: 'bg-gray-100', text: 'text-gray-600', icon: FileText },
  SUBMITTED: { bg: 'bg-yellow-100', text: 'text-yellow-700', icon: Clock },
  UNDER_REVIEW: { bg: 'bg-blue-100', text: 'text-blue-700', icon: Clock },
  APPROVED: { bg: 'bg-green-100', text: 'text-green-700', icon: CheckCircle2 },
  DENIED: { bg: 'bg-red-100', text: 'text-red-700', icon: XCircle },
  PAID: { bg: 'bg-emerald-100', text: 'text-emerald-700', icon: CheckCircle2 },
  CLOSED: { bg: 'bg-gray-100', text: 'text-gray-600', icon: CheckCircle2 },
}

/**
 * NotCustomerView - Empty state when contact hasn't purchased yet
 *
 * Shows a friendly message explaining the contact isn't a customer
 * and provides a CTA to create a deal (sales opportunity).
 */
function NotCustomerView({ contactId }: { contactId: string }): React.ReactNode {
  return (
    <div className="p-6">
      <div className="rounded-lg border border-dashed p-8 text-center">
        <Car className="mx-auto h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-medium">Not a customer yet</h3>
        <p className="mt-2 text-sm text-muted-foreground">This contact hasn't purchased a vehicle yet.</p>
        <Button variant="outline" className="mt-4" asChild>
          <Link to={`/deals/new?contactId=${contactId}`}>
            <Plus className="mr-2 h-4 w-4" />
            Create Deal
          </Link>
        </Button>
      </div>
    </div>
  )
}

/**
 * CustomerOverviewTab - Complete automotive customer profile
 *
 * Fetches and displays all customer-specific data:
 * 1. Current vehicle - The vehicle they currently own
 * 2. F&I products - Warranties, GAP insurance, etc.
 * 3. Insurance claims - History of warranty/insurance claims
 * 4. Trade-ins - Previous vehicles traded in at the dealership
 *
 * This tab is automotive-specific and only shown when:
 * - Automotive features are enabled for the tenant
 * - The contact has customer status (purchased a vehicle)
 */
export function CustomerOverviewTab({ contact, onNewClaim }: CustomerOverviewTabProps): React.ReactNode {
  // Fetch all customer context data in one query
  // This includes vehicle, F&I products, claims, and trade-ins
  const { data: context, isLoading, error } = useCustomerContext(contact.id)

  // =========================================================================
  // LOADING AND ERROR STATES
  // =========================================================================

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error || !context) {
    return (
      <div className="flex h-64 flex-col items-center justify-center text-muted-foreground">
        <AlertTriangle className="h-8 w-8 mb-2" />
        <p className="text-sm">Failed to load customer information</p>
      </div>
    )
  }

  // =========================================================================
  // NOT A CUSTOMER STATE
  // =========================================================================

  // Contact exists but hasn't purchased a vehicle yet
  if (!context.isCustomer) {
    return <NotCustomerView contactId={contact.id} />
  }

  // =========================================================================
  // MAIN CUSTOMER PROFILE RENDER
  // =========================================================================

  return (
    <div className="p-6 space-y-6">
      {/* =====================================================================
          CURRENT VEHICLE SECTION
          Shows the customer's currently owned vehicle with key details
          ===================================================================== */}
      <section>
        <CustomerVehicleCard vehicle={context.currentVehicle} />
      </section>

      {/* =====================================================================
          F&I COVERAGE SECTION
          Displays active Finance & Insurance products (warranties, etc.)
          ===================================================================== */}
      <section>
        <CustomerFICoverageCard fiProducts={context.fiProducts} />
      </section>

      {/* Two-column grid for claims and trade-in history */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* =================================================================
            INSURANCE CLAIMS SECTION
            Shows warranty/insurance claims with status and amounts
            ================================================================= */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Insurance Claims
            </h3>
            <Button variant="outline" size="sm" onClick={onNewClaim}>
              <Plus className="h-3.5 w-3.5 mr-1" />
              New Claim
            </Button>
          </div>

          {context.claims.length > 0 ? (
            <div className="space-y-2">
              {context.claims.slice(0, 3).map((claim) => {
                const statusConfig = CLAIM_STATUS_CONFIG[claim.status] || CLAIM_STATUS_CONFIG.DRAFT
                const StatusIcon = statusConfig.icon
                return (
                  <Link key={claim.id} to={`/fi/claims-v2/${claim.id}`} className="block">
                    <Card className="hover:bg-muted/30 transition-colors">
                      <CardContent className="p-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={cn('rounded-full p-1.5', statusConfig.bg)}>
                              <StatusIcon className={cn('h-4 w-4', statusConfig.text)} />
                            </div>
                            <div>
                              <p className="text-sm font-medium">{claim.claimNumber}</p>
                              <p className="text-xs text-muted-foreground">
                                {claim.claimType} • {format(parseISO(claim.claimDate), 'MMM d, yyyy')}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <Badge variant="secondary" className={cn('text-xs', statusConfig.bg, statusConfig.text)}>
                              {claim.status.replace('_', ' ')}
                            </Badge>
                            {claim.approvedAmount && (
                              <p className="text-xs text-green-600 mt-0.5">{formatCurrency(claim.approvedAmount)}</p>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                )
              })}
              {context.claims.length > 3 && (
                <Link
                  to={`/fi/claims-v2?contactId=${contact.id}`}
                  className="block text-center text-xs text-primary hover:underline py-2"
                >
                  View all {context.claims.length} claims
                </Link>
              )}
            </div>
          ) : (
            <Card>
              <CardContent className="p-6 text-center text-muted-foreground">
                <FileText className="mx-auto h-8 w-8 opacity-50 mb-2" />
                <p className="text-sm">No claims filed</p>
              </CardContent>
            </Card>
          )}
        </section>

        {/* =================================================================
            TRADE-IN HISTORY SECTION
            Shows vehicles previously traded in at this dealership
            Useful for understanding customer buying patterns
            ================================================================= */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              Trade-in History
            </h3>
          </div>

          {context.tradeIns.length > 0 ? (
            <div className="space-y-2">
              {context.tradeIns.map((tradeIn) => (
                <Card key={tradeIn.id} className="hover:bg-muted/30 transition-colors">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">
                          {tradeIn.year} {tradeIn.make} {tradeIn.model}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {tradeIn.registrationNo && `${tradeIn.registrationNo} • `}
                          Traded {format(parseISO(tradeIn.tradedDate), 'MMM yyyy')}
                        </p>
                      </div>
                      {tradeIn.acceptedValue && (
                        <span className="text-sm font-medium text-green-600">
                          {formatCurrency(tradeIn.acceptedValue)}
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="p-6 text-center text-muted-foreground">
                <History className="mx-auto h-8 w-8 opacity-50 mb-2" />
                <p className="text-sm">No trade-in history</p>
              </CardContent>
            </Card>
          )}
        </section>
      </div>
    </div>
  )
}
