import { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useUpdateBranchStaff, useDepartments } from '@/hooks/api/useBranches'
import { toast } from 'sonner'
import type { BranchStaff } from '@/types/branch'

interface EditStaffDialogProps {
  branchId: string
  staff: BranchStaff
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditStaffDialog({ branchId, staff, open, onOpenChange }: EditStaffDialogProps): React.ReactElement {
  const [selectedPositionId, setSelectedPositionId] = useState(staff.positionId)
  const [isPrimary, setIsPrimary] = useState(staff.isPrimary)

  const { data: departments, isLoading: departmentsLoading } = useDepartments()
  const updateMutation = useUpdateBranchStaff()

  // Reset form when staff changes
  useEffect(() => {
    setSelectedPositionId(staff.positionId)
    setIsPrimary(staff.isPrimary)
  }, [staff.positionId, staff.isPrimary])

  function handleSubmit(e: React.FormEvent): void {
    e.preventDefault()

    if (!selectedPositionId) {
      toast.error('Please select a position')
      return
    }

    // Only send changed fields
    const updates: { positionId?: string; isPrimary?: boolean } = {}
    if (selectedPositionId !== staff.positionId) {
      updates.positionId = selectedPositionId
    }
    if (isPrimary !== staff.isPrimary) {
      updates.isPrimary = isPrimary
    }

    if (Object.keys(updates).length === 0) {
      onOpenChange(false)
      return
    }

    updateMutation.mutate(
      { branchId, userId: staff.userId, data: updates },
      {
        onSuccess: () => {
          toast.success('Staff member updated')
          onOpenChange(false)
        },
        onError: () => {
          toast.error('Failed to update staff member')
        },
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Staff Member</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Staff member info (read-only) */}
          <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
            <Avatar className="h-10 w-10">
              <AvatarImage src={staff.user.avatar || undefined} />
              <AvatarFallback>
                {staff.user.firstName[0]}
                {staff.user.lastName[0]}
              </AvatarFallback>
            </Avatar>
            <div>
              <div className="font-medium">
                {staff.user.firstName} {staff.user.lastName}
              </div>
              <div className="text-xs text-muted-foreground">{staff.user.email}</div>
            </div>
          </div>

          {/* Position selector */}
          <div className="space-y-2">
            <Label>Position *</Label>
            <Select value={selectedPositionId} onValueChange={setSelectedPositionId} disabled={departmentsLoading}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={departmentsLoading ? 'Loading positions...' : 'Select position...'} />
              </SelectTrigger>
              <SelectContent>
                {departments?.map((dept) => (
                  <SelectGroup key={dept.id}>
                    <SelectLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      {dept.name}
                    </SelectLabel>
                    {dept.positions.map((pos) => (
                      <SelectItem key={pos.id} value={pos.id}>
                        {pos.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Primary switch */}
          <div className="flex items-center space-x-2">
            <Switch id="isPrimary" checked={isPrimary} onCheckedChange={setIsPrimary} />
            <Label htmlFor="isPrimary">Set as primary branch for this user</Label>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
