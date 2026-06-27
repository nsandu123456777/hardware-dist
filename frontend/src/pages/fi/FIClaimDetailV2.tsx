/**
 * F&I Claim Detail V2 Page
 *
 * View claim details, manage documents, resolve claims, and track payments.
 */

import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  FileWarning,
  Loader2,
  CheckCircle2,
  XCircle,
  DollarSign,
  User,
  FileText,
  Building2,
  Phone,
  Mail,
  Link2,
} from 'lucide-react'
import { cn } from '@/utils/cn'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  useFIClaimV2,
  useSubmitFIClaimV2,
  useMarkFIClaimV2UnderReview,
  useResolveFIClaimV2,
  useMarkFIClaimV2Paid,
  useCloseFIClaimV2,
  useGenerateFIClaimV2Link,
  useCustomerContext,
} from '@/hooks/api'
import { formatCurrency, formatDate, formatDateTime } from '@/utils/format'
import type { ResolveFIClaimV2Data, MarkFIClaimV2PaidData } from '@/types/fi'
import { FI_CLAIM_V2_STATUS_CONFIG, FI_CLAIM_TYPE_CONFIG } from '@/types/fi'
import { toast } from 'sonner'
import { FIClaimDocuments, SendClaimFormDialog, getClaimTypeIcon, getClaimStatusIcon } from '@/components/fi'
import { CustomerVehicleCard, CustomerFICoverageCard } from '@/components/customer-context'

export default function FIClaimDetailV2() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [resolveDialogOpen, setResolveDialogOpen] = useState(false)
  const [resolveAction, setResolveAction] = useState<'APPROVED' | 'DENIED'>('APPROVED')
  const [resolutionNotes, setResolutionNotes] = useState('')
  const [approvedAmount, setApprovedAmount] = useState('')

  const [payDialogOpen, setPayDialogOpen] = useState(false)
  const [paymentAmount, setPaymentAmount] = useState('')

  const [sendFormDialogOpen, setSendFormDialogOpen] = useState(false)

  const { data: claim, isLoading, error } = useFIClaimV2(id)

  // Fetch customer context when claim has a contactId
  const { data: customerContext, isLoading: customerContextLoading } = useCustomerContext(claim?.contactId || '', {
    enabled: !!claim?.contactId,
  })

  const submitClaim = useSubmitFIClaimV2()
  const markUnderReview = useMarkFIClaimV2UnderReview()
  const resolveClaim = useResolveFIClaimV2()
  const markPaid = useMarkFIClaimV2Paid()
  const closeClaim = useCloseFIClaimV2()
  const generateLink = useGenerateFIClaimV2Link()

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error || !claim) {
    return (
      <div className="flex h-96 flex-col items-center justify-center">
        <FileWarning className="h-12 w-12 text-muted-foreground/50" />
        <p className="mt-4 text-sm font-medium">Claim not found</p>
        <p className="text-xs text-muted-foreground">
          {error instanceof Error ? error.message : 'The claim could not be loaded'}
        </p>
        <Button variant="outline" size="sm" onClick={() => navigate('/fi/claims-v2')} className="mt-4">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Claims
        </Button>
      </div>
    )
  }

  const TypeIcon = getClaimTypeIcon(claim.claimType)
  const StatusIcon = getClaimStatusIcon(claim.status)
  const typeConfig = FI_CLAIM_TYPE_CONFIG[claim.claimType]
  const statusConfig = FI_CLAIM_V2_STATUS_CONFIG[claim.status]

  const handleSubmit = async () => {
    try {
      await submitClaim.mutateAsync(claim.id)
      toast.success('Claim submitted successfully')
    } catch {
      toast.error('Failed to submit claim')
    }
  }

  const handleMarkUnderReview = async () => {
    try {
      await markUnderReview.mutateAsync(claim.id)
      toast.success('Claim marked as under review')
    } catch {
      toast.error('Failed to update claim status')
    }
  }

  const handleResolve = async () => {
    try {
      const data: ResolveFIClaimV2Data = {
        status: resolveAction,
        resolutionNotes: resolutionNotes || null,
        approvedAmount: approvedAmount ? parseFloat(approvedAmount) : null,
      }
      await resolveClaim.mutateAsync({ id: claim.id, data })
      toast.success(`Claim ${resolveAction.toLowerCase()}`)
      setResolveDialogOpen(false)
      setResolutionNotes('')
      setApprovedAmount('')
    } catch {
      toast.error('Failed to resolve claim')
    }
  }

  const handleMarkPaid = async () => {
    try {
      const data: MarkFIClaimV2PaidData = {
        paidAmount: parseFloat(paymentAmount),
      }
      await markPaid.mutateAsync({ id: claim.id, data })
      toast.success('Claim marked as paid')
      setPayDialogOpen(false)
      setPaymentAmount('')
    } catch {
      toast.error('Failed to mark claim as paid')
    }
  }

  const handleClose = async () => {
    try {
      await closeClaim.mutateAsync(claim.id)
      toast.success('Claim closed')
    } catch {
      toast.error('Failed to close claim')
    }
  }

  const handleCopyLink = async () => {
    try {
      const result = await generateLink.mutateAsync(claim.id)
      await navigator.clipboard.writeText(result.publicUrl)
      toast.success('Public link copied to clipboard')
    } catch {
      toast.error('Failed to generate link')
    }
  }

  const canSubmit = claim.status === 'DRAFT'
  const canReview = claim.status === 'SUBMITTED'
  const canResolve = claim.status === 'UNDER_REVIEW'
  const canPay = claim.status === 'APPROVED'
  const canClose = claim.status === 'PAID' || claim.status === 'DENIED'

  return (
    <PageContainer className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/fi/claims-v2')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <PageTitle
          title={claim.claimNumber || `CLM-${claim.id.slice(0, 8).toUpperCase()}`}
          description={`${typeConfig.label} claim - ${formatDate(claim.claimDate)}`}
        />
        <div className="ml-auto flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setSendFormDialogOpen(true)}>
            <Mail className="mr-2 h-4 w-4" />
            Send Form
          </Button>
          <Button variant="outline" size="sm" onClick={handleCopyLink}>
            <Link2 className="mr-2 h-4 w-4" />
            Copy Public Link
          </Button>
          {canSubmit && (
            <Button onClick={handleSubmit} disabled={submitClaim.isPending}>
              {submitClaim.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Submit Claim
            </Button>
          )}
          {canReview && (
            <Button onClick={handleMarkUnderReview} disabled={markUnderReview.isPending}>
              {markUnderReview.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Start Review
            </Button>
          )}
          {canResolve && (
            <>
              <Button
                variant="outline"
                onClick={() => {
                  setResolveAction('DENIED')
                  setResolveDialogOpen(true)
                }}
              >
                <XCircle className="mr-2 h-4 w-4" />
                Deny
              </Button>
              <Button
                onClick={() => {
                  setResolveAction('APPROVED')
                  setApprovedAmount(claim.estimatedAmount?.toString() || '')
                  setResolveDialogOpen(true)
                }}
              >
                <CheckCircle2 className="mr-2 h-4 w-4" />
                Approve
              </Button>
            </>
          )}
          {canPay && (
            <Button
              onClick={() => {
                setPaymentAmount(claim.approvedAmount?.toString() || '')
                setPayDialogOpen(true)
              }}
            >
              <DollarSign className="mr-2 h-4 w-4" />
              Mark Paid
            </Button>
          )}
          {canClose && (
            <Button variant="outline" onClick={handleClose} disabled={closeClaim.isPending}>
              Close Claim
            </Button>
          )}
        </div>
      </div>

      {/* Status Banner */}
      <Card className={cn('border-l-4', statusConfig.bgColor)}>
        <CardContent className="flex items-center gap-4 py-4">
          <div className={cn('rounded-full p-2', statusConfig.bgColor)}>
            <StatusIcon className={cn('h-6 w-6', statusConfig.color)} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className={cn(statusConfig.bgColor, statusConfig.color)}>
                {statusConfig.label}
              </Badge>
              {claim.submittedViaPublic && <Badge variant="secondary">Submitted via public link</Badge>}
            </div>
            {claim.resolvedAt && (
              <p className="mt-1 text-sm text-muted-foreground">
                {claim.status === 'APPROVED' ? 'Approved' : claim.status === 'DENIED' ? 'Denied' : 'Resolved'} on{' '}
                {formatDateTime(claim.resolvedAt)}
                {claim.resolvedByUser && ` by ${claim.resolvedByUser.name}`}
              </p>
            )}
            {claim.paidAt && (
              <p className="text-sm text-muted-foreground">
                Paid on {formatDateTime(claim.paidAt)}
                {claim.paidByUser && ` by ${claim.paidByUser.name}`}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="documents">
            Documents
            {claim.documentCount > 0 && (
              <Badge variant="secondary" className="ml-2">
                {claim.documentCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="details" className="space-y-6 mt-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Claim Info */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <div className={cn('rounded-full p-1', typeConfig.bgColor)}>
                    <TypeIcon className={cn('h-3 w-3', typeConfig.color)} />
                  </div>
                  Claim Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs text-muted-foreground">Type</Label>
                    <p className="text-sm font-medium">{typeConfig.label}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Date of Incident</Label>
                    <p className="text-sm font-medium">{formatDate(claim.claimDate)}</p>
                  </div>
                </div>
                {claim.description && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Description</Label>
                    <p className="mt-1 text-sm">{claim.description}</p>
                  </div>
                )}
                <Separator />
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs text-muted-foreground">Estimated Amount</Label>
                    <p className="text-sm font-medium">
                      {claim.estimatedAmount ? formatCurrency(claim.estimatedAmount, claim.currency) : '-'}
                    </p>
                  </div>
                  {claim.approvedAmount && (
                    <div>
                      <Label className="text-xs text-muted-foreground">Approved Amount</Label>
                      <p className="text-sm font-medium text-green-600">
                        {formatCurrency(claim.approvedAmount, claim.currency)}
                      </p>
                    </div>
                  )}
                </div>
                {claim.paidAmount && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Paid Amount</Label>
                    <p className="text-sm font-medium text-emerald-600">
                      {formatCurrency(claim.paidAmount, claim.currency)}
                    </p>
                  </div>
                )}
                {claim.resolutionNotes && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Resolution Notes</Label>
                    <p className="mt-1 text-sm">{claim.resolutionNotes}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Customer Info */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <User className="h-3 w-3" />
                  Customer Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label className="text-xs text-muted-foreground">Name</Label>
                  <p className="text-sm font-medium">{claim.customerName || 'Unknown'}</p>
                </div>
                {claim.customerEmail && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                    <a href={`mailto:${claim.customerEmail}`} className="text-sm text-primary hover:underline">
                      {claim.customerEmail}
                    </a>
                  </div>
                )}
                {claim.customerPhone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                    <a href={`tel:${claim.customerPhone}`} className="text-sm text-primary hover:underline">
                      {claim.customerPhone}
                    </a>
                  </div>
                )}
                {claim.contact && (
                  <div className="pt-2">
                    <Button variant="outline" size="sm" onClick={() => navigate(`/contacts/${claim.contact!.id}`)}>
                      <User className="mr-2 h-4 w-4" />
                      View Contact
                    </Button>
                  </div>
                )}

                <Separator />

                <div className="flex items-center gap-2">
                  <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                  <div>
                    <Label className="text-xs text-muted-foreground">Branch</Label>
                    <p className="text-sm font-medium">{claim.branch?.name || '-'}</p>
                  </div>
                </div>

                {/* Customer Vehicle & F&I Coverage - shown when contact is linked */}
                {claim.contactId && customerContext && !customerContextLoading && (
                  <>
                    <Separator />
                    <div className="space-y-4">
                      <CustomerVehicleCard
                        vehicle={customerContext.currentVehicle}
                        showHeader={true}
                        showLink={true}
                        compact={true}
                      />
                      <CustomerFICoverageCard
                        fiProducts={customerContext.fiProducts}
                        showHeader={true}
                        compact={true}
                        maxExpiredToShow={1}
                      />
                    </div>
                  </>
                )}
                {claim.contactId && customerContextLoading && (
                  <>
                    <Separator />
                    <div className="flex items-center justify-center py-4">
                      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Linked Product */}
          {claim.dealFIProduct && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <FileText className="h-3 w-3" />
                  Linked F&I Product
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{claim.dealFIProduct.productName}</p>
                    <p className="text-xs text-muted-foreground">
                      {claim.dealFIProduct.productType} - Deal #{claim.dealFIProduct.deal?.dealNumber}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => navigate(`/deals/${claim.dealFIProduct!.dealId}`)}>
                    View Deal
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Audit Info */}
          <Card>
            <CardContent className="py-4">
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <div>
                  Created {formatDateTime(claim.createdAt)}
                  {claim.createdByUser && ` by ${claim.createdByUser.name}`}
                </div>
                <div>Last updated {formatDateTime(claim.updatedAt)}</div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents" className="mt-6">
          <FIClaimDocuments claimId={claim.id} />
        </TabsContent>

        <TabsContent value="activity" className="mt-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Activity Log
              </CardTitle>
              <CardDescription className="text-xs">Timeline of claim status changes and actions</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {claim.paidAt && (
                  <div className="flex gap-3">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                      <DollarSign className="h-3.5 w-3.5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Payment Processed</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(claim.paidAt)} - {formatCurrency(claim.paidAmount || 0, claim.currency)}
                        {claim.paidByUser && ` by ${claim.paidByUser.name}`}
                      </p>
                    </div>
                  </div>
                )}
                {claim.resolvedAt && (
                  <div className="flex gap-3">
                    <div
                      className={cn(
                        'flex h-7 w-7 items-center justify-center rounded-full',
                        claim.status === 'APPROVED' || claim.status === 'PAID'
                          ? 'bg-green-100 text-green-600'
                          : 'bg-red-100 text-red-600'
                      )}
                    >
                      {claim.status === 'APPROVED' || claim.status === 'PAID' ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium">Claim {claim.status === 'DENIED' ? 'Denied' : 'Approved'}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(claim.resolvedAt)}
                        {claim.resolvedByUser && ` by ${claim.resolvedByUser.name}`}
                      </p>
                      {claim.resolutionNotes && <p className="mt-1 text-xs">{claim.resolutionNotes}</p>}
                    </div>
                  </div>
                )}
                <div className="flex gap-3">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                    <FileText className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Claim Created</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(claim.createdAt)}
                      {claim.createdByUser && ` by ${claim.createdByUser.name}`}
                      {claim.submittedViaPublic && ' (via public link)'}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Resolve Dialog */}
      <Dialog open={resolveDialogOpen} onOpenChange={setResolveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{resolveAction === 'APPROVED' ? 'Approve Claim' : 'Deny Claim'}</DialogTitle>
            <DialogDescription>
              {resolveAction === 'APPROVED'
                ? 'Approve this claim and optionally specify the approved amount.'
                : 'Deny this claim and provide a reason.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {resolveAction === 'APPROVED' && (
              <div className="space-y-2">
                <Label htmlFor="approvedAmount">Approved Amount</Label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="approvedAmount"
                    type="number"
                    step="0.01"
                    value={approvedAmount}
                    onChange={(e) => setApprovedAmount(e.target.value)}
                    className="pl-9"
                    placeholder="0.00"
                  />
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="resolutionNotes">Notes</Label>
              <Textarea
                id="resolutionNotes"
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                placeholder={resolveAction === 'APPROVED' ? 'Optional notes about approval...' : 'Reason for denial...'}
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setResolveDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleResolve}
              disabled={resolveClaim.isPending}
              variant={resolveAction === 'DENIED' ? 'destructive' : 'default'}
            >
              {resolveClaim.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {resolveAction === 'APPROVED' ? 'Approve' : 'Deny'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pay Dialog */}
      <Dialog open={payDialogOpen} onOpenChange={setPayDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark as Paid</DialogTitle>
            <DialogDescription>Record the payment for this claim.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="paymentAmount">Payment Amount</Label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="paymentAmount"
                  type="number"
                  step="0.01"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="pl-9"
                  placeholder="0.00"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setPayDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleMarkPaid} disabled={markPaid.isPending || !paymentAmount}>
              {markPaid.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Mark as Paid
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Send Form Dialog */}
      <SendClaimFormDialog open={sendFormDialogOpen} onOpenChange={setSendFormDialogOpen} claim={claim} />
    </PageContainer>
  )
}
