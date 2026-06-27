# Plan 01-04: Frontend Branch Management Pages

> ⚠️ **DEPRECATED PATTERNS IN THIS PLAN**
>
> This plan was written before API patterns were standardized. Some code examples
> are INCORRECT and have been fixed in production.
>
> **BEFORE implementing:** Read `.planning/automotive/API_PATTERNS.md` first.
>
> **Known issues in this plan:**
> - Hook examples may show `return response.data` without transformation
> - Correct pattern: Define response interface and transform `meta` → `pagination`
> - Single-item hooks must access `response.data.data.X` not `response.data.X`
>
> See Phase 02.3 for corrected patterns.

## Objective

Create the frontend UI for managing branches and staff assignments, including list page, detail page, forms, and branch selector for users with multiple branches.

## Requirements Addressed

- **AUTO-01.3**: Branch list page - Frontend page listing all branches with status
- **AUTO-01.4**: Branch detail page - View/edit branch information
- **AUTO-02.6**: Staff list on branch detail - Show all staff assigned to branch
- **AUTO-02.7**: Branch selector in UI - Users with multiple branches can switch context

## Dependencies

- **01-02**: Branch API must exist
- **01-03**: BranchStaff API must exist

## Tasks

### 1. Create Branch Types
**File:** `frontend/src/types/branch.ts`

```typescript
export interface Branch {
  id: string;
  tenantId: string;
  name: string;
  code: string;
  description: string | null;
  address: string | null;
  city: string | null;
  province: string | null;
  postalCode: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  email: string | null;
  brands: string[];
  businessHours: Record<string, unknown>;
  timezone: string | null;
  managerId: string | null;
  manager: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  isActive: boolean;
  isHeadquarters: boolean;
  settings: Record<string, unknown>;
  staffCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface BranchStaff {
  id: string;
  branchId: string;
  userId: string;
  isPrimary: boolean;
  branchRole: string | null;
  startDate: string;
  endDate: string | null;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    avatar: string | null;
  };
}

export interface UserBranch {
  id: string;
  branchId: string;
  isPrimary: boolean;
  branchRole: string | null;
  branch: {
    id: string;
    name: string;
    code: string;
    city: string | null;
    isActive: boolean;
  };
}

export interface CreateBranchInput {
  name: string;
  code: string;
  description?: string | null;
  address?: string | null;
  city?: string | null;
  province?: string | null;
  postalCode?: string | null;
  country?: string;
  phone?: string | null;
  email?: string | null;
  brands?: string[];
  managerId?: string | null;
  isActive?: boolean;
  isHeadquarters?: boolean;
}

export interface UpdateBranchInput extends Partial<CreateBranchInput> {}

export interface BranchListParams {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  city?: string;
  sortBy?: 'name' | 'code' | 'city' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}
```

**Acceptance:** Types compile correctly

---

### 2. Create Branch API Hooks
**File:** `frontend/src/hooks/api/useBranches.ts`

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { Branch, BranchStaff, UserBranch, CreateBranchInput, UpdateBranchInput, BranchListParams } from '@/types/branch';
import type { PaginatedResponse } from '@/types/api';

// Query keys
export const branchKeys = {
  all: ['branches'] as const,
  lists: () => [...branchKeys.all, 'list'] as const,
  list: (params: BranchListParams) => [...branchKeys.lists(), params] as const,
  details: () => [...branchKeys.all, 'detail'] as const,
  detail: (id: string) => [...branchKeys.details(), id] as const,
  staff: (branchId: string) => [...branchKeys.detail(branchId), 'staff'] as const,
};

export const userBranchKeys = {
  all: ['userBranches'] as const,
  user: (userId: string) => [...userBranchKeys.all, userId] as const,
};

// List branches
export function useBranches(params: BranchListParams = {}) {
  return useQuery({
    queryKey: branchKeys.list(params),
    queryFn: async () => {
      const response = await api.get<PaginatedResponse<Branch>>('/automotive/branches', { params });
      return response.data;
    },
  });
}

// Get single branch
export function useBranch(id: string) {
  return useQuery({
    queryKey: branchKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<{ branch: Branch }>(`/automotive/branches/${id}`);
      return response.data.branch;
    },
    enabled: !!id,
  });
}

// Create branch
export function useCreateBranch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateBranchInput) => {
      const response = await api.post<{ branch: Branch }>('/automotive/branches', data);
      return response.data.branch;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: branchKeys.lists() });
    },
  });
}

// Update branch
export function useUpdateBranch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateBranchInput }) => {
      const response = await api.patch<{ branch: Branch }>(`/automotive/branches/${id}`, data);
      return response.data.branch;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: branchKeys.lists() });
      queryClient.invalidateQueries({ queryKey: branchKeys.detail(data.id) });
    },
  });
}

// Delete branch
export function useDeleteBranch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/automotive/branches/${id}`);
      return id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: branchKeys.lists() });
    },
  });
}

// Get branch staff
export function useBranchStaff(branchId: string, params: { page?: number; limit?: number } = {}) {
  return useQuery({
    queryKey: branchKeys.staff(branchId),
    queryFn: async () => {
      const response = await api.get<PaginatedResponse<BranchStaff>>(`/automotive/branches/${branchId}/staff`, { params });
      return response.data;
    },
    enabled: !!branchId,
  });
}

// Assign user to branch
export function useAssignBranchStaff() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ branchId, userId, isPrimary, branchRole }: { branchId: string; userId: string; isPrimary?: boolean; branchRole?: string }) => {
      const response = await api.post<{ staff: BranchStaff }>(`/automotive/branches/${branchId}/staff`, { userId, isPrimary, branchRole });
      return response.data.staff;
    },
    onSuccess: (_, { branchId }) => {
      queryClient.invalidateQueries({ queryKey: branchKeys.staff(branchId) });
      queryClient.invalidateQueries({ queryKey: branchKeys.detail(branchId) });
    },
  });
}

// Remove user from branch
export function useRemoveBranchStaff() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ branchId, userId }: { branchId: string; userId: string }) => {
      await api.delete(`/automotive/branches/${branchId}/staff/${userId}`);
      return { branchId, userId };
    },
    onSuccess: (_, { branchId }) => {
      queryClient.invalidateQueries({ queryKey: branchKeys.staff(branchId) });
      queryClient.invalidateQueries({ queryKey: branchKeys.detail(branchId) });
    },
  });
}

// Get current user's branches
export function useUserBranches(userId: string) {
  return useQuery({
    queryKey: userBranchKeys.user(userId),
    queryFn: async () => {
      const response = await api.get<{ branches: UserBranch[] }>(`/automotive/users/${userId}/branches`);
      return response.data.branches;
    },
    enabled: !!userId,
  });
}

// Set primary branch
export function useSetPrimaryBranch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, branchId }: { userId: string; branchId: string }) => {
      await api.post(`/automotive/users/${userId}/branches/${branchId}/primary`);
      return { userId, branchId };
    },
    onSuccess: (_, { userId }) => {
      queryClient.invalidateQueries({ queryKey: userBranchKeys.user(userId) });
    },
  });
}
```

**Acceptance:** All hooks work with API

---

### 3. Create Branch Context (for active branch)
**File:** `frontend/src/contexts/BranchContext.tsx`

```typescript
import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useUserBranches } from '@/hooks/api/useBranches';
import type { UserBranch } from '@/types/branch';

interface BranchContextValue {
  branches: UserBranch[];
  activeBranch: UserBranch | null;
  setActiveBranch: (branchId: string) => void;
  isLoading: boolean;
  isCorporateUser: boolean; // User with no branch assignments (corporate)
}

const BranchContext = createContext<BranchContextValue | undefined>(undefined);

export function BranchProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { data: branches = [], isLoading } = useUserBranches(user?.id || '');
  const [activeBranchId, setActiveBranchId] = useState<string | null>(() => {
    return localStorage.getItem('activeBranchId');
  });

  const activeBranch = branches.find(b => b.branchId === activeBranchId)
    || branches.find(b => b.isPrimary)
    || branches[0]
    || null;

  const isCorporateUser = !isLoading && branches.length === 0;

  const setActiveBranch = (branchId: string) => {
    setActiveBranchId(branchId);
    localStorage.setItem('activeBranchId', branchId);
  };

  // Set initial active branch
  useEffect(() => {
    if (!activeBranchId && activeBranch) {
      setActiveBranchId(activeBranch.branchId);
    }
  }, [activeBranchId, activeBranch]);

  return (
    <BranchContext.Provider value={{
      branches,
      activeBranch,
      setActiveBranch,
      isLoading,
      isCorporateUser,
    }}>
      {children}
    </BranchContext.Provider>
  );
}

export function useBranchContext() {
  const context = useContext(BranchContext);
  if (!context) {
    throw new Error('useBranchContext must be used within BranchProvider');
  }
  return context;
}
```

**Acceptance:** Context provides active branch state

---

### 4. Create Branch Selector Component
**File:** `frontend/src/components/branches/BranchSelector.tsx`

```typescript
import { Check, ChevronsUpDown, Building2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import { useBranchContext } from '@/contexts/BranchContext';
import { useState } from 'react';

export function BranchSelector() {
  const { branches, activeBranch, setActiveBranch, isCorporateUser } = useBranchContext();
  const [open, setOpen] = useState(false);

  // Corporate users don't need branch selector
  if (isCorporateUser) {
    return (
      <Badge variant="outline" className="gap-1">
        <Building2 className="h-3 w-3" />
        Corporate
      </Badge>
    );
  }

  // Single branch users show static badge
  if (branches.length === 1 && activeBranch) {
    return (
      <Badge variant="outline" className="gap-1">
        <Building2 className="h-3 w-3" />
        {activeBranch.branch.name}
      </Badge>
    );
  }

  // Multi-branch users get selector
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-[200px] justify-between"
        >
          <Building2 className="h-4 w-4 mr-2 shrink-0" />
          {activeBranch ? activeBranch.branch.name : 'Select branch...'}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[200px] p-0">
        <Command>
          <CommandInput placeholder="Search branches..." />
          <CommandEmpty>No branch found.</CommandEmpty>
          <CommandGroup>
            {branches.map((branch) => (
              <CommandItem
                key={branch.branchId}
                value={branch.branch.name}
                onSelect={() => {
                  setActiveBranch(branch.branchId);
                  setOpen(false);
                }}
              >
                <Check
                  className={cn(
                    'mr-2 h-4 w-4',
                    activeBranch?.branchId === branch.branchId ? 'opacity-100' : 'opacity-0'
                  )}
                />
                <div className="flex flex-col">
                  <span>{branch.branch.name}</span>
                  {branch.isPrimary && (
                    <span className="text-xs text-muted-foreground">Primary</span>
                  )}
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
```

**Acceptance:** Selector allows branch switching

---

### 5. Create Branch List Page
**File:** `frontend/src/pages/Branches.tsx`

```typescript
import { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Plus, Search, Building2, MapPin, Users, MoreHorizontal, Edit, Trash2 } from 'lucide-react';
import { PageContainer } from '@/components/ui/page-container';
import { PageTitle } from '@/components/ui/page-title';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { PageLoader } from '@/components/ui/page-loader';
import { Pagination } from '@/components/ui/pagination';
import { useBranches, useDeleteBranch } from '@/hooks/api/useBranches';
import { CreateBranchDialog } from '@/components/branches/CreateBranchDialog';
import { EditBranchDialog } from '@/components/branches/EditBranchDialog';
import { toast } from 'sonner';
import type { Branch } from '@/types/branch';

export default function Branches() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editBranch, setEditBranch] = useState<Branch | null>(null);

  const page = parseInt(searchParams.get('page') || '1');
  const limit = parseInt(searchParams.get('limit') || '20');

  const { data, isLoading } = useBranches({ page, limit, search: searchParams.get('search') || undefined });
  const deleteMutation = useDeleteBranch();

  const branches = data?.data || [];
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

  const handleDelete = async (branch: Branch) => {
    if (!confirm(`Are you sure you want to delete "${branch.name}"?`)) return;

    try {
      await deleteMutation.mutateAsync(branch.id);
      toast.success('Branch deleted');
    } catch (error) {
      toast.error('Failed to delete branch');
    }
  };

  if (isLoading) {
    return <PageLoader />;
  }

  return (
    <PageContainer>
      <PageTitle
        title="Branches"
        description="Manage dealership locations"
        actions={
          <Button onClick={() => setCreateDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Branch
          </Button>
        }
      />

      {/* Search */}
      <div className="flex gap-2 mb-6">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search branches..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            className="pl-10"
          />
        </div>
        <Button variant="secondary" onClick={handleSearch}>
          Search
        </Button>
      </div>

      {/* Table */}
      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Branch</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Manager</TableHead>
              <TableHead>Staff</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {branches.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  No branches found. Create your first branch to get started.
                </TableCell>
              </TableRow>
            ) : (
              branches.map((branch) => (
                <TableRow key={branch.id}>
                  <TableCell>
                    <Link to={`/branches/${branch.id}`} className="flex items-center gap-2 hover:underline">
                      <Building2 className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <div className="font-medium">{branch.name}</div>
                        <div className="text-sm text-muted-foreground">{branch.code}</div>
                      </div>
                      {branch.isHeadquarters && (
                        <Badge variant="secondary" className="ml-2">HQ</Badge>
                      )}
                    </Link>
                  </TableCell>
                  <TableCell>
                    {branch.city && (
                      <div className="flex items-center gap-1 text-sm">
                        <MapPin className="h-3 w-3" />
                        {branch.city}{branch.province && `, ${branch.province}`}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    {branch.manager ? (
                      `${branch.manager.firstName} ${branch.manager.lastName}`
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Users className="h-4 w-4 text-muted-foreground" />
                      {branch.staffCount ?? 0}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={branch.isActive ? 'success' : 'secondary'}>
                      {branch.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setEditBranch(branch)}>
                          <Edit className="h-4 w-4 mr-2" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleDelete(branch)}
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

      {/* Dialogs */}
      <CreateBranchDialog open={createDialogOpen} onOpenChange={setCreateDialogOpen} />
      {editBranch && (
        <EditBranchDialog
          branch={editBranch}
          open={!!editBranch}
          onOpenChange={(open) => !open && setEditBranch(null)}
        />
      )}
    </PageContainer>
  );
}
```

**Acceptance:** Branch list page renders with search, pagination

---

### 6. Create Branch Form Dialog
**File:** `frontend/src/components/branches/CreateBranchDialog.tsx`

```typescript
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { useCreateBranch } from '@/hooks/api/useBranches';
import { toast } from 'sonner';
import type { CreateBranchInput } from '@/types/branch';

interface CreateBranchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateBranchDialog({ open, onOpenChange }: CreateBranchDialogProps) {
  const createMutation = useCreateBranch();
  const [formData, setFormData] = useState<CreateBranchInput>({
    name: '',
    code: '',
    description: '',
    address: '',
    city: '',
    province: '',
    postalCode: '',
    phone: '',
    email: '',
    isActive: true,
    isHeadquarters: false,
  });

  const handleChange = (field: keyof CreateBranchInput, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      await createMutation.mutateAsync(formData);
      toast.success('Branch created successfully');
      onOpenChange(false);
      setFormData({ name: '', code: '', isActive: true, isHeadquarters: false });
    } catch (error) {
      toast.error('Failed to create branch');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Create Branch</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                placeholder="Johannesburg North"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="code">Code *</Label>
              <Input
                id="code"
                value={formData.code}
                onChange={(e) => handleChange('code', e.target.value.toUpperCase())}
                placeholder="JHB-N"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description || ''}
              onChange={(e) => handleChange('description', e.target.value)}
              placeholder="Branch description..."
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="address">Address</Label>
            <Input
              id="address"
              value={formData.address || ''}
              onChange={(e) => handleChange('address', e.target.value)}
              placeholder="123 Main Street"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="city">City</Label>
              <Input
                id="city"
                value={formData.city || ''}
                onChange={(e) => handleChange('city', e.target.value)}
                placeholder="Johannesburg"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="province">Province</Label>
              <Input
                id="province"
                value={formData.province || ''}
                onChange={(e) => handleChange('province', e.target.value)}
                placeholder="Gauteng"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                value={formData.phone || ''}
                onChange={(e) => handleChange('phone', e.target.value)}
                placeholder="+27 11 123 4567"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email || ''}
                onChange={(e) => handleChange('email', e.target.value)}
                placeholder="branch@example.com"
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Switch
                id="isActive"
                checked={formData.isActive}
                onCheckedChange={(checked) => handleChange('isActive', checked)}
              />
              <Label htmlFor="isActive">Active</Label>
            </div>
            <div className="flex items-center space-x-2">
              <Switch
                id="isHeadquarters"
                checked={formData.isHeadquarters}
                onCheckedChange={(checked) => handleChange('isHeadquarters', checked)}
              />
              <Label htmlFor="isHeadquarters">Headquarters</Label>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Create Branch
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
```

**Acceptance:** Form creates branches correctly

---

### 7. Create Edit Branch Dialog
**File:** `frontend/src/components/branches/EditBranchDialog.tsx`

Similar to CreateBranchDialog but:
- Pre-populated with existing branch data
- Uses `useUpdateBranch` mutation
- Title says "Edit Branch"

**Acceptance:** Form updates branches correctly

---

### 8. Create Branch Detail Page
**File:** `frontend/src/pages/BranchDetail.tsx`

Page sections:
- Header with branch name, code, status badges
- Branch info card (address, contact, hours)
- Staff list with add/remove functionality
- Manager assignment
- Edit/Delete actions

**Acceptance:** Detail page shows all branch info and staff

---

### 9. Create Staff Management Components
**Files:**
- `frontend/src/components/branches/BranchStaffList.tsx`
- `frontend/src/components/branches/AddStaffDialog.tsx`

Features:
- List staff with avatar, name, email, role
- Add user to branch (user picker)
- Remove user from branch
- Set primary branch for user

**Acceptance:** Staff can be added/removed from branches

---

### 10. Add Branch Selector to Layout
**File:** `frontend/src/components/layout/AppLayout.tsx` (or similar)

Add BranchSelector component to header for multi-branch users.

**Acceptance:** Branch selector visible for multi-branch users

---

### 11. Add Routes to App
**File:** `frontend/src/App.tsx`

```typescript
// Add imports
const Branches = lazy(() => import('@/pages/Branches'));
const BranchDetail = lazy(() => import('@/pages/BranchDetail'));

// Add routes (inside protected routes)
<Route path="branches" element={<Branches />} />
<Route path="branches/:id" element={<BranchDetail />} />
```

**Acceptance:** Routes work correctly

---

### 12. Add Branch Provider to App
**File:** `frontend/src/App.tsx`

Wrap relevant routes with BranchProvider:
```typescript
<BranchProvider>
  {/* Automotive routes */}
</BranchProvider>
```

**Acceptance:** Branch context available to components

---

### 13. Add Navigation Link
**File:** `frontend/src/components/layout/Sidebar.tsx` (or similar)

Add "Branches" link to navigation under Settings or as main nav item.

**Acceptance:** Branches accessible from navigation

---

### 14. Write Component Tests
**Files:**
- `frontend/src/components/branches/__tests__/BranchSelector.test.tsx`
- `frontend/src/pages/__tests__/Branches.test.tsx`

Test cases:
- BranchSelector renders correctly
- BranchSelector allows branch switching
- Branches page renders list
- Create dialog works
- Edit dialog works

**Acceptance:** Component tests pass

---

## Files Created/Modified

| File | Action | Purpose |
|------|--------|---------|
| `frontend/src/types/branch.ts` | Create | Type definitions |
| `frontend/src/hooks/api/useBranches.ts` | Create | API hooks |
| `frontend/src/contexts/BranchContext.tsx` | Create | Branch state context |
| `frontend/src/components/branches/BranchSelector.tsx` | Create | Branch switcher |
| `frontend/src/components/branches/CreateBranchDialog.tsx` | Create | Create form |
| `frontend/src/components/branches/EditBranchDialog.tsx` | Create | Edit form |
| `frontend/src/components/branches/BranchStaffList.tsx` | Create | Staff list |
| `frontend/src/components/branches/AddStaffDialog.tsx` | Create | Add staff form |
| `frontend/src/components/branches/index.ts` | Create | Exports |
| `frontend/src/pages/Branches.tsx` | Create | List page |
| `frontend/src/pages/BranchDetail.tsx` | Create | Detail page |
| `frontend/src/App.tsx` | Modify | Add routes |
| `frontend/src/components/layout/...` | Modify | Add navigation |

## Verification

```bash
# Run frontend tests
npm test

# Manual testing
1. Navigate to /branches
2. Create a new branch
3. Edit the branch
4. View branch detail
5. Add staff to branch
6. Remove staff from branch
7. Test branch selector (multi-branch user)
```

## Definition of Done

- [ ] All 14 tasks completed
- [ ] Branch list page works
- [ ] Branch detail page works
- [ ] Create/Edit forms work
- [ ] Staff management works
- [ ] Branch selector works
- [ ] Routes configured
- [ ] Navigation added
- [ ] Component tests pass

---

*Plan: 01-04*
*Phase: 1 - Foundation & Branch Management*
*Depends on: 01-02, 01-03*
*Estimated tasks: 14*
