# PLAN: 03-06 Trade-In List and Detail Pages

**Phase:** 3 - Trade-In Processing
**Plan:** 6 of 6
**Requirements:** AUTO-08.7, AUTO-08.8, AUTO-08.1

## Overview

Create frontend pages for trade-in management: list page with filters, detail page with appraisal form and approval actions.

## Reusable Patterns (from REUSABLE_PATTERNS_RESEARCH.md)

- **VehicleListPage**: Copy table/grid layout, filters, URL-based state
- **VehicleDetailPage**: Copy tabbed layout with form and media gallery
- **VehicleStatusBadge**: Copy for TradeInStatusBadge with dropdown
- **VehicleForm**: Copy tabbed form pattern for appraisal form
- **useVehicles hooks**: Already created in Plan 03-02 (useTradeIns.ts)
- **MediaGallery**: Reuse existing component with useTradeInMedia

## Success Criteria

1. /automotive/trade-ins route displays trade-in list
2. List page has filters: branch, status, make/model, search
3. List page has table view with inline status updates
4. /automotive/trade-ins/:id shows trade-in detail
5. Detail page has tabs: Details, Appraisal, Media, History
6. Appraisal tab shows condition form and valuation inputs
7. Approval actions visible for appropriate statuses
8. Convert to inventory button for APPROVED trade-ins
9. TradeInStatusBadge with editable dropdown

## Tasks

### Task 1: Create Trade-In Types

**File:** `frontend/src/types/trade-in.ts`

**Action:** Create TypeScript interfaces:

```typescript
export type TradeInStatus =
  | 'PENDING'
  | 'APPRAISED'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'COMPLETED'
  | 'CANCELLED';

export type ConditionRating = 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR';

export interface TradeInContact {
  id: string;
  contactId: string;
  contact: {
    id: string;
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string | null;
  };
  role: string | null;
  isPrimary: boolean;
}

export interface TradeIn {
  id: string;
  branchId: string;
  branch: {
    id: string;
    name: string;
    code: string;
  };

  // Vehicle details
  vin: string | null;
  make: string;
  model: string;
  variant: string | null;
  year: number;
  bodyType: string | null;
  engineSize: string | null;
  fuelType: string | null;
  transmission: string | null;
  drivetrain: string | null;
  mileage: number;
  mileageUnit: string;
  exteriorColor: string | null;
  interiorColor: string | null;
  registrationNo: string | null;

  // Condition
  exteriorCondition: ConditionRating | null;
  interiorCondition: ConditionRating | null;
  mechanicalCondition: ConditionRating | null;
  overallCondition: ConditionRating | null;
  hasServiceHistory: boolean;
  hasDamage: boolean;
  damageDescription: string | null;

  // Valuation
  marketValue: number | null;
  offeredValue: number | null;
  acceptedValue: number | null;
  currency: string;

  // Status
  status: TradeInStatus;
  appraisedAt: string | null;
  appraisedBy: string | null;

  // Notes
  customerNotes: string | null;
  appraisalNotes: string | null;
  internalNotes: string | null;

  // Conversion
  convertedVehicleId: string | null;
  convertedVehicle: {
    id: string;
    stockNumber: string;
  } | null;

  // Contacts
  contacts: TradeInContact[];

  // Audit
  createdAt: string;
  updatedAt: string;
}

export interface TradeInMediaItem {
  id: string;
  tradeInId: string;
  type: 'PHOTO' | 'VIDEO' | 'DOCUMENT';
  filename: string;
  url: string;
  thumbnailUrl: string | null;
  mimeType: string;
  size: number;
  sortOrder: number;
  isPrimary: boolean;
  caption: string | null;
  altText: string | null;
  category: 'exterior' | 'interior' | 'damage' | 'documents' | null;
  width: number | null;
  height: number | null;
  createdAt: string;
}

export interface TradeInListParams {
  page?: number;
  limit?: number;
  search?: string;
  branchId?: string;
  status?: TradeInStatus | TradeInStatus[];
  make?: string;
  model?: string;
  contactId?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface CreateTradeInInput {
  branchId: string;
  contactId?: string;
  contacts?: { contactId: string; role?: string; isPrimary?: boolean }[];
  vin?: string | null;
  make: string;
  model: string;
  variant?: string | null;
  year: number;
  // ... other fields
}

export interface UpdateTradeInInput extends Partial<CreateTradeInInput> {
  appraisalNotes?: string | null;
  internalNotes?: string | null;
  acceptedValue?: number | null;
  // Condition fields
  exteriorCondition?: ConditionRating | null;
  interiorCondition?: ConditionRating | null;
  mechanicalCondition?: ConditionRating | null;
  overallCondition?: ConditionRating | null;
  hasServiceHistory?: boolean;
  hasDamage?: boolean;
  damageDescription?: string | null;
  // Valuation
  marketValue?: number | null;
  offeredValue?: number | null;
}
```

**Verification:** Types match backend schemas

### Task 2: Create useTradeIns Hooks

**File:** `frontend/src/hooks/api/useTradeIns.ts`

**Action:** Create hooks following useBranches/useVehicles pattern (see REUSABLE_PATTERNS_RESEARCH.md Section 7):

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type {
  TradeIn,
  TradeInListParams,
  CreateTradeInInput,
  UpdateTradeInInput,
  TradeInStatus,
} from '@/types/trade-in';
import type { PaginatedResponse } from '@/types/api';

export const tradeInKeys = {
  all: ['trade-ins'] as const,
  lists: () => [...tradeInKeys.all, 'list'] as const,
  list: (params: TradeInListParams) => [...tradeInKeys.lists(), params] as const,
  details: () => [...tradeInKeys.all, 'detail'] as const,
  detail: (id: string) => [...tradeInKeys.details(), id] as const,
};

// Response types (following API_PATTERNS.md)
interface TradeInsListResponse {
  success: boolean;
  data: TradeIn[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export function useTradeIns(params: TradeInListParams = {}) {
  return useQuery({
    queryKey: tradeInKeys.list(params),
    queryFn: async () => {
      const response = await api.get<TradeInsListResponse>('/automotive/trade-ins', { params });
      // Transform meta → pagination (API_PATTERNS.md)
      return {
        success: response.data.success,
        data: response.data.data,
        pagination: response.data.meta,
      } as PaginatedResponse<TradeIn>;
    },
  });
}

export function useTradeIn(id: string) {
  return useQuery({
    queryKey: tradeInKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { tradeIn: TradeIn } }>(
        `/automotive/trade-ins/${id}`
      );
      // Single item: response.data.data.tradeIn (API_PATTERNS.md Section 5)
      return response.data.data.tradeIn;
    },
    enabled: !!id,
  });
}

export function useCreateTradeIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateTradeInInput) => {
      const response = await api.post<{ success: boolean; data: { tradeIn: TradeIn } }>(
        '/automotive/trade-ins',
        data
      );
      return response.data.data.tradeIn;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() });
    },
  });
}

export function useUpdateTradeIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateTradeInInput }) => {
      const response = await api.patch<{ success: boolean; data: { tradeIn: TradeIn } }>(
        `/automotive/trade-ins/${id}`,
        data
      );
      return response.data.data.tradeIn;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() });
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) });
    },
  });
}

export function useUpdateTradeInStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: TradeInStatus; notes?: string }) => {
      const response = await api.patch<{ success: boolean; data: { tradeIn: TradeIn } }>(
        `/automotive/trade-ins/${id}/status`,
        { status, notes }
      );
      return response.data.data.tradeIn;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() });
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) });
    },
  });
}

export function useRequestApproval() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<{ success: boolean; data: any }>(
        `/automotive/trade-ins/${id}/request-approval`
      );
      return response.data.data;
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) });
    },
  });
}

export function useApproveTradeIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, notes }: { id: string; notes?: string }) => {
      const response = await api.post<{ success: boolean; data: { tradeIn: TradeIn } }>(
        `/automotive/trade-ins/${id}/approve`,
        { notes }
      );
      return response.data.data.tradeIn;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() });
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) });
    },
  });
}

export function useRejectTradeIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const response = await api.post<{ success: boolean; data: { tradeIn: TradeIn } }>(
        `/automotive/trade-ins/${id}/reject`,
        { reason }
      );
      return response.data.data.tradeIn;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() });
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) });
    },
  });
}

export function useConvertTradeIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<{ success: boolean; data: { tradeIn: TradeIn; vehicle: any } }>(
        `/automotive/trade-ins/${id}/convert`
      );
      return response.data.data;
    },
    onSuccess: ({ tradeIn }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() });
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(tradeIn.id) });
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    },
  });
}

export function useDeleteTradeIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/automotive/trade-ins/${id}`);
      return id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() });
    },
  });
}
```

**Verification:** Hooks follow established patterns, transform meta → pagination

### Task 3: Create TradeInStatusBadge Component

**File:** `frontend/src/components/trade-ins/TradeInStatusBadge.tsx`

**Action:** Copy VehicleStatusBadge pattern:

```typescript
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Check, ChevronDown } from 'lucide-react';
import { useUpdateTradeInStatus } from '@/hooks/api/useTradeIns';
import { toast } from 'sonner';
import type { TradeInStatus } from '@/types/trade-in';

interface TradeInStatusBadgeProps {
  tradeInId: string;
  status: TradeInStatus;
  editable?: boolean;
}

const STATUS_CONFIG: Record<TradeInStatus, {
  label: string;
  variant: 'default' | 'secondary' | 'outline' | 'destructive';
}> = {
  PENDING: { label: 'Pending', variant: 'secondary' },
  APPRAISED: { label: 'Appraised', variant: 'default' },
  PENDING_APPROVAL: { label: 'Pending Approval', variant: 'secondary' },
  APPROVED: { label: 'Approved', variant: 'default' },
  REJECTED: { label: 'Rejected', variant: 'destructive' },
  COMPLETED: { label: 'Completed', variant: 'outline' },
  CANCELLED: { label: 'Cancelled', variant: 'outline' },
};

// Valid transitions for editable dropdown
const VALID_TRANSITIONS: Record<TradeInStatus, TradeInStatus[]> = {
  PENDING: ['APPRAISED', 'CANCELLED'],
  APPRAISED: ['PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'CANCELLED'],
  PENDING_APPROVAL: ['APPROVED', 'REJECTED'],
  APPROVED: ['COMPLETED', 'CANCELLED'],
  REJECTED: ['PENDING'],
  COMPLETED: [],
  CANCELLED: [],
};

export function TradeInStatusBadge({ tradeInId, status, editable = false }: TradeInStatusBadgeProps) {
  const updateStatus = useUpdateTradeInStatus();
  const config = STATUS_CONFIG[status];

  const handleStatusChange = async (newStatus: TradeInStatus) => {
    if (newStatus === status) return;

    try {
      await updateStatus.mutateAsync({ id: tradeInId, status: newStatus });
      toast.success(`Status updated to ${STATUS_CONFIG[newStatus].label}`);
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const availableTransitions = VALID_TRANSITIONS[status];

  if (!editable || availableTransitions.length === 0) {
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
        {availableTransitions.map((nextStatus) => (
          <DropdownMenuItem
            key={nextStatus}
            onClick={() => handleStatusChange(nextStatus)}
            className="flex items-center gap-2"
          >
            {status === nextStatus && <Check className="h-4 w-4" />}
            <span>{STATUS_CONFIG[nextStatus].label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
```

**Verification:** Badge shows correct colors, dropdown shows valid transitions only

### Task 4: Create Trade-In List Page

**File:** `frontend/src/pages/automotive/TradeInsPage.tsx`

**Action:** Create list page following VehicleListPage pattern:

```typescript
import { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Plus, Car } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { useTradeIns } from '@/hooks/api/useTradeIns';
import { useBranches } from '@/hooks/api/useBranches';
import { TradeInStatusBadge } from '@/components/trade-ins/TradeInStatusBadge';
import { formatCurrency } from '@/lib/utils';
import type { TradeInStatus } from '@/types/trade-in';
import { Pagination } from '@/components/ui/pagination';

export function TradeInsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  // URL-based filter state
  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search') || '';
  const branchId = searchParams.get('branchId') || undefined;
  const status = searchParams.get('status') as TradeInStatus | undefined;

  const { data: tradeInsData, isLoading } = useTradeIns({
    page,
    search: search || undefined,
    branchId,
    status,
  });
  const { data: branchesData } = useBranches({ limit: 100 });

  const tradeIns = tradeInsData?.data || [];
  const pagination = tradeInsData?.pagination;
  const branches = branchesData?.data || [];

  const updateFilter = (key: string, value: string | undefined) => {
    const params = new URLSearchParams(searchParams);
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.set('page', '1'); // Reset to first page on filter change
    setSearchParams(params);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Trade-Ins</h1>
          <p className="text-muted-foreground">Manage trade-in appraisals and conversions</p>
        </div>
        <Button asChild>
          <Link to="/automotive/trade-ins/new">
            <Plus className="h-4 w-4 mr-2" />
            New Trade-In
          </Link>
        </Button>
      </div>

      {/* Filters */}
      <div className="flex gap-4 flex-wrap">
        <Input
          placeholder="Search by make, model, VIN..."
          value={search}
          onChange={(e) => updateFilter('search', e.target.value || undefined)}
          className="w-[300px]"
        />
        <Select value={branchId || 'all'} onValueChange={(v) => updateFilter('branchId', v === 'all' ? undefined : v)}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="All Branches" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Branches</SelectItem>
            {branches.map((branch) => (
              <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={status || 'all'} onValueChange={(v) => updateFilter('status', v === 'all' ? undefined : v)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="APPRAISED">Appraised</SelectItem>
            <SelectItem value="PENDING_APPROVAL">Pending Approval</SelectItem>
            <SelectItem value="APPROVED">Approved</SelectItem>
            <SelectItem value="REJECTED">Rejected</SelectItem>
            <SelectItem value="COMPLETED">Completed</SelectItem>
            <SelectItem value="CANCELLED">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Vehicle</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Branch</TableHead>
              <TableHead>Offered Value</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tradeIns.map((tradeIn) => {
              const primaryContact = tradeIn.contacts?.find((c) => c.isPrimary);
              return (
                <TableRow key={tradeIn.id}>
                  <TableCell>
                    <Link
                      to={`/automotive/trade-ins/${tradeIn.id}`}
                      className="flex items-center gap-2 hover:underline"
                    >
                      <Car className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <div className="font-medium">
                          {tradeIn.year} {tradeIn.make} {tradeIn.model}
                        </div>
                        {tradeIn.vin && (
                          <div className="text-xs text-muted-foreground">{tradeIn.vin}</div>
                        )}
                      </div>
                    </Link>
                  </TableCell>
                  <TableCell>
                    {primaryContact ? (
                      <div>
                        {primaryContact.contact.firstName} {primaryContact.contact.lastName}
                      </div>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>{tradeIn.branch.name}</TableCell>
                  <TableCell>
                    {tradeIn.offeredValue
                      ? formatCurrency(tradeIn.offeredValue, tradeIn.currency)
                      : '-'}
                  </TableCell>
                  <TableCell>
                    <TradeInStatusBadge
                      tradeInId={tradeIn.id}
                      status={tradeIn.status}
                      editable
                    />
                  </TableCell>
                  <TableCell>{new Date(tradeIn.createdAt).toLocaleDateString()}</TableCell>
                </TableRow>
              );
            })}
            {tradeIns.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                  No trade-ins found
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <Pagination
          currentPage={pagination.page}
          totalPages={pagination.totalPages}
          onPageChange={(p) => updateFilter('page', String(p))}
        />
      )}
    </div>
  );
}
```

**Verification:** List page displays with filters and pagination

### Task 5: Create Trade-In Detail Page

**File:** `frontend/src/pages/automotive/TradeInDetailPage.tsx`

**Action:** Create detail page with tabs:

```typescript
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Car, User, Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useTradeIn, useConvertTradeIn, useApproveTradeIn, useRejectTradeIn } from '@/hooks/api/useTradeIns';
import { TradeInStatusBadge } from '@/components/trade-ins/TradeInStatusBadge';
import { TradeInAppraisalForm } from '@/components/trade-ins/TradeInAppraisalForm';
import { TradeInMediaGallery } from '@/components/trade-ins/TradeInMediaGallery';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';

export function TradeInDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: tradeIn, isLoading } = useTradeIn(id!);
  const convertMutation = useConvertTradeIn();
  const approveMutation = useApproveTradeIn();
  const rejectMutation = useRejectTradeIn();

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!tradeIn) {
    return <div>Trade-in not found</div>;
  }

  const primaryContact = tradeIn.contacts?.find((c) => c.isPrimary);

  const handleConvert = async () => {
    try {
      const result = await convertMutation.mutateAsync(tradeIn.id);
      toast.success(`Trade-in converted to vehicle ${result.vehicle.stockNumber}`);
      navigate(`/automotive/vehicles/${result.vehicle.id}`);
    } catch (error) {
      toast.error('Failed to convert trade-in');
    }
  };

  const handleApprove = async () => {
    try {
      await approveMutation.mutateAsync({ id: tradeIn.id });
      toast.success('Trade-in approved');
    } catch (error) {
      toast.error('Failed to approve trade-in');
    }
  };

  const handleReject = async () => {
    const reason = prompt('Enter rejection reason:');
    if (!reason) return;

    try {
      await rejectMutation.mutateAsync({ id: tradeIn.id, reason });
      toast.success('Trade-in rejected');
    } catch (error) {
      toast.error('Failed to reject trade-in');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/automotive/trade-ins">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Link>
        </Button>
      </div>

      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">
              {tradeIn.year} {tradeIn.make} {tradeIn.model}
            </h1>
            <TradeInStatusBadge tradeInId={tradeIn.id} status={tradeIn.status} />
          </div>
          {tradeIn.vin && <p className="text-muted-foreground">VIN: {tradeIn.vin}</p>}
        </div>

        {/* Actions based on status */}
        <div className="flex gap-2">
          {tradeIn.status === 'PENDING_APPROVAL' && (
            <>
              <Button variant="outline" onClick={handleReject}>Reject</Button>
              <Button onClick={handleApprove}>Approve</Button>
            </>
          )}
          {tradeIn.status === 'APPROVED' && (
            <Button onClick={handleConvert}>
              <Car className="h-4 w-4 mr-2" />
              Convert to Inventory
            </Button>
          )}
          {tradeIn.convertedVehicleId && (
            <Button variant="outline" asChild>
              <Link to={`/automotive/vehicles/${tradeIn.convertedVehicleId}`}>
                View Vehicle
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <User className="h-4 w-4" />
              Contact
            </CardTitle>
          </CardHeader>
          <CardContent>
            {primaryContact ? (
              <div>
                <div className="font-medium">
                  {primaryContact.contact.firstName} {primaryContact.contact.lastName}
                </div>
                <div className="text-sm text-muted-foreground">{primaryContact.contact.email}</div>
              </div>
            ) : (
              <span className="text-muted-foreground">No contact</span>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              Branch
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-medium">{tradeIn.branch.name}</div>
            <div className="text-sm text-muted-foreground">{tradeIn.branch.code}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Valuation</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-medium">
              {tradeIn.offeredValue
                ? formatCurrency(tradeIn.offeredValue, tradeIn.currency)
                : 'Not appraised'}
            </div>
            {tradeIn.acceptedValue && (
              <div className="text-sm text-muted-foreground">
                Accepted: {formatCurrency(tradeIn.acceptedValue, tradeIn.currency)}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="appraisal">Appraisal</TabsTrigger>
          <TabsTrigger value="media">Media</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="details" className="space-y-4">
          {/* Vehicle details card */}
          <Card>
            <CardHeader>
              <CardTitle>Vehicle Details</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-sm text-muted-foreground">Make</div>
                <div>{tradeIn.make}</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Model</div>
                <div>{tradeIn.model}</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Year</div>
                <div>{tradeIn.year}</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Mileage</div>
                <div>{tradeIn.mileage.toLocaleString()} {tradeIn.mileageUnit}</div>
              </div>
              {/* ... more fields */}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="appraisal">
          <TradeInAppraisalForm tradeIn={tradeIn} />
        </TabsContent>

        <TabsContent value="media">
          <TradeInMediaGallery tradeInId={tradeIn.id} />
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle>Activity History</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-sm text-muted-foreground whitespace-pre-line">
                {tradeIn.internalNotes || 'No history recorded'}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
```

**Verification:** Detail page shows all tabs with appropriate content

### Task 6: Create Appraisal Form Component

**File:** `frontend/src/components/trade-ins/TradeInAppraisalForm.tsx`

**Action:** Create appraisal form with condition and valuation:

```typescript
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useUpdateTradeIn, useUpdateTradeInStatus, useRequestApproval } from '@/hooks/api/useTradeIns';
import { toast } from 'sonner';
import type { TradeIn, ConditionRating } from '@/types/trade-in';

const CONDITION_OPTIONS: { value: ConditionRating; label: string }[] = [
  { value: 'EXCELLENT', label: 'Excellent' },
  { value: 'GOOD', label: 'Good' },
  { value: 'FAIR', label: 'Fair' },
  { value: 'POOR', label: 'Poor' },
];

const appraisalSchema = z.object({
  exteriorCondition: z.enum(['EXCELLENT', 'GOOD', 'FAIR', 'POOR']).nullable(),
  interiorCondition: z.enum(['EXCELLENT', 'GOOD', 'FAIR', 'POOR']).nullable(),
  mechanicalCondition: z.enum(['EXCELLENT', 'GOOD', 'FAIR', 'POOR']).nullable(),
  overallCondition: z.enum(['EXCELLENT', 'GOOD', 'FAIR', 'POOR']).nullable(),
  hasServiceHistory: z.boolean(),
  hasDamage: z.boolean(),
  damageDescription: z.string().optional().nullable(),
  marketValue: z.coerce.number().min(0).optional().nullable(),
  offeredValue: z.coerce.number().min(0).optional().nullable(),
  acceptedValue: z.coerce.number().min(0).optional().nullable(),
  appraisalNotes: z.string().optional().nullable(),
}).refine(
  (data) => !data.hasDamage || (data.damageDescription && data.damageDescription.length > 0),
  {
    message: 'Damage description is required when damage is indicated',
    path: ['damageDescription'],
  }
);

type AppraisalValues = z.infer<typeof appraisalSchema>;

interface TradeInAppraisalFormProps {
  tradeIn: TradeIn;
}

export function TradeInAppraisalForm({ tradeIn }: TradeInAppraisalFormProps) {
  const updateMutation = useUpdateTradeIn();
  const updateStatusMutation = useUpdateTradeInStatus();
  const requestApprovalMutation = useRequestApproval();

  const form = useForm<AppraisalValues>({
    resolver: zodResolver(appraisalSchema),
    defaultValues: {
      exteriorCondition: tradeIn.exteriorCondition,
      interiorCondition: tradeIn.interiorCondition,
      mechanicalCondition: tradeIn.mechanicalCondition,
      overallCondition: tradeIn.overallCondition,
      hasServiceHistory: tradeIn.hasServiceHistory,
      hasDamage: tradeIn.hasDamage,
      damageDescription: tradeIn.damageDescription,
      marketValue: tradeIn.marketValue,
      offeredValue: tradeIn.offeredValue,
      acceptedValue: tradeIn.acceptedValue,
      appraisalNotes: tradeIn.appraisalNotes,
    },
  });

  const hasDamage = form.watch('hasDamage');

  const onSubmit = async (data: AppraisalValues) => {
    try {
      await updateMutation.mutateAsync({ id: tradeIn.id, data });
      toast.success('Appraisal saved');
    } catch (error) {
      toast.error('Failed to save appraisal');
    }
  };

  const handleCompleteAppraisal = async () => {
    const data = form.getValues();

    // Validate required fields for appraisal
    if (!data.offeredValue) {
      toast.error('Offered value is required to complete appraisal');
      return;
    }

    try {
      // Save the data
      await updateMutation.mutateAsync({ id: tradeIn.id, data });

      // Update status to APPRAISED
      await updateStatusMutation.mutateAsync({
        id: tradeIn.id,
        status: 'APPRAISED',
        notes: 'Appraisal completed',
      });

      toast.success('Appraisal completed');
    } catch (error) {
      toast.error('Failed to complete appraisal');
    }
  };

  const handleRequestApproval = async () => {
    try {
      const result = await requestApprovalMutation.mutateAsync(tradeIn.id);
      if (result.autoApproved) {
        toast.success('Trade-in auto-approved (below threshold)');
      } else {
        toast.success('Approval requested - managers notified');
      }
    } catch (error) {
      toast.error('Failed to request approval');
    }
  };

  const isEditable = ['PENDING', 'APPRAISED'].includes(tradeIn.status);

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        {/* Condition Assessment */}
        <Card>
          <CardHeader>
            <CardTitle>Condition Assessment</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            {['exteriorCondition', 'interiorCondition', 'mechanicalCondition', 'overallCondition'].map((field) => (
              <FormField
                key={field}
                control={form.control}
                name={field as keyof AppraisalValues}
                render={({ field: f }) => (
                  <FormItem>
                    <FormLabel>{field.replace('Condition', ' Condition').replace(/([A-Z])/g, ' $1').trim()}</FormLabel>
                    <Select
                      value={f.value as string || ''}
                      onValueChange={f.onChange}
                      disabled={!isEditable}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select condition" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {CONDITION_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
            ))}

            <FormField
              control={form.control}
              name="hasServiceHistory"
              render={({ field }) => (
                <FormItem className="flex items-center gap-2">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={!isEditable}
                    />
                  </FormControl>
                  <FormLabel className="!mt-0">Has service history</FormLabel>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="hasDamage"
              render={({ field }) => (
                <FormItem className="flex items-center gap-2">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={!isEditable}
                    />
                  </FormControl>
                  <FormLabel className="!mt-0">Has damage</FormLabel>
                </FormItem>
              )}
            />

            {hasDamage && (
              <FormField
                control={form.control}
                name="damageDescription"
                render={({ field }) => (
                  <FormItem className="col-span-2">
                    <FormLabel>Damage Description *</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Describe any damage, dents, scratches..."
                        {...field}
                        value={field.value || ''}
                        disabled={!isEditable}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </CardContent>
        </Card>

        {/* Valuation */}
        <Card>
          <CardHeader>
            <CardTitle>Valuation</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-4">
            <FormField
              control={form.control}
              name="marketValue"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Market Value</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      {...field}
                      value={field.value || ''}
                      onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}
                      disabled={!isEditable}
                    />
                  </FormControl>
                  <FormDescription>Estimated market value</FormDescription>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="offeredValue"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Offered Value</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      {...field}
                      value={field.value || ''}
                      onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}
                      disabled={!isEditable}
                    />
                  </FormControl>
                  <FormDescription>Our offer to customer</FormDescription>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="acceptedValue"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Accepted Value</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      {...field}
                      value={field.value || ''}
                      onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}
                      disabled={tradeIn.status !== 'APPROVED'}
                    />
                  </FormControl>
                  <FormDescription>Final agreed value</FormDescription>
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        {/* Notes */}
        <Card>
          <CardHeader>
            <CardTitle>Appraisal Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <FormField
              control={form.control}
              name="appraisalNotes"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Textarea
                      placeholder="Internal notes about the appraisal..."
                      {...field}
                      value={field.value || ''}
                      disabled={!isEditable}
                      rows={4}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        {/* Actions */}
        {isEditable && (
          <div className="flex justify-end gap-2">
            <Button type="submit" variant="outline">
              Save Draft
            </Button>
            {tradeIn.status === 'PENDING' && (
              <Button type="button" onClick={handleCompleteAppraisal}>
                Complete Appraisal
              </Button>
            )}
            {tradeIn.status === 'APPRAISED' && (
              <Button type="button" onClick={handleRequestApproval}>
                Request Approval
              </Button>
            )}
          </div>
        )}
      </form>
    </Form>
  );
}
```

**Verification:** Appraisal form saves data and handles workflow transitions

### Task 7: Register Routes

**File:** `frontend/src/routes/index.tsx` (or appropriate router file)

**Action:** Add trade-in routes:

```typescript
import { TradeInsPage } from '@/pages/automotive/TradeInsPage';
import { TradeInDetailPage } from '@/pages/automotive/TradeInDetailPage';
import { TradeInCreatePage } from '@/pages/automotive/TradeInCreatePage';

// In routes array:
{
  path: '/automotive/trade-ins',
  element: <TradeInsPage />,
},
{
  path: '/automotive/trade-ins/new',
  element: <TradeInCreatePage />,
},
{
  path: '/automotive/trade-ins/:id',
  element: <TradeInDetailPage />,
},
```

**Verification:** Routes accessible in browser

### Task 8: Add Navigation Link

**File:** `frontend/src/components/layout/Sidebar.tsx` (or navigation component)

**Action:** Add Trade-Ins link under automotive section:

```typescript
// In automotive nav items:
{
  label: 'Trade-Ins',
  href: '/automotive/trade-ins',
  icon: <Car className="h-4 w-4" />,
},
```

**Verification:** Navigation link appears and works

## Dependencies

- Plan 03-02 (TradeIn API)
- Plan 03-03 (Approval workflow)
- Plan 03-04 (Conversion)
- Plan 03-05 (Media)
- Existing components: VehicleListPage, VehicleForm, MediaGallery patterns

## Estimated Tasks: 8
