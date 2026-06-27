import { useState } from 'react'
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Car, ExternalLink, Loader2, MoreHorizontal, Trash2, Image, XCircle } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { AnimatedTabs } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { PageLoader } from '@/components/ui/page-loader'
import {
  useTradeIn,
  useDeleteTradeIn,
  useConvertTradeIn,
  useApproveTradeIn,
  useRejectTradeIn,
  useUpdateTradeInStatus,
} from '@/hooks/api/useTradeIns'
import { useTradeInMedia } from '@/hooks/api/useTradeInMedia'
import { TradeInStatusBadge } from '@/components/trade-ins/TradeInStatusBadge'
import { TradeInProfilePanel, OverviewTab, GalleryTab, DocumentsTab, ActivityTab } from '@/components/trade-in-detail'
import { toast } from 'sonner'

// Tab configuration for trade-in detail
const tradeInTabs = [
  { value: 'overview', label: 'Overview' },
  { value: 'gallery', label: 'Gallery' },
  { value: 'documents', label: 'Documents' },
  { value: 'activity', label: 'Activity' },
]

export default function TradeInDetail(): React.ReactElement {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  // Get active tab from URL or default to overview
  const activeTab = searchParams.get('tab') || 'overview'

  // State
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)

  // API hooks
  const { data: tradeIn, isLoading, error } = useTradeIn(id!)
  const { data: mediaItems = [] } = useTradeInMedia(id!)
  const deleteMutation = useDeleteTradeIn()
  const convertMutation = useConvertTradeIn()
  const approveMutation = useApproveTradeIn()
  const rejectMutation = useRejectTradeIn()
  const updateStatusMutation = useUpdateTradeInStatus()

  // Find primary image from media items
  const primaryImage = mediaItems.find((m) => m.isPrimary && m.type === 'PHOTO')
  const heroImageUrl = primaryImage?.url || null

  // Tab change handler - syncs with URL
  const handleTabChange = (value: string) => {
    setSearchParams({ tab: value })
  }

  // Handle gallery view from profile panel
  const handleViewGallery = () => {
    setSearchParams({ tab: 'gallery' })
  }

  // Handle delete
  async function handleDelete(): Promise<void> {
    if (!tradeIn) return

    try {
      await deleteMutation.mutateAsync(tradeIn.id)
      toast.success('Trade-in deleted')
      navigate('/trade-ins')
    } catch {
      toast.error('Failed to delete trade-in')
    }
  }

  // Handle convert to inventory
  async function handleConvert(): Promise<void> {
    if (!tradeIn) return
    if (!confirm('Convert this trade-in to inventory vehicle?')) return

    try {
      const result = await convertMutation.mutateAsync(tradeIn.id)
      toast.success(`Trade-in converted to vehicle ${result.vehicle.stockNumber}`)
      navigate(`/vehicles/${result.vehicle.id}`)
    } catch {
      toast.error('Failed to convert trade-in')
    }
  }

  // Handle approve
  async function handleApprove(): Promise<void> {
    if (!tradeIn) return

    try {
      await approveMutation.mutateAsync({ id: tradeIn.id })
      toast.success('Trade-in approved')
    } catch {
      toast.error('Failed to approve trade-in')
    }
  }

  // Handle reject
  async function handleReject(): Promise<void> {
    if (!tradeIn) return
    const reason = prompt('Enter rejection reason:')
    if (!reason) return

    try {
      await rejectMutation.mutateAsync({ id: tradeIn.id, reason })
      toast.success('Trade-in rejected')
    } catch {
      toast.error('Failed to reject trade-in')
    }
  }

  // Handle cancel trade-in
  async function handleCancel(): Promise<void> {
    if (!tradeIn) return
    if (!confirm('Are you sure you want to cancel this trade-in?')) return

    try {
      await updateStatusMutation.mutateAsync({ id: tradeIn.id, status: 'CANCELLED' })
      toast.success('Trade-in cancelled')
    } catch {
      toast.error('Failed to cancel trade-in')
    }
  }

  // Loading state
  if (isLoading) return <PageLoader />

  // Error state
  if (error || !tradeIn) {
    return (
      <PageContainer>
        <div className="text-center py-12">
          <p className="text-sm text-muted-foreground">Trade-in not found</p>
          <Button variant="link" size="sm" asChild className="mt-2">
            <Link to="/trade-ins">Back to trade-ins</Link>
          </Button>
        </div>
      </PageContainer>
    )
  }

  // Permission flags
  // Note: canEdit is kept for potential future use (field-level locking)
  const _canEdit = ['PENDING', 'APPRAISED'].includes(tradeIn.status)
  const canConvert = tradeIn.status === 'APPROVED' && !tradeIn.convertedVehicleId
  const canApprove = tradeIn.status === 'PENDING_APPROVAL'
  // Note: "Request Approval" is no longer needed - auto-progression handles PENDING → PENDING_APPROVAL
  const canCancel = !['COMPLETED', 'CANCELLED'].includes(tradeIn.status)
  void _canEdit // Suppress unused variable warning

  return (
    <PageContainer variant="full" className="flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild className="h-8 w-8">
            <Link to="/trade-ins">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-sm font-semibold">
              {tradeIn.year} {tradeIn.make} {tradeIn.model}
              {tradeIn.variant && <span className="font-normal text-muted-foreground ml-1">{tradeIn.variant}</span>}
            </h1>
            <p className="text-xs text-muted-foreground">
              {tradeIn.registrationNo && (
                <>
                  <span className="font-mono">{tradeIn.registrationNo}</span>
                  <span className="mx-1">·</span>
                </>
              )}
              <span>{tradeIn.branch.name}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <TradeInStatusBadge status={tradeIn.status} />

          {/* Action Buttons based on status */}
          {canApprove && (
            <>
              <Button variant="outline" size="sm" onClick={handleReject} disabled={rejectMutation.isPending}>
                Reject
              </Button>
              <Button size="sm" onClick={handleApprove} disabled={approveMutation.isPending}>
                Approve
              </Button>
            </>
          )}

          {canConvert && (
            <Button size="sm" onClick={handleConvert} disabled={convertMutation.isPending}>
              <Car className="h-3.5 w-3.5 mr-1.5" />
              Convert to Inventory
            </Button>
          )}

          {tradeIn.convertedVehicleId && (
            <Button variant="outline" size="sm" asChild>
              <Link to={`/vehicles/${tradeIn.convertedVehicleId}`}>
                <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                View Vehicle
              </Link>
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="h-7 w-7">
                <MoreHorizontal className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setSearchParams({ tab: 'gallery' })}>
                <Image className="h-3.5 w-3.5 mr-2" />
                View Gallery
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {canCancel && (
                <DropdownMenuItem onClick={handleCancel} className="text-orange-600 focus:text-orange-600">
                  <XCircle className="h-3.5 w-3.5 mr-2" />
                  Cancel Trade-In
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onClick={() => setDeleteDialogOpen(true)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5 mr-2" />
                Delete Trade-In
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Two-Column Layout */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Profile Panel */}
        <aside className="w-80 border-r overflow-y-auto shrink-0 hidden lg:block">
          <div className="p-4">
            <TradeInProfilePanel
              tradeIn={tradeIn}
              heroImageUrl={heroImageUrl}
              onEdit={() => setSearchParams({ tab: 'overview' })}
              onViewGallery={handleViewGallery}
            />
          </div>
        </aside>

        {/* Right: Tabbed Content */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Tabs Header */}
          <div className="px-4 py-3 border-b shrink-0">
            <AnimatedTabs tabs={tradeInTabs} value={activeTab} onValueChange={handleTabChange} />
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-y-auto">
            {activeTab === 'overview' && <OverviewTab tradeIn={tradeIn} />}
            {activeTab === 'gallery' && <GalleryTab tradeInId={tradeIn.id} />}
            {activeTab === 'documents' && <DocumentsTab tradeInId={tradeIn.id} />}
            {activeTab === 'activity' && <ActivityTab tradeIn={tradeIn} />}
          </div>
        </main>
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Trade-In</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this trade-in? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="text-sm text-muted-foreground">
            <p className="font-medium text-foreground">
              {tradeIn.year} {tradeIn.make} {tradeIn.model}
            </p>
            {tradeIn.registrationNo && <p className="font-mono text-xs">{tradeIn.registrationNo}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleteMutation.isPending}>
              {deleteMutation.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  )
}
