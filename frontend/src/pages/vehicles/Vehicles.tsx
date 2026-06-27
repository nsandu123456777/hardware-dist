import { useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { Plus, Car, MoreHorizontal, Edit, Trash2, Eye } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { SearchInput } from '@/components/ui/search-input'
import { ViewToggle, type ViewMode } from '@/components/ui/view-toggle'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Pagination } from '@/components/ui/pagination'
import { TableSkeleton } from '@/components/ui/table-skeleton'
import { Skeleton } from '@/components/ui/skeleton'
import { useVehicles, useDeleteVehicle, prefetchVehicles } from '@/hooks/api/useVehicles'
import { useQueryClient } from '@tanstack/react-query'
import { VehicleFilters } from '@/components/vehicles/VehicleFilters'
import { VehicleCard } from '@/components/vehicles/VehicleCard'
import { VehicleStatusBadge } from '@/components/vehicles/VehicleStatusBadge'
import { CreateVehicleDialog } from '@/components/vehicles/CreateVehicleDialog'
import { formatCurrency } from '@/lib/currency'
import { toast } from 'sonner'
import { useSearch } from '@/hooks/useSearch'
import { useBranchFilter } from '@/hooks/useBranchFilter'
import type { Vehicle, VehicleStatus } from '@/types/vehicle'

export default function Vehicles() {
  const [searchParams, setSearchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const {
    query: searchQuery,
    debouncedQuery: debouncedSearch,
    setQuery: setSearchQuery,
  } = useSearch({ syncToUrl: true })
  // ViewToggle uses 'grid' | 'list', map 'list' to table view
  const urlView = searchParams.get('view')
  const [viewMode, setViewMode] = useState<ViewMode>(urlView === 'list' ? 'list' : 'grid')
  const [createDialogOpen, setCreateDialogOpen] = useState(false)

  // Branch filter with smart defaults (synced to URL):
  // - Corporate users default to "all branches"
  // - Branch users default to their primary branch
  const { branchId: branchFilterId } = useBranchFilter({ syncToUrl: true })

  const page = parseInt(searchParams.get('page') || '1')
  const limit = parseInt(searchParams.get('limit') || '20')

  // Parse filters from URL (branchId is managed separately by useBranchFilter)
  const filters = {
    status: (searchParams.getAll('status') as VehicleStatus[]) || undefined,
    make: searchParams.get('make') || undefined,
    model: searchParams.get('model') || undefined,
    condition: searchParams.get('condition') || undefined,
  }

  const { data, isLoading } = useVehicles({
    page,
    limit,
    search: debouncedSearch || undefined,
    branchId: branchFilterId,
    ...filters,
  })
  const deleteMutation = useDeleteVehicle()

  const vehicles = data?.data || []
  const pagination = data?.pagination

  const handlePageChange = (newPage: number) => {
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      newParams.set('page', newPage.toString())
      return newParams
    })
  }

  const handleFilterChange = (newFilters: Partial<typeof filters>) => {
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      // Clear existing filter params (branchId is managed by useBranchFilter)
      newParams.delete('status')
      newParams.delete('make')
      newParams.delete('model')
      newParams.delete('condition')
      newParams.set('page', '1')

      // Set new filters
      if (newFilters.status?.length) {
        newFilters.status.forEach((s) => newParams.append('status', s))
      }
      if (newFilters.make) newParams.set('make', newFilters.make)
      if (newFilters.model) newParams.set('model', newFilters.model)
      if (newFilters.condition) newParams.set('condition', newFilters.condition)

      return newParams
    })
  }

  const handleViewChange = (newView: ViewMode) => {
    setViewMode(newView)
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      newParams.set('view', newView)
      return newParams
    })
  }

  const handleDelete = async (vehicle: Vehicle) => {
    if (!confirm(`Are you sure you want to delete "${vehicle.stockNumber}"?`)) return

    try {
      await deleteMutation.mutateAsync(vehicle.id)
      toast.success('Vehicle deleted')
    } catch {
      toast.error('Failed to delete vehicle')
    }
  }

  // Prefetch adjacent pages for smoother pagination
  const handlePrefetchPage = (targetPage: number) => {
    if (targetPage < 1 || (pagination && targetPage > pagination.totalPages)) return
    prefetchVehicles(queryClient, {
      page: targetPage,
      limit,
      search: debouncedSearch || undefined,
      branchId: branchFilterId,
      ...filters,
    })
  }

  return (
    <PageContainer>
      <PageTitle
        title="Vehicles"
        description="Manage vehicle inventory"
        actions={
          <Button onClick={() => setCreateDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Vehicle
          </Button>
        }
      />

      {/* Search and View Toggle */}
      <div className="flex gap-2 mb-4">
        <SearchInput
          placeholder="Search stock#, VIN, make, model..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          containerClassName="flex-1 max-w-sm"
        />
        <ViewToggle value={viewMode} onChange={handleViewChange} />
      </div>

      {/* Filters */}
      <div className="mb-6">
        <VehicleFilters filters={filters} onChange={handleFilterChange} />
      </div>

      {/* Content */}
      {viewMode === 'grid' ? (
        /* Grid View */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {isLoading ? (
            // Grid skeleton loading
            Array.from({ length: limit }).map((_, i) => (
              <div key={i} className="rounded-lg border bg-card overflow-hidden">
                <Skeleton className="h-48 w-full" />
                <div className="p-4 space-y-3">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                  <div className="flex justify-between pt-2">
                    <Skeleton className="h-6 w-24" />
                    <Skeleton className="h-6 w-16" />
                  </div>
                </div>
              </div>
            ))
          ) : vehicles.length === 0 ? (
            <div className="col-span-full text-center py-12 text-muted-foreground">
              No vehicles found. Add your first vehicle to get started.
            </div>
          ) : (
            vehicles.map((vehicle) => <VehicleCard key={vehicle.id} vehicle={vehicle} />)
          )}
        </div>
      ) : isLoading ? (
        /* Table Loading State */
        <TableSkeleton rows={limit} columns={6} showHeader={true} showActions={true} />
      ) : (
        /* Table View */
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Vehicle</TableHead>
                <TableHead>Stock #</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead>Mileage</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vehicles.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    No vehicles found. Add your first vehicle to get started.
                  </TableCell>
                </TableRow>
              ) : (
                vehicles.map((vehicle) => (
                  <TableRow key={vehicle.id}>
                    <TableCell>
                      <Link to={`/vehicles/${vehicle.id}`} className="flex items-center gap-3 hover:underline">
                        {vehicle.primaryImage?.thumbnailUrl ? (
                          <img
                            src={vehicle.primaryImage.thumbnailUrl}
                            alt=""
                            className="h-10 w-14 object-cover rounded"
                          />
                        ) : (
                          <div className="h-10 w-14 bg-muted rounded flex items-center justify-center">
                            <Car className="h-5 w-5 text-muted-foreground" />
                          </div>
                        )}
                        <div>
                          <div className="font-medium">
                            {vehicle.year} {vehicle.make} {vehicle.model}
                          </div>
                          {vehicle.variant && <div className="text-sm text-muted-foreground">{vehicle.variant}</div>}
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono text-sm">{vehicle.stockNumber}</TableCell>
                    <TableCell>{vehicle.branch?.code || '—'}</TableCell>
                    <TableCell>
                      {vehicle.mileage > 0 ? `${vehicle.mileage.toLocaleString()} ${vehicle.mileageUnit}` : '—'}
                    </TableCell>
                    <TableCell>
                      {vehicle.listPrice ? formatCurrency(vehicle.listPrice, vehicle.currency) : '—'}
                    </TableCell>
                    <TableCell>
                      <VehicleStatusBadge vehicleId={vehicle.id} status={vehicle.status} editable />
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link to={`/vehicles/${vehicle.id}`}>
                              <Eye className="h-4 w-4 mr-2" />
                              View
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <Link to={`/vehicles/${vehicle.id}/edit`}>
                              <Edit className="h-4 w-4 mr-2" />
                              Edit
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDelete(vehicle)} className="text-destructive">
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {pagination && pagination.totalPages > 1 && (
            <div className="border-t px-4 py-3">
              <Pagination
                currentPage={pagination.page}
                totalPages={pagination.totalPages}
                onPageChange={handlePageChange}
                onPrefetchPage={handlePrefetchPage}
              />
            </div>
          )}
        </div>
      )}

      {/* Grid Pagination */}
      {viewMode === 'grid' && pagination && pagination.totalPages > 1 && (
        <div className="mt-6">
          <Pagination
            currentPage={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={handlePageChange}
            onPrefetchPage={handlePrefetchPage}
          />
        </div>
      )}

      {/* Create Dialog */}
      <CreateVehicleDialog open={createDialogOpen} onOpenChange={setCreateDialogOpen} />
    </PageContainer>
  )
}
