# Plan 02-05: Vehicle Detail Page and Form

> ⚠️ **DEPRECATED PATTERNS IN THIS PLAN**
>
> This plan was written before API patterns were standardized. Some code examples
> are INCORRECT and have been fixed in production.
>
> **BEFORE implementing:** Read `.planning/automotive/API_PATTERNS.md` first.
>
> **Known issues in this plan:**
> - Single-item hook examples may show `return response.data.X` instead of `response.data.data.X`
> - Backend wraps all responses in `{ success, data: {...} }` - hooks must access `response.data.data.X`
>
> See Phase 02.3 for corrected patterns.

## Objective

Create the vehicle detail page for viewing/editing vehicle information, and the create vehicle form/dialog. Includes all vehicle fields organized into logical sections.

## Requirements Addressed

- **AUTO-05.5**: Vehicle detail page (full vehicle info with edit capability)
- **AUTO-05.6**: Create vehicle form (form with all fields, validation)

## Dependencies

- **02-02**: Vehicle API for CRUD operations
- **02-03**: Media API (referenced but media gallery is separate plan)
- **02-04**: Vehicle types and hooks

## Must Have (Observable Truths)

1. `/vehicles/:id` route renders vehicle detail page
2. All vehicle fields displayed in organized sections
3. Edit mode toggles inline editing
4. Create dialog has all required fields with validation
5. VIN field validates 17-character format
6. Branch selector shows available branches
7. Form saves successfully and shows toast

---

## Tasks

### Task 1: Create Vehicle Form Schema

**File:** `frontend/src/components/vehicles/vehicle-form-schema.ts`
**Action:** Create Zod schema for form validation

```typescript
import { z } from 'zod';

export const vehicleFormSchema = z.object({
  branchId: z.string().min(1, 'Branch is required'),
  vin: z.string()
    .max(17)
    .regex(/^[A-HJ-NPR-Z0-9]{17}$/, 'VIN must be 17 alphanumeric characters (excluding I, O, Q)')
    .optional()
    .nullable()
    .or(z.literal('')),
  registrationNo: z.string().max(20).optional().nullable(),
  make: z.string().min(1, 'Make is required').max(50),
  model: z.string().min(1, 'Model is required').max(50),
  variant: z.string().max(100).optional().nullable(),
  year: z.coerce.number()
    .int()
    .min(1900, 'Year must be 1900 or later')
    .max(new Date().getFullYear() + 2, 'Year cannot be more than 2 years in the future'),
  bodyType: z.string().max(50).optional().nullable(),
  engineSize: z.string().max(20).optional().nullable(),
  engineCode: z.string().max(20).optional().nullable(),
  fuelType: z.enum(['PETROL', 'DIESEL', 'HYBRID', 'ELECTRIC', 'PLUGIN_HYBRID', 'OTHER']).optional().nullable(),
  transmission: z.enum(['MANUAL', 'AUTOMATIC', 'CVT', 'DCT', 'OTHER']).optional().nullable(),
  drivetrain: z.enum(['FWD', 'RWD', 'AWD', 'FOUR_WD']).optional().nullable(),
  seats: z.coerce.number().int().min(1).max(50).optional().nullable(),
  doors: z.coerce.number().int().min(1).max(10).optional().nullable(),
  mileage: z.coerce.number().int().min(0).default(0),
  mileageUnit: z.enum(['km', 'mi']).default('km'),
  exteriorColor: z.string().max(50).optional().nullable(),
  interiorColor: z.string().max(50).optional().nullable(),
  costPrice: z.coerce.number().min(0).optional().nullable(),
  listPrice: z.coerce.number().min(0).optional().nullable(),
  salePrice: z.coerce.number().min(0).optional().nullable(),
  currency: z.string().length(3).default('ZAR'),
  status: z.enum(['IN_STOCK', 'RESERVED', 'SOLD', 'IN_TRANSIT', 'IN_WORKSHOP']).default('IN_STOCK'),
  condition: z.enum(['New', 'Used', 'Demo']).optional().nullable(),
  features: z.array(z.string()).default([]),
  description: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  purchaseDate: z.string().optional().nullable(),
  arrivalDate: z.string().optional().nullable(),
  source: z.string().max(50).optional().nullable(),
});

export type VehicleFormValues = z.infer<typeof vehicleFormSchema>;

export const FUEL_TYPE_OPTIONS = [
  { value: 'PETROL', label: 'Petrol' },
  { value: 'DIESEL', label: 'Diesel' },
  { value: 'HYBRID', label: 'Hybrid' },
  { value: 'ELECTRIC', label: 'Electric' },
  { value: 'PLUGIN_HYBRID', label: 'Plug-in Hybrid' },
  { value: 'OTHER', label: 'Other' },
];

export const TRANSMISSION_OPTIONS = [
  { value: 'MANUAL', label: 'Manual' },
  { value: 'AUTOMATIC', label: 'Automatic' },
  { value: 'CVT', label: 'CVT' },
  { value: 'DCT', label: 'DCT' },
  { value: 'OTHER', label: 'Other' },
];

export const DRIVETRAIN_OPTIONS = [
  { value: 'FWD', label: 'Front-Wheel Drive' },
  { value: 'RWD', label: 'Rear-Wheel Drive' },
  { value: 'AWD', label: 'All-Wheel Drive' },
  { value: 'FOUR_WD', label: '4x4' },
];

export const BODY_TYPE_OPTIONS = [
  'Sedan', 'SUV', 'Bakkie', 'Hatchback', 'Coupe', 'Convertible',
  'Wagon', 'Van', 'Crossover', 'MPV', 'Sports Car', 'Other'
];

export const SOURCE_OPTIONS = [
  'Trade-In', 'Auction', 'Purchase', 'Consignment', 'Transfer', 'Other'
];
```

**Verify:** Schema validates correctly
**Done:** Form validation schema with all fields

---

### Task 2: Create Vehicle Form Component

**File:** `frontend/src/components/vehicles/VehicleForm.tsx`
**Action:** Create reusable form component

```typescript
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useBranches } from '@/hooks/api/useBranches';
import {
  vehicleFormSchema,
  VehicleFormValues,
  FUEL_TYPE_OPTIONS,
  TRANSMISSION_OPTIONS,
  DRIVETRAIN_OPTIONS,
  BODY_TYPE_OPTIONS,
  SOURCE_OPTIONS,
} from './vehicle-form-schema';

interface VehicleFormProps {
  defaultValues?: Partial<VehicleFormValues>;
  onSubmit: (data: VehicleFormValues) => Promise<void>;
  onCancel?: () => void;
  isLoading?: boolean;
}

export function VehicleForm({ defaultValues, onSubmit, onCancel, isLoading }: VehicleFormProps) {
  const { data: branchesData } = useBranches({ limit: 100 });
  const branches = branchesData?.data || [];

  const form = useForm<VehicleFormValues>({
    resolver: zodResolver(vehicleFormSchema),
    defaultValues: {
      mileage: 0,
      mileageUnit: 'km',
      currency: 'ZAR',
      status: 'IN_STOCK',
      features: [],
      ...defaultValues,
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Tabs defaultValue="basic" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="basic">Basic Info</TabsTrigger>
            <TabsTrigger value="specs">Specifications</TabsTrigger>
            <TabsTrigger value="pricing">Pricing</TabsTrigger>
            <TabsTrigger value="other">Other</TabsTrigger>
          </TabsList>

          {/* Basic Info Tab */}
          <TabsContent value="basic" className="space-y-4 mt-4">
            {/* Branch */}
            <FormField
              control={form.control}
              name="branchId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Branch *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select branch" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {branches.map((branch) => (
                        <SelectItem key={branch.id} value={branch.id}>
                          {branch.name} ({branch.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              {/* Make */}
              <FormField
                control={form.control}
                name="make"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Make *</FormLabel>
                    <FormControl>
                      <Input placeholder="Toyota" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Model */}
              <FormField
                control={form.control}
                name="model"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Model *</FormLabel>
                    <FormControl>
                      <Input placeholder="Hilux" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Variant */}
              <FormField
                control={form.control}
                name="variant"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Variant</FormLabel>
                    <FormControl>
                      <Input placeholder="2.8 GD-6 Legend" {...field} value={field.value || ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Year */}
              <FormField
                control={form.control}
                name="year"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Year *</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="2024" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* VIN */}
              <FormField
                control={form.control}
                name="vin"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>VIN</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="17-character VIN"
                        maxLength={17}
                        {...field}
                        value={field.value || ''}
                        onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Registration */}
              <FormField
                control={form.control}
                name="registrationNo"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Registration No.</FormLabel>
                    <FormControl>
                      <Input placeholder="CA 123-456" {...field} value={field.value || ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Body Type */}
              <FormField
                control={form.control}
                name="bodyType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Body Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ''}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select body type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {BODY_TYPE_OPTIONS.map((type) => (
                          <SelectItem key={type} value={type}>{type}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Condition */}
              <FormField
                control={form.control}
                name="condition"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Condition</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ''}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select condition" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="New">New</SelectItem>
                        <SelectItem value="Used">Used</SelectItem>
                        <SelectItem value="Demo">Demo</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Colors */}
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="exteriorColor"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Exterior Color</FormLabel>
                    <FormControl>
                      <Input placeholder="White" {...field} value={field.value || ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="interiorColor"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Interior Color</FormLabel>
                    <FormControl>
                      <Input placeholder="Black" {...field} value={field.value || ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </TabsContent>

          {/* Specifications Tab */}
          <TabsContent value="specs" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              {/* Engine Size */}
              <FormField
                control={form.control}
                name="engineSize"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Engine Size</FormLabel>
                    <FormControl>
                      <Input placeholder="2.8L" {...field} value={field.value || ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Engine Code */}
              <FormField
                control={form.control}
                name="engineCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Engine Code</FormLabel>
                    <FormControl>
                      <Input placeholder="1GD-FTV" {...field} value={field.value || ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              {/* Fuel Type */}
              <FormField
                control={form.control}
                name="fuelType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fuel Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ''}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {FUEL_TYPE_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Transmission */}
              <FormField
                control={form.control}
                name="transmission"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Transmission</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ''}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {TRANSMISSION_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Drivetrain */}
              <FormField
                control={form.control}
                name="drivetrain"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Drivetrain</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ''}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {DRIVETRAIN_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              {/* Mileage */}
              <FormField
                control={form.control}
                name="mileage"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Mileage</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Mileage Unit */}
              <FormField
                control={form.control}
                name="mileageUnit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unit</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="km">km</SelectItem>
                        <SelectItem value="mi">miles</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Seats */}
              <FormField
                control={form.control}
                name="seats"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Seats</FormLabel>
                    <FormControl>
                      <Input type="number" min={1} max={50} {...field} value={field.value || ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Doors */}
              <FormField
                control={form.control}
                name="doors"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Doors</FormLabel>
                    <FormControl>
                      <Input type="number" min={1} max={10} {...field} value={field.value || ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </TabsContent>

          {/* Pricing Tab */}
          <TabsContent value="pricing" className="space-y-4 mt-4">
            <div className="grid grid-cols-3 gap-4">
              {/* Cost Price */}
              <FormField
                control={form.control}
                name="costPrice"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cost Price</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} value={field.value || ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* List Price */}
              <FormField
                control={form.control}
                name="listPrice"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>List Price</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} value={field.value || ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Sale Price */}
              <FormField
                control={form.control}
                name="salePrice"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sale Price</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} value={field.value || ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Currency */}
            <FormField
              control={form.control}
              name="currency"
              render={({ field }) => (
                <FormItem className="max-w-[150px]">
                  <FormLabel>Currency</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="ZAR">ZAR</SelectItem>
                      <SelectItem value="USD">USD</SelectItem>
                      <SelectItem value="EUR">EUR</SelectItem>
                      <SelectItem value="GBP">GBP</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Status */}
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="IN_STOCK">In Stock</SelectItem>
                      <SelectItem value="RESERVED">Reserved</SelectItem>
                      <SelectItem value="IN_TRANSIT">In Transit</SelectItem>
                      <SelectItem value="IN_WORKSHOP">In Workshop</SelectItem>
                      <SelectItem value="SOLD">Sold</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </TabsContent>

          {/* Other Tab */}
          <TabsContent value="other" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              {/* Source */}
              <FormField
                control={form.control}
                name="source"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Source</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ''}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select source" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {SOURCE_OPTIONS.map((src) => (
                          <SelectItem key={src} value={src}>{src}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Purchase Date */}
              <FormField
                control={form.control}
                name="purchaseDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Purchase Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} value={field.value || ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Arrival Date */}
            <FormField
              control={form.control}
              name="arrivalDate"
              render={({ field }) => (
                <FormItem className="max-w-[200px]">
                  <FormLabel>Arrival Date</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} value={field.value || ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Description */}
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Public description for listings..."
                      rows={3}
                      {...field}
                      value={field.value || ''}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Notes */}
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Internal Notes</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Internal notes (not shown publicly)..."
                      rows={3}
                      {...field}
                      value={field.value || ''}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </TabsContent>
        </Tabs>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-4 border-t">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button type="submit" disabled={isLoading}>
            {isLoading ? 'Saving...' : 'Save Vehicle'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
```

**Verify:** Form renders all fields in tabs, validation works
**Done:** VehicleForm component with all fields organized in tabs

---

### Task 3: Create Vehicle Dialog

**File:** `frontend/src/components/vehicles/CreateVehicleDialog.tsx`
**Action:** Create dialog for creating new vehicle

```typescript
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { VehicleForm } from './VehicleForm';
import { useCreateVehicle } from '@/hooks/api/useVehicles';
import { toast } from 'sonner';
import type { VehicleFormValues } from './vehicle-form-schema';

interface CreateVehicleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateVehicleDialog({ open, onOpenChange }: CreateVehicleDialogProps) {
  const createMutation = useCreateVehicle();

  const handleSubmit = async (data: VehicleFormValues) => {
    try {
      await createMutation.mutateAsync(data as any);
      toast.success('Vehicle created successfully');
      onOpenChange(false);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to create vehicle');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add New Vehicle</DialogTitle>
          <DialogDescription>
            Enter the vehicle details. Stock number will be auto-generated.
          </DialogDescription>
        </DialogHeader>
        <VehicleForm
          onSubmit={handleSubmit}
          onCancel={() => onOpenChange(false)}
          isLoading={createMutation.isPending}
        />
      </DialogContent>
    </Dialog>
  );
}
```

**File:** `frontend/src/components/vehicles/EditVehicleDialog.tsx`
**Action:** Create dialog for editing vehicle

```typescript
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { VehicleForm } from './VehicleForm';
import { useUpdateVehicle } from '@/hooks/api/useVehicles';
import { toast } from 'sonner';
import type { Vehicle } from '@/types/vehicle';
import type { VehicleFormValues } from './vehicle-form-schema';

interface EditVehicleDialogProps {
  vehicle: Vehicle;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditVehicleDialog({ vehicle, open, onOpenChange }: EditVehicleDialogProps) {
  const updateMutation = useUpdateVehicle();

  const handleSubmit = async (data: VehicleFormValues) => {
    try {
      await updateMutation.mutateAsync({ id: vehicle.id, data: data as any });
      toast.success('Vehicle updated successfully');
      onOpenChange(false);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to update vehicle');
    }
  };

  const defaultValues: Partial<VehicleFormValues> = {
    branchId: vehicle.branchId,
    vin: vehicle.vin,
    registrationNo: vehicle.registrationNo,
    make: vehicle.make,
    model: vehicle.model,
    variant: vehicle.variant,
    year: vehicle.year,
    bodyType: vehicle.bodyType,
    engineSize: vehicle.engineSize,
    fuelType: vehicle.fuelType,
    transmission: vehicle.transmission,
    drivetrain: vehicle.drivetrain,
    seats: vehicle.seats,
    doors: vehicle.doors,
    mileage: vehicle.mileage,
    mileageUnit: vehicle.mileageUnit as 'km' | 'mi',
    exteriorColor: vehicle.exteriorColor,
    interiorColor: vehicle.interiorColor,
    costPrice: vehicle.costPrice,
    listPrice: vehicle.listPrice,
    salePrice: vehicle.salePrice,
    currency: vehicle.currency,
    status: vehicle.status,
    condition: vehicle.condition as 'New' | 'Used' | 'Demo' | null,
    features: vehicle.features,
    description: vehicle.description,
    purchaseDate: vehicle.purchaseDate?.split('T')[0],
    arrivalDate: vehicle.arrivalDate?.split('T')[0],
    source: vehicle.source,
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Vehicle</DialogTitle>
        </DialogHeader>
        <VehicleForm
          defaultValues={defaultValues}
          onSubmit={handleSubmit}
          onCancel={() => onOpenChange(false)}
          isLoading={updateMutation.isPending}
        />
      </DialogContent>
    </Dialog>
  );
}
```

**Verify:** Dialogs open and close, form submits
**Done:** Create and Edit dialogs for vehicles

---

### Task 4: Create Vehicle Detail Page

**File:** `frontend/src/pages/VehicleDetail.tsx`
**Action:** Create vehicle detail page

```typescript
import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft, Edit, Trash2, Car, MapPin, Calendar, Gauge, Hash, DollarSign
} from 'lucide-react';
import { PageContainer } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { PageLoader } from '@/components/ui/page-loader';
import { useVehicle, useDeleteVehicle } from '@/hooks/api/useVehicles';
import { VehicleStatusBadge } from '@/components/vehicles/VehicleStatusBadge';
import { EditVehicleDialog } from '@/components/vehicles/EditVehicleDialog';
import { formatCurrency, formatDate } from '@/lib/utils';
import { toast } from 'sonner';

const FUEL_TYPE_LABELS: Record<string, string> = {
  PETROL: 'Petrol',
  DIESEL: 'Diesel',
  HYBRID: 'Hybrid',
  ELECTRIC: 'Electric',
  PLUGIN_HYBRID: 'Plug-in Hybrid',
  OTHER: 'Other',
};

const TRANSMISSION_LABELS: Record<string, string> = {
  MANUAL: 'Manual',
  AUTOMATIC: 'Automatic',
  CVT: 'CVT',
  DCT: 'DCT',
  OTHER: 'Other',
};

const DRIVETRAIN_LABELS: Record<string, string> = {
  FWD: 'Front-Wheel Drive',
  RWD: 'Rear-Wheel Drive',
  AWD: 'All-Wheel Drive',
  FOUR_WD: '4x4',
};

export default function VehicleDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  const { data: vehicle, isLoading, error } = useVehicle(id!);
  const deleteMutation = useDeleteVehicle();

  const handleDelete = async () => {
    if (!vehicle) return;
    if (!confirm(`Are you sure you want to delete this vehicle (${vehicle.stockNumber})?`)) return;

    try {
      await deleteMutation.mutateAsync(vehicle.id);
      toast.success('Vehicle deleted');
      navigate('/vehicles');
    } catch (error) {
      toast.error('Failed to delete vehicle');
    }
  };

  if (isLoading) return <PageLoader />;

  if (error || !vehicle) {
    return (
      <PageContainer>
        <div className="text-center py-12">
          <p className="text-muted-foreground">Vehicle not found</p>
          <Button variant="link" asChild>
            <Link to="/vehicles">Back to vehicles</Link>
          </Button>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/vehicles">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold">
              {vehicle.year} {vehicle.make} {vehicle.model}
            </h1>
            {vehicle.variant && (
              <p className="text-muted-foreground">{vehicle.variant}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <VehicleStatusBadge vehicleId={vehicle.id} status={vehicle.status} editable />
          <Button variant="outline" onClick={() => setEditDialogOpen(true)}>
            <Edit className="h-4 w-4 mr-2" />
            Edit
          </Button>
          <Button variant="destructive" onClick={handleDelete}>
            <Trash2 className="h-4 w-4 mr-2" />
            Delete
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Primary Image Placeholder */}
          <Card>
            <CardContent className="p-0">
              <div className="aspect-video bg-muted flex items-center justify-center rounded-lg">
                {vehicle.primaryImage ? (
                  <img
                    src={vehicle.primaryImage.url}
                    alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
                    className="w-full h-full object-cover rounded-lg"
                  />
                ) : (
                  <div className="text-center text-muted-foreground">
                    <Car className="h-16 w-16 mx-auto mb-2 opacity-50" />
                    <p>No images uploaded</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Specifications */}
          <Card>
            <CardHeader>
              <CardTitle>Specifications</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {vehicle.engineSize && (
                  <div>
                    <p className="text-sm text-muted-foreground">Engine</p>
                    <p className="font-medium">{vehicle.engineSize}</p>
                  </div>
                )}
                {vehicle.fuelType && (
                  <div>
                    <p className="text-sm text-muted-foreground">Fuel Type</p>
                    <p className="font-medium">{FUEL_TYPE_LABELS[vehicle.fuelType]}</p>
                  </div>
                )}
                {vehicle.transmission && (
                  <div>
                    <p className="text-sm text-muted-foreground">Transmission</p>
                    <p className="font-medium">{TRANSMISSION_LABELS[vehicle.transmission]}</p>
                  </div>
                )}
                {vehicle.drivetrain && (
                  <div>
                    <p className="text-sm text-muted-foreground">Drivetrain</p>
                    <p className="font-medium">{DRIVETRAIN_LABELS[vehicle.drivetrain]}</p>
                  </div>
                )}
                {vehicle.bodyType && (
                  <div>
                    <p className="text-sm text-muted-foreground">Body Type</p>
                    <p className="font-medium">{vehicle.bodyType}</p>
                  </div>
                )}
                {vehicle.seats && (
                  <div>
                    <p className="text-sm text-muted-foreground">Seats</p>
                    <p className="font-medium">{vehicle.seats}</p>
                  </div>
                )}
                {vehicle.doors && (
                  <div>
                    <p className="text-sm text-muted-foreground">Doors</p>
                    <p className="font-medium">{vehicle.doors}</p>
                  </div>
                )}
                {vehicle.exteriorColor && (
                  <div>
                    <p className="text-sm text-muted-foreground">Exterior Color</p>
                    <p className="font-medium">{vehicle.exteriorColor}</p>
                  </div>
                )}
                {vehicle.interiorColor && (
                  <div>
                    <p className="text-sm text-muted-foreground">Interior Color</p>
                    <p className="font-medium">{vehicle.interiorColor}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Description */}
          {vehicle.description && (
            <Card>
              <CardHeader>
                <CardTitle>Description</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap">{vehicle.description}</p>
              </CardContent>
            </Card>
          )}

          {/* Features */}
          {vehicle.features && vehicle.features.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Features</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {vehicle.features.map((feature, index) => (
                    <Badge key={index} variant="secondary">{feature}</Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Quick Info */}
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <Hash className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Stock Number</p>
                  <p className="font-mono font-medium">{vehicle.stockNumber}</p>
                </div>
              </div>

              {vehicle.vin && (
                <div className="flex items-center gap-3">
                  <Car className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">VIN</p>
                    <p className="font-mono text-sm">{vehicle.vin}</p>
                  </div>
                </div>
              )}

              {vehicle.registrationNo && (
                <div className="flex items-center gap-3">
                  <Car className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">Registration</p>
                    <p className="font-medium">{vehicle.registrationNo}</p>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3">
                <Gauge className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Mileage</p>
                  <p className="font-medium">
                    {vehicle.mileage.toLocaleString()} {vehicle.mileageUnit}
                  </p>
                </div>
              </div>

              {vehicle.branch && (
                <div className="flex items-center gap-3">
                  <MapPin className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">Branch</p>
                    <p className="font-medium">{vehicle.branch.name}</p>
                  </div>
                </div>
              )}

              {vehicle.condition && (
                <div>
                  <p className="text-sm text-muted-foreground">Condition</p>
                  <Badge variant="outline">{vehicle.condition}</Badge>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Pricing */}
          <Card>
            <CardHeader>
              <CardTitle>Pricing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {vehicle.listPrice && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">List Price</span>
                  <span className="font-bold text-lg">
                    {formatCurrency(vehicle.listPrice, vehicle.currency)}
                  </span>
                </div>
              )}
              {vehicle.salePrice && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Sale Price</span>
                  <span className="font-medium">
                    {formatCurrency(vehicle.salePrice, vehicle.currency)}
                  </span>
                </div>
              )}
              {vehicle.costPrice && (
                <>
                  <Separator />
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Cost Price</span>
                    <span>{formatCurrency(vehicle.costPrice, vehicle.currency)}</span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Dates */}
          <Card>
            <CardHeader>
              <CardTitle>Timeline</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {vehicle.purchaseDate && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Purchased</span>
                  <span>{formatDate(vehicle.purchaseDate)}</span>
                </div>
              )}
              {vehicle.arrivalDate && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Arrived</span>
                  <span>{formatDate(vehicle.arrivalDate)}</span>
                </div>
              )}
              {vehicle.soldDate && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Sold</span>
                  <span>{formatDate(vehicle.soldDate)}</span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Added</span>
                <span>{formatDate(vehicle.createdAt)}</span>
              </div>
            </CardContent>
          </Card>

          {/* Source */}
          {vehicle.source && (
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">Source</p>
                <p className="font-medium">{vehicle.source}</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Edit Dialog */}
      {editDialogOpen && (
        <EditVehicleDialog
          vehicle={vehicle}
          open={editDialogOpen}
          onOpenChange={setEditDialogOpen}
        />
      )}
    </PageContainer>
  );
}
```

**Verify:** Detail page renders vehicle info, edit dialog works
**Done:** VehicleDetail page with all sections

---

### Task 5: Create Vehicle Edit Page (Full Page Alternative)

**File:** `frontend/src/pages/VehicleEdit.tsx`
**Action:** Create dedicated edit page for when dialog is too constrained

```typescript
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PageContainer } from '@/components/layout';
import { PageTitle } from '@/components/ui/page-title';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PageLoader } from '@/components/ui/page-loader';
import { VehicleForm } from '@/components/vehicles/VehicleForm';
import { useVehicle, useUpdateVehicle } from '@/hooks/api/useVehicles';
import { toast } from 'sonner';
import type { VehicleFormValues } from '@/components/vehicles/vehicle-form-schema';

export default function VehicleEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: vehicle, isLoading, error } = useVehicle(id!);
  const updateMutation = useUpdateVehicle();

  const handleSubmit = async (data: VehicleFormValues) => {
    try {
      await updateMutation.mutateAsync({ id: id!, data: data as any });
      toast.success('Vehicle updated successfully');
      navigate(`/vehicles/${id}`);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to update vehicle');
    }
  };

  if (isLoading) return <PageLoader />;

  if (error || !vehicle) {
    return (
      <PageContainer>
        <div className="text-center py-12">
          <p className="text-muted-foreground">Vehicle not found</p>
          <Button variant="link" asChild>
            <Link to="/vehicles">Back to vehicles</Link>
          </Button>
        </div>
      </PageContainer>
    );
  }

  const defaultValues: Partial<VehicleFormValues> = {
    branchId: vehicle.branchId,
    vin: vehicle.vin,
    registrationNo: vehicle.registrationNo,
    make: vehicle.make,
    model: vehicle.model,
    variant: vehicle.variant,
    year: vehicle.year,
    bodyType: vehicle.bodyType,
    engineSize: vehicle.engineSize,
    fuelType: vehicle.fuelType,
    transmission: vehicle.transmission,
    drivetrain: vehicle.drivetrain,
    seats: vehicle.seats,
    doors: vehicle.doors,
    mileage: vehicle.mileage,
    mileageUnit: vehicle.mileageUnit as 'km' | 'mi',
    exteriorColor: vehicle.exteriorColor,
    interiorColor: vehicle.interiorColor,
    costPrice: vehicle.costPrice,
    listPrice: vehicle.listPrice,
    salePrice: vehicle.salePrice,
    currency: vehicle.currency,
    status: vehicle.status,
    condition: vehicle.condition as 'New' | 'Used' | 'Demo' | null,
    features: vehicle.features,
    description: vehicle.description,
    purchaseDate: vehicle.purchaseDate?.split('T')[0],
    arrivalDate: vehicle.arrivalDate?.split('T')[0],
    source: vehicle.source,
  };

  return (
    <PageContainer>
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" size="icon" asChild>
          <Link to={`/vehicles/${id}`}>
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <PageTitle
          title={`Edit ${vehicle.year} ${vehicle.make} ${vehicle.model}`}
          description={`Stock #${vehicle.stockNumber}`}
        />
      </div>

      <Card>
        <CardContent className="pt-6">
          <VehicleForm
            defaultValues={defaultValues}
            onSubmit={handleSubmit}
            onCancel={() => navigate(`/vehicles/${id}`)}
            isLoading={updateMutation.isPending}
          />
        </CardContent>
      </Card>
    </PageContainer>
  );
}
```

**Verify:** Edit page loads and saves changes
**Done:** Full page edit alternative

---

### Task 6: Register Routes

**File:** `frontend/src/App.tsx` (or router config)
**Action:** Add vehicle detail and edit routes

```typescript
import VehicleDetail from '@/pages/VehicleDetail';
import VehicleEdit from '@/pages/VehicleEdit';

// In routes array:
{
  path: '/vehicles/:id',
  element: <VehicleDetail />,
},
{
  path: '/vehicles/:id/edit',
  element: <VehicleEdit />,
}
```

**Verify:** Routes navigate correctly
**Done:** All routes registered

---

## Files Created/Modified

| File | Action | Purpose |
|------|--------|---------|
| `frontend/src/components/vehicles/vehicle-form-schema.ts` | Create | Zod validation + options |
| `frontend/src/components/vehicles/VehicleForm.tsx` | Create | Reusable form component |
| `frontend/src/components/vehicles/CreateVehicleDialog.tsx` | Create | Create dialog |
| `frontend/src/components/vehicles/EditVehicleDialog.tsx` | Create | Edit dialog |
| `frontend/src/pages/VehicleDetail.tsx` | Create | Detail page |
| `frontend/src/pages/VehicleEdit.tsx` | Create | Full page edit |
| `frontend/src/App.tsx` | Modify | Add routes |

## Verification

```bash
# Start dev server
npm run dev

# Test flows:
# 1. Create vehicle from list page
# 2. View vehicle detail at /vehicles/:id
# 3. Edit via dialog from detail page
# 4. Edit via full page at /vehicles/:id/edit
# 5. Delete from detail page
```

## Definition of Done

- [ ] All 6 tasks completed
- [ ] Create vehicle dialog works
- [ ] Vehicle detail page shows all info
- [ ] Edit dialog updates vehicle
- [ ] Full page edit works
- [ ] VIN validation works
- [ ] Form tabs organize fields logically
- [ ] Toast notifications show on success/error

---

*Plan: 02-05*
*Phase: 2 - Vehicle Inventory*
*Depends on: 02-02, 02-04*
*Estimated tasks: 6*
