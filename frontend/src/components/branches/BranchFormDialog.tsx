import { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { useCreateBranch, useUpdateBranch } from '@/hooks/api/useBranches'
import { toast } from 'sonner'
import type { Branch, CreateBranchInput, UpdateBranchInput } from '@/types/branch'

type FormData = CreateBranchInput & UpdateBranchInput

interface BranchFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Branch to edit - if undefined, creates a new branch */
  branch?: Branch | null
}

const INITIAL_FORM_DATA: FormData = {
  name: '',
  code: '',
  description: '',
  address: '',
  city: '',
  province: '',
  postalCode: '',
  phone: '',
  email: '',
  supportEmail: '',
  billingEmail: '',
  isActive: true,
}

export function BranchFormDialog({ open, onOpenChange, branch }: BranchFormDialogProps): React.ReactElement {
  const isEditMode = !!branch
  const createMutation = useCreateBranch()
  const updateMutation = useUpdateBranch()
  const [formData, setFormData] = useState<FormData>(INITIAL_FORM_DATA)

  // Initialize form with branch data when editing
  useEffect(() => {
    if (branch) {
      setFormData({
        name: branch.name,
        code: branch.code,
        description: branch.description || '',
        address: branch.address || '',
        city: branch.city || '',
        province: branch.province || '',
        postalCode: branch.postalCode || '',
        phone: branch.phone || '',
        email: branch.email || '',
        supportEmail: branch.supportEmail || '',
        billingEmail: branch.billingEmail || '',
        isActive: branch.isActive,
      })
    } else {
      setFormData(INITIAL_FORM_DATA)
    }
  }, [branch])

  function handleChange(field: keyof FormData, value: string | boolean): void {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()

    try {
      if (isEditMode && branch) {
        await updateMutation.mutateAsync({ id: branch.id, data: formData })
        toast.success('Branch updated successfully')
      } else {
        await createMutation.mutateAsync(formData)
        toast.success('Branch created successfully')
      }
      onOpenChange(false)
      if (!isEditMode) {
        setFormData(INITIAL_FORM_DATA)
      }
    } catch {
      toast.error(isEditMode ? 'Failed to update branch' : 'Failed to create branch')
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditMode ? 'Edit Branch' : 'Create Branch'}</DialogTitle>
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
              <Label htmlFor="email">General Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email || ''}
                onChange={(e) => handleChange('email', e.target.value)}
                placeholder="branch@example.com"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="supportEmail">Support Email</Label>
              <Input
                id="supportEmail"
                type="email"
                value={formData.supportEmail || ''}
                onChange={(e) => handleChange('supportEmail', e.target.value)}
                placeholder="support@example.com"
              />
              <p className="text-xs text-muted-foreground">Overrides org-level support email</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="billingEmail">Billing Email</Label>
              <Input
                id="billingEmail"
                type="email"
                value={formData.billingEmail || ''}
                onChange={(e) => handleChange('billingEmail', e.target.value)}
                placeholder="billing@example.com"
              />
              <p className="text-xs text-muted-foreground">Overrides org-level billing email</p>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Switch
                id="isActive"
                checked={formData.isActive ?? true}
                onCheckedChange={(checked) => handleChange('isActive', checked)}
              />
              <Label htmlFor="isActive">Active</Label>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {isEditMode ? 'Update Branch' : 'Create Branch'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
