# Plan 02-04: Vehicle List Page with Filters

> ⚠️ **DEPRECATED PATTERNS IN THIS PLAN**
>
> This plan was written before API patterns were standardized. Some code examples
> are INCORRECT and have been fixed in production.
>
> **BEFORE implementing:** Read `.planning/automotive/API_PATTERNS.md` first.
>
> **Known issues in this plan:**
> - Hook examples show `return response.data` without transformation
> - Correct pattern: Define `ItemsListResponse` interface and transform `meta` → `pagination`
> - See `useContacts.ts` for canonical reference
>
> See Phase 02.3 for corrected patterns.

## Objective

Create the frontend vehicle list page with table view, advanced filters, search, and card view toggle. Follows existing Branches page patterns.

## Requirements Addressed

- **AUTO-05.1**: Vehicle list page (table view with sorting, filtering, pagination)
- **AUTO-05.2**: Filter by branch (dropdown)
- **AUTO-05.3**: Filter by status (multi-select)
- **AUTO-05.4**: Filter by make/model (searchable dropdowns)
- **AUTO-05.7**: Inline status change (quick status update from list)
- **AUTO-05.8**: Vehicle card view (optional card grid view)

## Dependencies

- **02-02**: Vehicle API must be available
- **02-03**: Media API (for primary image in card view)

## Must Have (Observable Truths)

1. `/vehicles` route renders vehicle list page
2. Table displays vehicle data with pagination
3. Filter by branch dropdown works
4. Filter by status works
5. Search by stock#/VIN/make/model works
6. Card view toggle shows grid of vehicle cards
7. Primary image displays in card view

---

## Tasks

### Task 1: Create Vehicle Types and API Hook

**File:** `frontend/src/types/vehicle.ts`
**Action:** Create TypeScript types

```typescript
export type VehicleStatus = 'IN_STOCK' | 'RESERVED' | 'SOLD' | 'IN_TRANSIT' | 'IN_WORKSHOP';
export type FuelType = 'PETROL' | 'DIESEL' | 'HYBRID' | 'ELECTRIC' | 'PLUGIN_HYBRID' | 'OTHER';
export type TransmissionType = 'MANUAL' | 'AUTOMATIC' | 'CVT' | 'DCT' | 'OTHER';
export type DrivetrainType = 'FWD' | 'RWD' | 'AWD' | 'FOUR_WD';

export interface Vehicle {
  id: string;
  tenantId: string;
  branchId: string;
  vin: string | null;
  stockNumber: string;
  registrationNo: string | null;
  make: string;
  model: string;
  variant: string | null;
  year: number;
  bodyType: string | null;
  engineSize: string | null;
  fuelType: FuelType | null;
  transmission: TransmissionType | null;
  drivetrain: DrivetrainType | null;
  mileage: number;
  mileageUnit: string;
  exteriorColor: string | null;
  interiorColor: string | null;
  costPrice: number | null;
  listPrice: number | null;
  salePrice: number | null;
  currency: string;
  status: VehicleStatus;
  condition: string | null;
  features: string[];
  description: string | null;
  purchaseDate: string | null;
  soldDate: string | null;
  arrivalDate: string | null;
  source: string | null;
  branch?: {
    id: string;
    name: string;
    code: string;
  };
  primaryImage?: {
    id: string;
    url: string;
    thumbnailUrl: string | null;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleListParams {
  page?: number;
  limit?: number;
  search?: string;
  branchId?: string;
  status?: VehicleStatus | VehicleStatus[];
  make?: string;
  model?: string;
  year?: number;
  minYear?: number;
  maxYear?: number;
  minPrice?: number;
  maxPrice?: number;
  condition?: string;
  fuelType?: FuelType;
  transmission?: TransmissionType;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface CreateVehicleInput {
  branchId: string;
  vin?: string;
  make: string;
  model: string;
  variant?: string;
  year: number;
  bodyType?: string;
  engineSize?: string;
  fuelType?: FuelType;
  transmission?: TransmissionType;
  drivetrain?: DrivetrainType;
  mileage?: number;
  exteriorColor?: string;
  interiorColor?: string;
  costPrice?: number;
  listPrice?: number;
  salePrice?: number;
  status?: VehicleStatus;
  condition?: string;
  features?: string[];
  description?: string;
}

export interface UpdateVehicleInput extends Partial<CreateVehicleInput> {}
```

**File:** `frontend/src/hooks/api/useVehicles.ts`
**Action:** Create React Query hooks

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { Vehicle, VehicleListParams, CreateVehicleInput, UpdateVehicleInput, VehicleStatus } from '@/types/vehicle';
import type { PaginatedResponse } from '@/types/common';

const VEHICLES_KEY = 'vehicles';

export function useVehicles(params: VehicleListParams = {}) {
  return useQuery({
    queryKey: [VEHICLES_KEY, params],
    queryFn: async () => {
      const response = await api.get<PaginatedResponse<Vehicle>>('/automotive/vehicles', { params });
      return response.data;
    },
  });
}

export function useVehicle(id: string) {
  return useQuery({
    queryKey: [VEHICLES_KEY, id],
    queryFn: async () => {
      const response = await api.get<{ vehicle: Vehicle }>(`/automotive/vehicles/${id}`);
      return response.data.vehicle;
    },
    enabled: !!id,
  });
}

export function useVehicleMakes() {
  return useQuery({
    queryKey: [VEHICLES_KEY, 'makes'],
    queryFn: async () => {
      const response = await api.get<{ makes: string[] }>('/automotive/vehicles/makes');
      return response.data.makes;
    },
  });
}

export function useVehicleModels(make: string) {
  return useQuery({
    queryKey: [VEHICLES_KEY, 'models', make],
    queryFn: async () => {
      const response = await api.get<{ models: string[] }>(`/automotive/vehicles/makes/${make}/models`);
      return response.data.models;
    },
    enabled: !!make,
  });
}

export function useCreateVehicle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateVehicleInput) => {
      const response = await api.post<{ vehicle: Vehicle }>('/automotive/vehicles', data);
      return response.data.vehicle;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [VEHICLES_KEY] });
    },
  });
}

export function useUpdateVehicle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateVehicleInput }) => {
      const response = await api.patch<{ vehicle: Vehicle }>(`/automotive/vehicles/${id}`, data);
      return response.data.vehicle;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: [VEHICLES_KEY] });
      queryClient.invalidateQueries({ queryKey: [VEHICLES_KEY, id] });
    },
  });
}

export function useUpdateVehicleStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: VehicleStatus; notes?: string }) => {
      const response = await api.patch<{ vehicle: Vehicle }>(`/automotive/vehicles/${id}/status`, { status, notes });
      return response.data.vehicle;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: [VEHICLES_KEY] });
      queryClient.invalidateQueries({ queryKey: [VEHICLES_KEY, id] });
    },
  });
}

export function useDeleteVehicle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/automotive/vehicles/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [VEHICLES_KEY] });
    },
  });
}
```

**Verify:** TypeScript compiles, hooks available
**Done:** Vehicle types and API hooks created

---

### Task 2: Create Vehicle Filter Components

**File:** `frontend/src/components/vehicles/VehicleFilters.tsx`
**Action:** Create filter bar component

```typescript
import { useState, useEffect } from 'react';
import { Filter, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useBranches } from '@/hooks/api/useBranches';
import { useVehicleMakes, useVehicleModels } from '@/hooks/api/useVehicles';
import type { VehicleStatus, FuelType, TransmissionType } from '@/types/vehicle';

const STATUS_OPTIONS: { value: VehicleStatus; label: string }[] = [
  { value: 'IN_STOCK', label: 'In Stock' },
  { value: 'RESERVED', label: 'Reserved' },
  { value: 'SOLD', label: 'Sold' },
  { value: 'IN_TRANSIT', label: 'In Transit' },
  { value: 'IN_WORKSHOP', label: 'In Workshop' },
];

const CONDITION_OPTIONS = ['New', 'Used', 'Demo'];

interface VehicleFiltersProps {
  filters: {
    branchId?: string;
    status?: VehicleStatus[];
    make?: string;
    model?: string;
    condition?: string;
  };
  onChange: (filters: any) => void;
}

export function VehicleFilters({ filters, onChange }: VehicleFiltersProps) {
  const { data: branchesData } = useBranches({ limit: 100 });
  const { data: makes } = useVehicleMakes();
  const { data: models } = useVehicleModels(filters.make || '');

  const branches = branchesData?.data || [];
  const activeFilterCount = Object.values(filters).filter(v => v && (Array.isArray(v) ? v.length > 0 : true)).length;

  const clearFilter = (key: string) => {
    const newFilters = { ...filters };
    delete newFilters[key as keyof typeof filters];
    if (key === 'make') delete newFilters.model; // Clear model when make changes
    onChange(newFilters);
  };

  const clearAll = () => onChange({});

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Branch Filter */}
      <Select
        value={filters.branchId || 'all'}
        onValueChange={(value) => onChange({ ...filters, branchId: value === 'all' ? undefined : value })}
      >
        <SelectTrigger className="w-[180px]">
          <SelectValue placeholder="All Branches" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Branches</SelectItem>
          {branches.map((branch) => (
            <SelectItem key={branch.id} value={branch.id}>
              {branch.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Status Filter */}
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" className="min-w-[120px]">
            Status
            {filters.status?.length ? (
              <Badge variant="secondary" className="ml-2">{filters.status.length}</Badge>
            ) : null}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[200px] p-2">
          {STATUS_OPTIONS.map((option) => (
            <label key={option.value} className="flex items-center gap-2 p-2 hover:bg-muted rounded cursor-pointer">
              <input
                type="checkbox"
                checked={filters.status?.includes(option.value) || false}
                onChange={(e) => {
                  const current = filters.status || [];
                  const newStatus = e.target.checked
                    ? [...current, option.value]
                    : current.filter(s => s !== option.value);
                  onChange({ ...filters, status: newStatus.length ? newStatus : undefined });
                }}
              />
              {option.label}
            </label>
          ))}
        </PopoverContent>
      </Popover>

      {/* Make Filter */}
      <Select
        value={filters.make || 'all'}
        onValueChange={(value) => onChange({ ...filters, make: value === 'all' ? undefined : value, model: undefined })}
      >
        <SelectTrigger className="w-[150px]">
          <SelectValue placeholder="All Makes" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Makes</SelectItem>
          {makes?.map((make) => (
            <SelectItem key={make} value={make}>{make}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Model Filter (only when make selected) */}
      {filters.make && models && models.length > 0 && (
        <Select
          value={filters.model || 'all'}
          onValueChange={(value) => onChange({ ...filters, model: value === 'all' ? undefined : value })}
        >
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="All Models" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Models</SelectItem>
            {models.map((model) => (
              <SelectItem key={model} value={model}>{model}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {/* Condition Filter */}
      <Select
        value={filters.condition || 'all'}
        onValueChange={(value) => onChange({ ...filters, condition: value === 'all' ? undefined : value })}
      >
        <SelectTrigger className="w-[120px]">
          <SelectValue placeholder="Condition" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All</SelectItem>
          {CONDITION_OPTIONS.map((condition) => (
            <SelectItem key={condition} value={condition}>{condition}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Clear All */}
      {activeFilterCount > 0 && (
        <Button variant="ghost" size="sm" onClick={clearAll}>
          <X className="h-4 w-4 mr-1" />
          Clear ({activeFilterCount})
        </Button>
      )}
    </div>
  );
}
```

**Verify:** Component renders filters, onChange called correctly
**Done:** VehicleFilters component with branch, status, make/model, condition

---

### Task 3: Create Vehicle Card Component

**File:** `frontend/src/components/vehicles/VehicleCard.tsx`
**Action:** Create card component for grid view

```typescript
import { Link } from 'react-router-dom';
import { Car, MapPin, Calendar, Gauge } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/utils';
import type { Vehicle } from '@/types/vehicle';

const STATUS_COLORS: Record<string, string> = {
  IN_STOCK: 'bg-green-500',
  RESERVED: 'bg-yellow-500',
  SOLD: 'bg-gray-500',
  IN_TRANSIT: 'bg-blue-500',
  IN_WORKSHOP: 'bg-orange-500',
};

const STATUS_LABELS: Record<string, string> = {
  IN_STOCK: 'In Stock',
  RESERVED: 'Reserved',
  SOLD: 'Sold',
  IN_TRANSIT: 'In Transit',
  IN_WORKSHOP: 'In Workshop',
};

interface VehicleCardProps {
  vehicle: Vehicle;
}

export function VehicleCard({ vehicle }: VehicleCardProps) {
  const imageUrl = vehicle.primaryImage?.thumbnailUrl || vehicle.primaryImage?.url;

  return (
    <Link to={`/vehicles/${vehicle.id}`}>
      <Card className="overflow-hidden hover:shadow-lg transition-shadow">
        {/* Image */}
        <div className="aspect-[4/3] bg-muted relative">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Car className="h-16 w-16 text-muted-foreground/50" />
            </div>
          )}
          <Badge className={`absolute top-2 right-2 ${STATUS_COLORS[vehicle.status]}`}>
            {STATUS_LABELS[vehicle.status]}
          </Badge>
          {vehicle.condition && (
            <Badge variant="secondary" className="absolute top-2 left-2">
              {vehicle.condition}
            </Badge>
          )}
        </div>

        <CardContent className="p-4">
          {/* Title */}
          <h3 className="font-semibold text-lg truncate">
            {vehicle.year} {vehicle.make} {vehicle.model}
          </h3>
          {vehicle.variant && (
            <p className="text-sm text-muted-foreground truncate">{vehicle.variant}</p>
          )}

          {/* Stock Number */}
          <p className="text-xs text-muted-foreground mt-1">
            Stock #: {vehicle.stockNumber}
          </p>

          {/* Details */}
          <div className="flex flex-wrap gap-2 mt-3 text-sm text-muted-foreground">
            {vehicle.mileage > 0 && (
              <span className="flex items-center gap-1">
                <Gauge className="h-3 w-3" />
                {vehicle.mileage.toLocaleString()} {vehicle.mileageUnit}
              </span>
            )}
            {vehicle.branch && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {vehicle.branch.code}
              </span>
            )}
          </div>

          {/* Price */}
          <div className="mt-3 pt-3 border-t">
            {vehicle.listPrice ? (
              <span className="text-lg font-bold">
                {formatCurrency(vehicle.listPrice, vehicle.currency)}
              </span>
            ) : (
              <span className="text-muted-foreground">Price on request</span>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
```

**Verify:** Card renders vehicle data with image
**Done:** VehicleCard component with image, status badge, details

---

### Task 4: Create Vehicle Status Badge Component

**File:** `frontend/src/components/vehicles/VehicleStatusBadge.tsx`
**Action:** Create status badge with dropdown for quick status change

```typescript
import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useUpdateVehicleStatus } from '@/hooks/api/useVehicles';
import { toast } from 'sonner';
import type { VehicleStatus } from '@/types/vehicle';

const STATUS_CONFIG: Record<VehicleStatus, { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' }> = {
  IN_STOCK: { label: 'In Stock', variant: 'default' },
  RESERVED: { label: 'Reserved', variant: 'secondary' },
  SOLD: { label: 'Sold', variant: 'outline' },
  IN_TRANSIT: { label: 'In Transit', variant: 'secondary' },
  IN_WORKSHOP: { label: 'In Workshop', variant: 'destructive' },
};

interface VehicleStatusBadgeProps {
  vehicleId: string;
  status: VehicleStatus;
  editable?: boolean;
}

export function VehicleStatusBadge({ vehicleId, status, editable = false }: VehicleStatusBadgeProps) {
  const updateStatus = useUpdateVehicleStatus();
  const config = STATUS_CONFIG[status];

  const handleStatusChange = async (newStatus: VehicleStatus) => {
    if (newStatus === status) return;

    try {
      await updateStatus.mutateAsync({ id: vehicleId, status: newStatus });
      toast.success(`Status updated to ${STATUS_CONFIG[newStatus].label}`);
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  if (!editable) {
    return <Badge variant={config.variant}>{config.label}</Badge>;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Badge variant={config.variant} className="cursor-pointer hover:opacity-80">
          {config.label}
          <ChevronDown className="h-3 w-3 ml-1" />
        </Badge>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {Object.entries(STATUS_CONFIG).map(([key, value]) => (
          <DropdownMenuItem
            key={key}
            onClick={() => handleStatusChange(key as VehicleStatus)}
            className="flex items-center gap-2"
          >
            {status === key && <Check className="h-4 w-4" />}
            <span className={status === key ? 'font-medium' : ''}>{value.label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
```

**Verify:** Badge shows status, dropdown allows change
**Done:** VehicleStatusBadge with editable dropdown

---

### Task 5: Create Vehicles List Page

**File:** `frontend/src/pages/Vehicles.tsx`
**Action:** Create main vehicles list page

```typescript
import { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Plus, Search, Car, LayoutGrid, List, MoreHorizontal, Edit, Trash2, Eye } from 'lucide-react';
import { PageContainer } from '@/components/layout';
import { PageTitle } from '@/components/ui/page-title';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { PageLoader } from '@/components/ui/page-loader';
import { Pagination } from '@/components/ui/pagination';
import { Toggle } from '@/components/ui/toggle';
import { useVehicles, useDeleteVehicle } from '@/hooks/api/useVehicles';
import { VehicleFilters } from '@/components/vehicles/VehicleFilters';
import { VehicleCard } from '@/components/vehicles/VehicleCard';
import { VehicleStatusBadge } from '@/components/vehicles/VehicleStatusBadge';
import { CreateVehicleDialog } from '@/components/vehicles/CreateVehicleDialog';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';
import type { Vehicle, VehicleStatus } from '@/types/vehicle';

export default function Vehicles() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [view, setView] = useState<'table' | 'grid'>(
    (searchParams.get('view') as 'table' | 'grid') || 'table'
  );
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  const page = parseInt(searchParams.get('page') || '1');
  const limit = parseInt(searchParams.get('limit') || '20');

  // Parse filters from URL
  const filters = {
    branchId: searchParams.get('branchId') || undefined,
    status: searchParams.getAll('status') as VehicleStatus[] || undefined,
    make: searchParams.get('make') || undefined,
    model: searchParams.get('model') || undefined,
    condition: searchParams.get('condition') || undefined,
  };

  const { data, isLoading } = useVehicles({
    page,
    limit,
    search: searchParams.get('search') || undefined,
    ...filters,
  });
  const deleteMutation = useDeleteVehicle();

  const vehicles = data?.items || [];
  const pagination = data?.pagination;

  const handleSearch = () => {
    setSearchParams(prev => {
      prev.set('search', search);
      prev.set('page', '1');
      return prev;
    });
  };

  const handlePageChange = (newPage: number) => {
    setSearchParams(prev => {
      prev.set('page', newPage.toString());
      return prev;
    });
  };

  const handleFilterChange = (newFilters: typeof filters) => {
    setSearchParams(prev => {
      // Clear existing filter params
      prev.delete('branchId');
      prev.delete('status');
      prev.delete('make');
      prev.delete('model');
      prev.delete('condition');
      prev.set('page', '1');

      // Set new filters
      if (newFilters.branchId) prev.set('branchId', newFilters.branchId);
      if (newFilters.status?.length) {
        newFilters.status.forEach(s => prev.append('status', s));
      }
      if (newFilters.make) prev.set('make', newFilters.make);
      if (newFilters.model) prev.set('model', newFilters.model);
      if (newFilters.condition) prev.set('condition', newFilters.condition);

      return prev;
    });
  };

  const handleViewChange = (newView: 'table' | 'grid') => {
    setView(newView);
    setSearchParams(prev => {
      prev.set('view', newView);
      return prev;
    });
  };

  const handleDelete = async (vehicle: Vehicle) => {
    if (!confirm(`Are you sure you want to delete "${vehicle.stockNumber}"?`)) return;

    try {
      await deleteMutation.mutateAsync(vehicle.id);
      toast.success('Vehicle deleted');
    } catch (error) {
      toast.error('Failed to delete vehicle');
    }
  };

  if (isLoading) {
    return <PageLoader />;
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
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search stock#, VIN, make, model..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            className="pl-10"
          />
        </div>
        <Button variant="secondary" onClick={handleSearch}>
          Search
        </Button>
        <div className="flex border rounded-md">
          <Toggle
            pressed={view === 'table'}
            onPressedChange={() => handleViewChange('table')}
            aria-label="Table view"
          >
            <List className="h-4 w-4" />
          </Toggle>
          <Toggle
            pressed={view === 'grid'}
            onPressedChange={() => handleViewChange('grid')}
            aria-label="Grid view"
          >
            <LayoutGrid className="h-4 w-4" />
          </Toggle>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-6">
        <VehicleFilters filters={filters} onChange={handleFilterChange} />
      </div>

      {/* Content */}
      {view === 'grid' ? (
        /* Grid View */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {vehicles.length === 0 ? (
            <div className="col-span-full text-center py-12 text-muted-foreground">
              No vehicles found. Add your first vehicle to get started.
            </div>
          ) : (
            vehicles.map((vehicle) => (
              <VehicleCard key={vehicle.id} vehicle={vehicle} />
            ))
          )}
        </div>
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
                          {vehicle.variant && (
                            <div className="text-sm text-muted-foreground">{vehicle.variant}</div>
                          )}
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono text-sm">{vehicle.stockNumber}</TableCell>
                    <TableCell>{vehicle.branch?.code || '—'}</TableCell>
                    <TableCell>
                      {vehicle.mileage > 0
                        ? `${vehicle.mileage.toLocaleString()} ${vehicle.mileageUnit}`
                        : '—'}
                    </TableCell>
                    <TableCell>
                      {vehicle.listPrice
                        ? formatCurrency(vehicle.listPrice, vehicle.currency)
                        : '—'}
                    </TableCell>
                    <TableCell>
                      <VehicleStatusBadge
                        vehicleId={vehicle.id}
                        status={vehicle.status}
                        editable
                      />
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
                          <DropdownMenuItem
                            onClick={() => handleDelete(vehicle)}
                            className="text-destructive"
                          >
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
              />
            </div>
          )}
        </div>
      )}

      {/* Grid Pagination */}
      {view === 'grid' && pagination && pagination.totalPages > 1 && (
        <div className="mt-6">
          <Pagination
            currentPage={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={handlePageChange}
          />
        </div>
      )}

      {/* Create Dialog */}
      <CreateVehicleDialog open={createDialogOpen} onOpenChange={setCreateDialogOpen} />
    </PageContainer>
  );
}
```

**Verify:** Page renders with table and grid views, filters work
**Done:** Vehicles list page with search, filters, table/grid views

---

### Task 6: Register Route and Add to Navigation

**File:** `frontend/src/App.tsx` (or router config)
**Action:** Add vehicles route

```typescript
import Vehicles from '@/pages/Vehicles';

// In routes array:
{
  path: '/vehicles',
  element: <Vehicles />,
}
```

**File:** `frontend/src/components/layout/Sidebar.tsx` (or navigation component)
**Action:** Add vehicles nav item under automotive section

```typescript
{
  name: 'Vehicles',
  href: '/vehicles',
  icon: Car,
}
```

**Verify:** `/vehicles` route works, nav item visible
**Done:** Route and navigation configured

---

## Files Created/Modified

| File | Action | Purpose |
|------|--------|---------|
| `frontend/src/types/vehicle.ts` | Create | TypeScript types |
| `frontend/src/hooks/api/useVehicles.ts` | Create | React Query hooks |
| `frontend/src/components/vehicles/VehicleFilters.tsx` | Create | Filter bar component |
| `frontend/src/components/vehicles/VehicleCard.tsx` | Create | Card for grid view |
| `frontend/src/components/vehicles/VehicleStatusBadge.tsx` | Create | Status badge with edit |
| `frontend/src/pages/Vehicles.tsx` | Create | Main list page |
| `frontend/src/App.tsx` | Modify | Add route |
| `frontend/src/components/layout/Sidebar.tsx` | Modify | Add nav item |

## Verification

```bash
# Start dev server
npm run dev

# Navigate to /vehicles
# - Verify table view renders
# - Verify grid view toggle works
# - Verify filters work
# - Verify search works
# - Verify status badge dropdown works
# - Verify pagination works
```

## Definition of Done

- [ ] All 6 tasks completed
- [ ] Vehicle list page renders at /vehicles
- [ ] Table view shows vehicle data
- [ ] Grid view shows vehicle cards with images
- [ ] Branch filter works
- [ ] Status filter works
- [ ] Make/model filters work
- [ ] Search works across multiple fields
- [ ] Inline status change works
- [ ] Pagination works

---

*Plan: 02-04*
*Phase: 2 - Vehicle Inventory*
*Depends on: 02-02, 02-03*
*Estimated tasks: 6*
