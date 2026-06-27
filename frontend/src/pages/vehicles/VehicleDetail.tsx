import { useState } from 'react'
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Edit,
  Loader2,
  MoreHorizontal,
  Trash2,
  Upload,
  MessageSquare,
  Calendar,
  ShoppingCart,
  RefreshCw,
  Image,
  Link2,
} from 'lucide-react'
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
import { FloatingActionButton, type FABAction } from '@/components/ui/floating-action-button'
import { useVehicle, useDeleteVehicle } from '@/hooks/api/useVehicles'
import { useVehicleMedia } from '@/hooks/api/useVehicleMedia'
import { VehicleStatusBadge } from '@/components/vehicles/VehicleStatusBadge'
import { EditVehicleDialog } from '@/components/vehicles/EditVehicleDialog'
import {
  VehicleProfilePanel,
  OverviewTab,
  GalleryTab,
  DealsTab,
  TestDrivesTab,
  ActivityTab,
  InsightsTab,
} from '@/components/vehicle-detail'
import { TestDriveBookingDialog } from '@/components/test-drive/TestDriveBookingDialog'
import { BookingLinkGenerator } from '@/components/test-drive/BookingLinkGenerator'
import { toast } from 'sonner'

// Tab configuration for vehicle detail
const vehicleTabs = [
  { value: 'overview', label: 'Overview' },
  { value: 'gallery', label: 'Gallery' },
  { value: 'deals', label: 'Deals' },
  { value: 'test-drives', label: 'Test Drives' },
  { value: 'activity', label: 'Activity' },
  { value: 'insights', label: 'Insights' },
]

export default function VehicleDetail(): React.ReactElement {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  // Get active tab from URL or default to overview
  const activeTab = searchParams.get('tab') || 'overview'

  // State
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [testDriveDialogOpen, setTestDriveDialogOpen] = useState(false)
  const [bookingLinkDialogOpen, setBookingLinkDialogOpen] = useState(false)

  // API hooks
  const { data: vehicle, isLoading, error } = useVehicle(id!)
  const { data: mediaItems = [] } = useVehicleMedia(id!)
  const deleteMutation = useDeleteVehicle()

  // Find primary image from media items
  const primaryImage = mediaItems.find((m) => m.isPrimary && m.type === 'PHOTO')
  const heroImageUrl = primaryImage?.url || vehicle?.primaryImage?.url || null

  // Tab change handler - syncs with URL
  const handleTabChange = (value: string) => {
    setSearchParams({ tab: value })
  }

  // Handle delete
  async function handleDelete(): Promise<void> {
    if (!vehicle) return

    try {
      await deleteMutation.mutateAsync(vehicle.id)
      toast.success('Vehicle deleted')
      navigate('/vehicles')
    } catch {
      toast.error('Failed to delete vehicle')
    }
  }

  // Handle gallery view from profile panel
  const handleViewGallery = () => {
    setSearchParams({ tab: 'gallery' })
  }

  // FAB actions for vehicles
  // @see TEST-DRIVE-SCHEDULER-INTEGRATION.md - Section 6.2 (Vehicle Detail Page Integration)
  const fabActions: FABAction[] = [
    {
      icon: Upload,
      label: 'Upload Photo',
      description: 'Add photos or documents',
      onClick: () => setSearchParams({ tab: 'gallery' }),
    },
    {
      icon: MessageSquare,
      label: 'Add Note',
      description: 'Record internal notes',
      onClick: () => toast.info('Notes feature coming soon'),
    },
    {
      icon: Calendar,
      label: 'Schedule Test Drive',
      description: 'Book a test drive',
      onClick: () => setTestDriveDialogOpen(true),
    },
    {
      icon: Link2,
      label: 'Generate Booking Link',
      description: 'Create shareable test drive link',
      onClick: () => setBookingLinkDialogOpen(true),
    },
    {
      icon: ShoppingCart,
      label: 'Create Deal',
      description: 'Start a new deal with this vehicle',
      onClick: () => navigate(`/deals/new?vehicleId=${id}`),
    },
    {
      icon: RefreshCw,
      label: 'Change Status',
      description: 'Update vehicle status',
      onClick: () => toast.info('Use the status badge in the header'),
    },
    {
      icon: Edit,
      label: 'Edit Vehicle',
      description: 'Edit vehicle details',
      onClick: () => setEditDialogOpen(true),
    },
  ]

  // Loading state
  if (isLoading) return <PageLoader />

  // Error state
  if (error || !vehicle) {
    return (
      <PageContainer>
        <div className="text-center py-12">
          <p className="text-sm text-muted-foreground">Vehicle not found</p>
          <Button variant="link" size="sm" asChild className="mt-2">
            <Link to="/vehicles">Back to vehicles</Link>
          </Button>
        </div>
      </PageContainer>
    )
  }

  return (
    <PageContainer variant="full" className="flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild className="h-8 w-8">
            <Link to="/vehicles">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-sm font-semibold">
              {vehicle.year} {vehicle.make} {vehicle.model}
              {vehicle.variant && <span className="font-normal text-muted-foreground ml-1">{vehicle.variant}</span>}
            </h1>
            <p className="text-xs text-muted-foreground">
              <span className="font-mono">{vehicle.stockNumber}</span>
              {vehicle.branch && (
                <>
                  <span className="mx-1">·</span>
                  <span>{vehicle.branch.name}</span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <VehicleStatusBadge vehicleId={vehicle.id} status={vehicle.status} editable />
          <Button variant="outline" size="sm" onClick={() => setEditDialogOpen(true)}>
            <Edit className="h-3.5 w-3.5 mr-1.5" />
            Edit
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="h-7 w-7">
                <MoreHorizontal className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setEditDialogOpen(true)}>
                <Edit className="h-3.5 w-3.5 mr-2" />
                Edit Vehicle
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTestDriveDialogOpen(true)}>
                <Calendar className="h-3.5 w-3.5 mr-2" />
                Schedule Test Drive
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setBookingLinkDialogOpen(true)}>
                <Link2 className="h-3.5 w-3.5 mr-2" />
                Generate Booking Link
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSearchParams({ tab: 'gallery' })}>
                <Image className="h-3.5 w-3.5 mr-2" />
                Manage Gallery
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setDeleteDialogOpen(true)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5 mr-2" />
                Delete Vehicle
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
            <VehicleProfilePanel
              vehicle={vehicle}
              heroImageUrl={heroImageUrl}
              onEdit={() => setEditDialogOpen(true)}
              onViewGallery={handleViewGallery}
            />
          </div>
        </aside>

        {/* Right: Tabbed Content */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Tabs Header */}
          <div className="px-4 py-3 border-b shrink-0">
            <AnimatedTabs tabs={vehicleTabs} value={activeTab} onValueChange={handleTabChange} />
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-y-auto">
            {activeTab === 'overview' && <OverviewTab vehicle={vehicle} />}
            {activeTab === 'gallery' && <GalleryTab vehicleId={vehicle.id} />}
            {activeTab === 'deals' && (
              <DealsTab vehicleId={vehicle.id} onCreateDeal={() => navigate(`/deals/new?vehicleId=${vehicle.id}`)} />
            )}
            {activeTab === 'test-drives' && <TestDrivesTab vehicle={vehicle} />}
            {activeTab === 'activity' && <ActivityTab vehicle={vehicle} />}
            {activeTab === 'insights' && <InsightsTab vehicleId={vehicle.id} />}
          </div>
        </main>
      </div>

      {/* Floating Action Button */}
      <FloatingActionButton actions={fabActions} />

      {/* Edit Dialog */}
      {editDialogOpen && <EditVehicleDialog vehicle={vehicle} open={editDialogOpen} onOpenChange={setEditDialogOpen} />}

      {/* Test Drive Booking Dialog */}
      <TestDriveBookingDialog
        vehicle={{
          id: vehicle.id,
          stockNumber: vehicle.stockNumber,
          make: vehicle.make,
          model: vehicle.model,
          year: vehicle.year,
          variant: vehicle.variant,
          branch: vehicle.branch,
        }}
        open={testDriveDialogOpen}
        onOpenChange={setTestDriveDialogOpen}
      />

      {/* Booking Link Generator Dialog (controlled - trigger hidden, invoked from FAB/dropdown) */}
      {/* @see TEST-DRIVE-SCHEDULER-INTEGRATION.md - Section 6.2 (Vehicle Detail Page Integration) */}
      {vehicle.branch && (
        <BookingLinkGenerator
          vehicleId={vehicle.id}
          branchId={vehicle.branch.id}
          vehicle={{
            stockNumber: vehicle.stockNumber,
            make: vehicle.make,
            model: vehicle.model,
            year: vehicle.year,
          }}
          open={bookingLinkDialogOpen}
          onOpenChange={setBookingLinkDialogOpen}
          hideTrigger
        />
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Vehicle</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this vehicle? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="text-sm text-muted-foreground">
            <p className="font-medium text-foreground">
              {vehicle.year} {vehicle.make} {vehicle.model}
            </p>
            <p className="font-mono text-xs">{vehicle.stockNumber}</p>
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
