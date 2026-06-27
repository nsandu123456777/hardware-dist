/**
 * New F&I Claim Dialog
 *
 * Create a new insurance claim - standalone or linked to a product.
 */

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2, User, Building2, DollarSign, Search } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { DatePicker } from '@/components/ui/date-picker'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { useCreateFIClaimV2, useBranches, useContacts } from '@/hooks/api'
import type { FIClaimType, FIClaimV2, CreateFIClaimV2Data } from '@/types/fi'
import { FI_CLAIM_TYPE_CONFIG } from '@/types/fi'
import { toast } from 'sonner'
import { getClaimTypeOptions } from './claim-utils'

const formSchema = z.object({
  branchId: z.string().min(1, 'Branch is required'),
  claimType: z.enum(['ACCIDENT', 'THEFT', 'PROPERTY_DAMAGE', 'FIRE', 'WARRANTY', 'MECHANICAL', 'OTHER']),
  claimDate: z.string().min(1, 'Claim date is required'),
  description: z.string().optional(),
  estimatedAmount: z.string().optional(),
  // Customer info
  customerOption: z.enum(['existing', 'new']),
  contactId: z.string().optional(),
  customerFirstName: z.string().optional(),
  customerLastName: z.string().optional(),
  customerEmail: z.string().email().optional().or(z.literal('')),
  customerPhone: z.string().optional(),
})

type FormData = z.infer<typeof formSchema>

const claimTypes = getClaimTypeOptions()

interface NewFIClaimDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: (claim: FIClaimV2) => void
  defaultBranchId?: string
  defaultContactId?: string
}

export default function NewFIClaimDialog({
  open,
  onOpenChange,
  onSuccess,
  defaultBranchId,
  defaultContactId,
}: NewFIClaimDialogProps) {
  const [contactSearch, setContactSearch] = useState('')

  const { data: branchesData } = useBranches()
  const branches = branchesData?.data || []

  const { data: contactsData } = useContacts({ search: contactSearch, limit: 10 })
  const contacts = contactsData?.data || []

  const createClaim = useCreateFIClaimV2()

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      branchId: defaultBranchId || (branches.length === 1 ? branches[0]?.id : ''),
      claimType: 'ACCIDENT',
      claimDate: new Date().toISOString().split('T')[0],
      description: '',
      estimatedAmount: '',
      customerOption: defaultContactId ? 'existing' : 'new',
      contactId: defaultContactId || '',
      customerFirstName: '',
      customerLastName: '',
      customerEmail: '',
      customerPhone: '',
    },
  })

  const customerOption = form.watch('customerOption')
  const selectedType = form.watch('claimType')

  const onSubmit = async (data: FormData) => {
    try {
      const payload: CreateFIClaimV2Data = {
        branchId: data.branchId,
        claimType: data.claimType,
        claimDate: data.claimDate,
        description: data.description || null,
        estimatedAmount: data.estimatedAmount ? parseFloat(data.estimatedAmount) : null,
      }

      if (data.customerOption === 'existing' && data.contactId) {
        payload.contactId = data.contactId
      } else {
        payload.customerFirstName = data.customerFirstName || null
        payload.customerLastName = data.customerLastName || null
        payload.customerEmail = data.customerEmail || null
        payload.customerPhone = data.customerPhone || null
      }

      const claim = await createClaim.mutateAsync(payload)
      toast.success('Claim created successfully')
      onSuccess?.(claim)
      form.reset()
    } catch {
      toast.error('Failed to create claim')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New Insurance Claim</DialogTitle>
          <DialogDescription>Create a new claim for accident, theft, warranty, or other coverage.</DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Claim Type Selection */}
          <div className="space-y-3">
            <Label>Claim Type</Label>
            <RadioGroup
              value={selectedType}
              onValueChange={(v: string) => form.setValue('claimType', v as FIClaimType)}
              className="grid grid-cols-2 gap-3 sm:grid-cols-4"
            >
              {claimTypes.map((type) => {
                const Icon = type.icon
                const config = FI_CLAIM_TYPE_CONFIG[type.value]
                return (
                  <Label
                    key={type.value}
                    htmlFor={type.value}
                    className={cn(
                      'flex flex-col items-center gap-2 rounded-lg border-2 p-3 cursor-pointer transition-colors',
                      selectedType === type.value
                        ? 'border-primary bg-primary/5'
                        : 'border-muted hover:border-muted-foreground/25'
                    )}
                  >
                    <RadioGroupItem value={type.value} id={type.value} className="sr-only" />
                    <div className={cn('rounded-full p-2', config.bgColor)}>
                      <Icon className={cn('h-5 w-5', config.color)} />
                    </div>
                    <span className="text-sm font-medium">{type.label}</span>
                  </Label>
                )
              })}
            </RadioGroup>
          </div>

          {/* Branch Selection */}
          <div className="space-y-2">
            <Label htmlFor="branchId">Branch</Label>
            <Select value={form.watch('branchId')} onValueChange={(v) => form.setValue('branchId', v)}>
              <SelectTrigger>
                <Building2 className="mr-2 h-4 w-4 text-muted-foreground" />
                <SelectValue placeholder="Select branch" />
              </SelectTrigger>
              <SelectContent>
                {branches.map((branch) => (
                  <SelectItem key={branch.id} value={branch.id}>
                    {branch.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {form.formState.errors.branchId && (
              <p className="text-sm text-destructive">{form.formState.errors.branchId.message}</p>
            )}
          </div>

          {/* Claim Date */}
          <div className="space-y-2">
            <Label htmlFor="claimDate">Date of Incident</Label>
            <DatePicker
              value={form.watch('claimDate')}
              onChange={(date) => form.setValue('claimDate', date || '')}
              placeholder="Select date"
            />
            {form.formState.errors.claimDate && (
              <p className="text-sm text-destructive">{form.formState.errors.claimDate.message}</p>
            )}
          </div>

          {/* Customer Info */}
          <div className="space-y-4">
            <Label>Customer Information</Label>
            <RadioGroup
              value={customerOption}
              onValueChange={(v: string) => form.setValue('customerOption', v as 'existing' | 'new')}
              className="flex gap-4"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="existing" id="existing" />
                <Label htmlFor="existing" className="font-normal cursor-pointer">
                  Link to existing contact
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="new" id="new" />
                <Label htmlFor="new" className="font-normal cursor-pointer">
                  Enter customer details
                </Label>
              </div>
            </RadioGroup>

            {customerOption === 'existing' ? (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search contacts..."
                    value={contactSearch}
                    onChange={(e) => setContactSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
                {contacts.length > 0 && contactSearch && (
                  <div className="border rounded-md max-h-40 overflow-y-auto">
                    {contacts.map((contact) => (
                      <div
                        key={contact.id}
                        className={cn(
                          'flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-muted/50',
                          form.watch('contactId') === contact.id && 'bg-primary/10'
                        )}
                        onClick={() => {
                          form.setValue('contactId', contact.id)
                          setContactSearch(`${contact.firstName} ${contact.lastName}`)
                        }}
                      >
                        <User className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <div className="font-medium">
                            {contact.firstName} {contact.lastName}
                          </div>
                          <div className="text-xs text-muted-foreground">{contact.email || contact.phone}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="customerFirstName">First Name</Label>
                  <Input {...form.register('customerFirstName')} placeholder="First name" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="customerLastName">Last Name</Label>
                  <Input {...form.register('customerLastName')} placeholder="Last name" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="customerEmail">Email</Label>
                  <Input {...form.register('customerEmail')} type="email" placeholder="email@example.com" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="customerPhone">Phone</Label>
                  <Input {...form.register('customerPhone')} placeholder="+27 12 345 6789" />
                </div>
              </div>
            )}
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              {...form.register('description')}
              placeholder="Describe the incident or reason for claim..."
              rows={3}
            />
          </div>

          {/* Estimated Amount */}
          <div className="space-y-2">
            <Label htmlFor="estimatedAmount">Estimated Claim Amount (optional)</Label>
            <div className="relative">
              <DollarSign className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                {...form.register('estimatedAmount')}
                type="number"
                step="0.01"
                placeholder="0.00"
                className="pl-9"
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createClaim.isPending}>
              {createClaim.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Claim
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
