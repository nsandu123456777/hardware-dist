# Plan: 04-06 Deal UI Enhancements

**Phase:** 4 - Enhanced Deals
**Sequence:** 6 of 6
**Estimated Tasks:** 7
**Risk Level:** Low (UI additions, no data changes)

---

## Goal

Add vehicle and trade-in display to deal pages and Kanban board. All UI additions are conditional on automotive feature being enabled, ensuring zero impact on non-automotive tenants.

---

## Prerequisites

- Plans 04-01 through 04-05 complete
- Deal has vehicleId, vehicle relation, tradeIns array
- Vehicle link/unlink endpoints exist
- TradeIn link/unlink endpoints exist
- useAutomotiveEnabled hook exists

---

## Context

### Deal Response (after Plans 04-01 through 04-03)
```typescript
interface Deal {
  // ... existing fields ...
  vehicleId: string | null;
  branchId: string | null;
  vehicle?: {
    id: string;
    stockNumber: string;
    make: string;
    model: string;
    year: number;
    listPrice: number;
  };
  branch?: {
    id: string;
    name: string;
    code: string;
  };
  tradeIns: DealTradeIn[];
  tradeInTotal: number;
  netDealValue: number;
}
```

---

## Tasks

### Task 1: Create VehiclePicker component

**File:** `frontend/src/components/deals/VehiclePicker.tsx` (NEW)

```typescript
import { useState } from 'react';
import { Search, Car, Check } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/utils/format';
import { useVehicles } from '@/hooks/api/useVehicles';
import { cn } from '@/utils/cn';

interface VehiclePickerProps {
  selectedVehicleId?: string | null;
  onSelect: (vehicleId: string | null) => void;
  excludeDealId?: string;
  disabled?: boolean;
}

export function VehiclePicker({
  selectedVehicleId,
  onSelect,
  excludeDealId,
  disabled,
}: VehiclePickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const { data: vehiclesData, isLoading } = useVehicles({
    search: search || undefined,
    status: ['IN_STOCK', 'IN_TRANSIT', 'RESERVED'],
    limit: 20,
  });

  const vehicles = vehiclesData?.data || [];

  const handleSelect = (vehicleId: string) => {
    onSelect(vehicleId);
    setOpen(false);
    setSearch('');
  };

  const handleClear = () => {
    onSelect(null);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="justify-start"
          disabled={disabled}
        >
          <Car className="mr-2 h-4 w-4" />
          {selectedVehicleId ? 'Change Vehicle' : 'Select Vehicle'}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Select Vehicle</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by stock #, make, model..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>

          <ScrollArea className="h-[300px]">
            {isLoading ? (
              <div className="text-center py-4 text-muted-foreground">
                Loading vehicles...
              </div>
            ) : vehicles.length === 0 ? (
              <div className="text-center py-4 text-muted-foreground">
                No available vehicles found
              </div>
            ) : (
              <div className="space-y-2">
                {vehicles.map((vehicle) => (
                  <button
                    key={vehicle.id}
                    onClick={() => handleSelect(vehicle.id)}
                    className={cn(
                      'w-full p-3 rounded-lg border text-left transition-colors',
                      'hover:bg-accent hover:border-accent-foreground/20',
                      selectedVehicleId === vehicle.id && 'border-primary bg-primary/5'
                    )}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-medium">
                          {vehicle.year} {vehicle.make} {vehicle.model}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          Stock: {vehicle.stockNumber}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">
                          {formatCurrency(vehicle.listPrice)}
                        </div>
                        <Badge
                          variant={vehicle.status === 'IN_STOCK' ? 'default' : 'secondary'}
                          className="text-xs"
                        >
                          {vehicle.status.replace('_', ' ')}
                        </Badge>
                      </div>
                    </div>
                    {selectedVehicleId === vehicle.id && (
                      <Check className="absolute right-3 top-3 h-4 w-4 text-primary" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </ScrollArea>

          {selectedVehicleId && (
            <Button variant="outline" onClick={handleClear} className="w-full">
              Clear Selection
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
```

**Verification:**
- [ ] Component renders correctly
- [ ] Search filters vehicles
- [ ] Selection callback works
- [ ] Clear selection works

---

### Task 2: Create TradeInPicker component

**File:** `frontend/src/components/deals/TradeInPicker.tsx` (NEW)

```typescript
import { useState } from 'react';
import { Search, PlusCircle, Check, Car } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/utils/format';
import { useAvailableTradeIns } from '@/hooks/api/useTradeIns';
import { cn } from '@/utils/cn';

interface TradeInPickerProps {
  dealId: string;
  linkedTradeInIds: string[];
  onLink: (tradeInId: string) => void;
  disabled?: boolean;
  contactId?: string;
}

export function TradeInPicker({
  dealId,
  linkedTradeInIds,
  onLink,
  disabled,
  contactId,
}: TradeInPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const { data: tradeIns, isLoading } = useAvailableTradeIns({
    search: search || undefined,
    contactId,
    excludeDealId: dealId,
    enabled: open,
  });

  const handleLink = (tradeInId: string) => {
    onLink(tradeInId);
    setOpen(false);
    setSearch('');
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          disabled={disabled}
        >
          <PlusCircle className="mr-2 h-4 w-4" />
          Add Trade-In
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Add Trade-In</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by VIN, registration, make..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>

          <ScrollArea className="h-[300px]">
            {isLoading ? (
              <div className="text-center py-4 text-muted-foreground">
                Loading trade-ins...
              </div>
            ) : !tradeIns?.length ? (
              <div className="text-center py-4 text-muted-foreground">
                No available trade-ins found
              </div>
            ) : (
              <div className="space-y-2">
                {tradeIns.map((tradeIn) => {
                  const isLinked = linkedTradeInIds.includes(tradeIn.id);
                  return (
                    <button
                      key={tradeIn.id}
                      onClick={() => !isLinked && handleLink(tradeIn.id)}
                      disabled={isLinked}
                      className={cn(
                        'w-full p-3 rounded-lg border text-left transition-colors',
                        'hover:bg-accent hover:border-accent-foreground/20',
                        isLinked && 'opacity-50 cursor-not-allowed'
                      )}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-medium">
                            {tradeIn.year} {tradeIn.make} {tradeIn.model}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {tradeIn.registrationNo || tradeIn.vin || 'No VIN/Reg'}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold">
                            {formatCurrency(tradeIn.acceptedValue || tradeIn.offeredValue || 0)}
                          </div>
                          <Badge variant="outline" className="text-xs">
                            {tradeIn.status}
                          </Badge>
                        </div>
                      </div>
                      {isLinked && (
                        <Badge className="mt-2">Already linked</Badge>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  );
}
```

**Verification:**
- [ ] Component renders correctly
- [ ] Search filters trade-ins
- [ ] Link callback works
- [ ] Already linked trade-ins are disabled

---

### Task 3: Create DealVehicleCard component

**File:** `frontend/src/components/deals/DealVehicleCard.tsx` (NEW)

```typescript
import { Link } from 'react-router-dom';
import { Car, ExternalLink, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/utils/format';
import { VehiclePicker } from './VehiclePicker';
import { useLinkVehicle, useUnlinkVehicle } from '@/hooks/api/useDeals';
import { toast } from 'sonner';

interface DealVehicleCardProps {
  dealId: string;
  vehicle?: {
    id: string;
    stockNumber: string;
    make: string;
    model: string;
    year: number;
    listPrice: number;
  };
  isWon?: boolean;
  isLost?: boolean;
}

export function DealVehicleCard({ dealId, vehicle, isWon, isLost }: DealVehicleCardProps) {
  const linkVehicle = useLinkVehicle();
  const unlinkVehicle = useUnlinkVehicle();

  const isClosed = isWon || isLost;

  const handleLink = async (vehicleId: string | null) => {
    if (!vehicleId) {
      // Unlink
      try {
        await unlinkVehicle.mutateAsync(dealId);
        toast.success('Vehicle removed from deal');
      } catch (error: any) {
        toast.error(error.response?.data?.message || 'Failed to remove vehicle');
      }
    } else {
      // Link
      try {
        await linkVehicle.mutateAsync({ dealId, vehicleId });
        toast.success('Vehicle added to deal');
      } catch (error: any) {
        toast.error(error.response?.data?.message || 'Failed to add vehicle');
      }
    }
  };

  const handleRemove = async () => {
    try {
      await unlinkVehicle.mutateAsync(dealId);
      toast.success('Vehicle removed from deal');
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to remove vehicle');
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Car className="h-4 w-4" />
            Vehicle
          </CardTitle>
          {!isClosed && (
            <VehiclePicker
              selectedVehicleId={vehicle?.id}
              onSelect={handleLink}
              excludeDealId={dealId}
              disabled={linkVehicle.isPending || unlinkVehicle.isPending}
            />
          )}
        </div>
      </CardHeader>
      <CardContent>
        {vehicle ? (
          <div className="space-y-3">
            <div className="flex justify-between items-start">
              <div>
                <p className="font-semibold">
                  {vehicle.year} {vehicle.make} {vehicle.model}
                </p>
                <p className="text-sm text-muted-foreground">
                  Stock: {vehicle.stockNumber}
                </p>
              </div>
              <div className="text-right">
                <p className="font-bold text-lg">
                  {formatCurrency(vehicle.listPrice)}
                </p>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t">
              <Button variant="ghost" size="sm" asChild>
                <Link to={`/vehicles/${vehicle.id}`}>
                  <ExternalLink className="mr-2 h-3 w-3" />
                  View Details
                </Link>
              </Button>
              {!isClosed && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleRemove}
                  disabled={unlinkVehicle.isPending}
                >
                  <X className="mr-2 h-3 w-3" />
                  Remove
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="text-center py-4 text-muted-foreground">
            <Car className="mx-auto h-8 w-8 mb-2 opacity-50" />
            <p>No vehicle linked</p>
            <p className="text-sm">Click &quot;Select Vehicle&quot; to add one</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
```

**Verification:**
- [ ] Shows vehicle info when linked
- [ ] Shows empty state when not linked
- [ ] Link/unlink buttons work
- [ ] Disabled for closed deals

---

### Task 4: Create DealTradeInSection component

**File:** `frontend/src/components/deals/DealTradeInSection.tsx` (NEW)

```typescript
import { Link } from 'react-router-dom';
import { Car, Trash2, ExternalLink, ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/utils/format';
import { TradeInPicker } from './TradeInPicker';
import { useLinkTradeIn, useUnlinkTradeIn } from '@/hooks/api/useDeals';
import { toast } from 'sonner';
import type { DealTradeIn } from '@/types/api';

interface DealTradeInSectionProps {
  dealId: string;
  tradeIns: DealTradeIn[];
  tradeInTotal: number;
  netDealValue: number;
  dealValue: number;
  contactId?: string;
  isWon?: boolean;
  isLost?: boolean;
}

export function DealTradeInSection({
  dealId,
  tradeIns,
  tradeInTotal,
  netDealValue,
  dealValue,
  contactId,
  isWon,
  isLost,
}: DealTradeInSectionProps) {
  const linkTradeIn = useLinkTradeIn();
  const unlinkTradeIn = useUnlinkTradeIn();

  const isClosed = isWon || isLost;

  const handleLink = async (tradeInId: string) => {
    try {
      await linkTradeIn.mutateAsync({ dealId, tradeInId });
      toast.success('Trade-in added to deal');
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to add trade-in');
    }
  };

  const handleUnlink = async (tradeInId: string) => {
    try {
      await unlinkTradeIn.mutateAsync({ dealId, tradeInId });
      toast.success('Trade-in removed from deal');
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to remove trade-in');
    }
  };

  const linkedIds = tradeIns.map(ti => ti.tradeInId);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <ArrowDownRight className="h-4 w-4" />
            Trade-Ins
            {tradeIns.length > 0 && (
              <Badge variant="secondary">{tradeIns.length}</Badge>
            )}
          </CardTitle>
          {!isClosed && (
            <TradeInPicker
              dealId={dealId}
              linkedTradeInIds={linkedIds}
              onLink={handleLink}
              contactId={contactId}
              disabled={linkTradeIn.isPending}
            />
          )}
        </div>
      </CardHeader>
      <CardContent>
        {tradeIns.length > 0 ? (
          <div className="space-y-4">
            {tradeIns.map((ti) => (
              <div
                key={ti.id}
                className="flex justify-between items-start p-3 rounded-lg bg-muted/50"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">
                      {ti.tradeIn.year} {ti.tradeIn.make} {ti.tradeIn.model}
                    </span>
                    {ti.isPrimary && (
                      <Badge variant="outline" className="text-xs">Primary</Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {ti.tradeIn.registrationNo || ti.tradeIn.vin || 'No VIN/Reg'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-green-600">
                    -{formatCurrency(ti.tradeIn.acceptedValue || ti.tradeIn.offeredValue || 0)}
                  </p>
                  <div className="flex gap-1 mt-1">
                    <Button variant="ghost" size="icon" asChild className="h-6 w-6">
                      <Link to={`/trade-ins/${ti.tradeInId}`}>
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </Button>
                    {!isClosed && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => handleUnlink(ti.tradeInId)}
                        disabled={unlinkTradeIn.isPending}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {/* Summary */}
            <div className="pt-3 border-t space-y-2">
              <div className="flex justify-between text-sm">
                <span>Vehicle Price</span>
                <span>{formatCurrency(dealValue)}</span>
              </div>
              <div className="flex justify-between text-sm text-green-600">
                <span>Trade-In Credit</span>
                <span>-{formatCurrency(tradeInTotal)}</span>
              </div>
              <div className="flex justify-between font-semibold text-lg pt-2 border-t">
                <span>Net Deal Value</span>
                <span>{formatCurrency(netDealValue)}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="text-center py-4 text-muted-foreground">
            <ArrowDownRight className="mx-auto h-8 w-8 mb-2 opacity-50" />
            <p>No trade-ins linked</p>
            <p className="text-sm">Click &quot;Add Trade-In&quot; to add one</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
```

**Verification:**
- [ ] Shows trade-in list when linked
- [ ] Shows empty state when none linked
- [ ] Summary calculations are correct
- [ ] Link/unlink buttons work

---

### Task 5: Update DealDetail page

**File:** `frontend/src/pages/DealDetail.tsx`

**Import new components:**
```typescript
import { useAutomotiveEnabled } from '@/hooks/useAutomotiveEnabled';
import { DealVehicleCard, DealTradeInSection } from '@/components/deals';
```

**Add automotive sections** (in the main content area):
```typescript
// After the main deal info section, before activities
{/* Automotive Sections - only for automotive tenants */}
{isAutomotive && (
  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-6">
    <DealVehicleCard
      dealId={deal.id}
      vehicle={deal.vehicle}
      isWon={deal.isWon}
      isLost={deal.isLost}
    />
    <DealTradeInSection
      dealId={deal.id}
      tradeIns={deal.tradeIns}
      tradeInTotal={deal.tradeInTotal}
      netDealValue={deal.netDealValue}
      dealValue={deal.value}
      contactId={deal.contactId}
      isWon={deal.isWon}
      isLost={deal.isLost}
    />
  </div>
)}
```

**Verification:**
- [ ] Vehicle card appears for automotive tenants
- [ ] Trade-in section appears for automotive tenants
- [ ] Both hidden for non-automotive tenants
- [ ] Layout is responsive

---

### Task 6: Add vehicle thumbnail to Kanban card

**File:** `frontend/src/components/deals/KanbanCard.tsx` (or wherever Kanban cards are defined)

**Import:**
```typescript
import { useAutomotiveEnabled } from '@/hooks/useAutomotiveEnabled';
```

**Add vehicle preview:**
```typescript
function KanbanCard({ deal }: { deal: Deal }) {
  const isAutomotive = useAutomotiveEnabled();

  return (
    <div className="p-3 bg-card rounded-lg border shadow-sm">
      {/* Vehicle thumbnail for automotive */}
      {isAutomotive && deal.vehicle && (
        <div className="mb-2 text-xs text-muted-foreground bg-muted/50 rounded px-2 py-1">
          <span className="font-medium">
            {deal.vehicle.year} {deal.vehicle.make} {deal.vehicle.model}
          </span>
          <span className="ml-2 opacity-75">
            #{deal.vehicle.stockNumber}
          </span>
        </div>
      )}

      {/* ... existing card content ... */}

      {/* Trade-in indicator */}
      {isAutomotive && deal.tradeIns?.length > 0 && (
        <div className="mt-2 text-xs text-green-600 flex items-center">
          <ArrowDownRight className="h-3 w-3 mr-1" />
          {deal.tradeIns.length} trade-in{deal.tradeIns.length > 1 ? 's' : ''}
        </div>
      )}
    </div>
  );
}
```

**Verification:**
- [ ] Vehicle info shows on Kanban card
- [ ] Trade-in indicator shows when trade-ins linked
- [ ] Hidden for non-automotive tenants
- [ ] Card layout is not broken

---

### Task 7: Export components and add index file

**File:** `frontend/src/components/deals/index.ts`

**Add exports:**
```typescript
// ... existing exports ...
export { VehiclePicker } from './VehiclePicker';
export { TradeInPicker } from './TradeInPicker';
export { DealVehicleCard } from './DealVehicleCard';
export { DealTradeInSection } from './DealTradeInSection';
```

**Verification:**
- [ ] All components export correctly
- [ ] No circular dependency errors
- [ ] TypeScript compiles

---

## Files Created/Modified

| File | Change |
|------|--------|
| `frontend/src/components/deals/VehiclePicker.tsx` | NEW |
| `frontend/src/components/deals/TradeInPicker.tsx` | NEW |
| `frontend/src/components/deals/DealVehicleCard.tsx` | NEW |
| `frontend/src/components/deals/DealTradeInSection.tsx` | NEW |
| `frontend/src/components/deals/index.ts` | Add exports |
| `frontend/src/pages/DealDetail.tsx` | Add vehicle/trade-in sections |
| `frontend/src/components/deals/KanbanCard.tsx` | Add vehicle/trade-in preview |

---

## Testing Checklist

**VehiclePicker:**
- [ ] Opens dialog
- [ ] Searches vehicles
- [ ] Shows vehicle status
- [ ] Selection triggers callback
- [ ] Clear selection works

**TradeInPicker:**
- [ ] Opens dialog
- [ ] Searches trade-ins
- [ ] Shows values
- [ ] Already-linked trade-ins disabled
- [ ] Selection triggers callback

**DealVehicleCard:**
- [ ] Shows vehicle when linked
- [ ] Shows empty state when not linked
- [ ] Link button works
- [ ] Remove button works
- [ ] Disabled for closed deals

**DealTradeInSection:**
- [ ] Shows trade-in list
- [ ] Shows value summary
- [ ] Add button works
- [ ] Remove button works
- [ ] Net value calculation correct

**DealDetail:**
- [ ] Vehicle card visible for automotive
- [ ] Trade-in section visible for automotive
- [ ] Both hidden for non-automotive
- [ ] Responsive layout

**Kanban:**
- [ ] Vehicle preview on cards
- [ ] Trade-in indicator on cards
- [ ] Hidden for non-automotive

---

## Rollback Plan

If issues occur:
1. Remove new component imports from DealDetail
2. Remove Kanban card modifications
3. Keep component files (they're unused if not imported)

---

## Non-Automotive Impact: NONE

All new UI is conditional on:
```typescript
const isAutomotive = useAutomotiveEnabled();

{isAutomotive && (
  // New automotive-specific UI
)}
```

Non-automotive tenants see exact same Deal pages as before.

---

*Plan created: 2026-01-22*
