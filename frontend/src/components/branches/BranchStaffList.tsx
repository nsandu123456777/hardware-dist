import { useState } from 'react'
import { Edit, Star, Trash2, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useBranchStaff, useRemoveBranchStaff, useSetPrimaryBranch } from '@/hooks/api/useBranches'
import { AddStaffDialog } from './AddStaffDialog'
import { EditStaffDialog } from './EditStaffDialog'
import { toast } from 'sonner'
import { formatDate } from '@/utils/format'
import type { BranchStaff } from '@/types/branch'

interface BranchStaffListProps {
  branchId: string
}

export function BranchStaffList({ branchId }: BranchStaffListProps): React.ReactElement {
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [editStaff, setEditStaff] = useState<BranchStaff | null>(null)
  const [removeStaffId, setRemoveStaffId] = useState<string | null>(null)

  const { data, isLoading } = useBranchStaff(branchId)
  const removeMutation = useRemoveBranchStaff()
  const setPrimaryMutation = useSetPrimaryBranch()

  const staff = data?.data || []

  async function handleRemove(): Promise<void> {
    if (!removeStaffId) return
    try {
      await removeMutation.mutateAsync({ branchId, userId: removeStaffId })
      toast.success('Staff member removed from branch')
      setRemoveStaffId(null)
    } catch {
      toast.error('Failed to remove staff member')
    }
  }

  async function handleSetPrimary(userId: string): Promise<void> {
    try {
      await setPrimaryMutation.mutateAsync({ userId, branchId })
      toast.success('Primary branch updated')
    } catch {
      toast.error('Failed to set primary branch')
    }
  }

  if (isLoading) {
    return <div className="text-xs text-muted-foreground">Loading staff...</div>
  }

  return (
    <div>
      {/* Header */}
      <div className="flex justify-between items-center mb-3">
        <p className="text-xs text-muted-foreground">
          {staff.length} {staff.length === 1 ? 'member' : 'members'}
        </p>
        <Button size="sm" className="h-7" onClick={() => setAddDialogOpen(true)}>
          <UserPlus className="h-3.5 w-3.5 mr-1.5" />
          Add Staff
        </Button>
      </div>

      {staff.length === 0 ? (
        <div className="text-center py-6 text-xs text-muted-foreground">No staff assigned to this branch yet.</div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-xs">Staff Member</TableHead>
              <TableHead className="text-xs">Role</TableHead>
              <TableHead className="text-xs">Started</TableHead>
              <TableHead className="text-xs">Status</TableHead>
              <TableHead className="w-[80px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {staff.map((member) => {
              if (!member.user) return null
              return (
                <TableRow key={member.id}>
                  <TableCell className="py-2">
                    <div className="flex items-center gap-2">
                      <Avatar className="h-7 w-7">
                        <AvatarImage src={member.user.avatar || undefined} />
                        <AvatarFallback className="text-[10px]">
                          {member.user.firstName?.[0]}
                          {member.user.lastName?.[0]}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">
                          {member.user.firstName} {member.user.lastName}
                        </div>
                        <div className="text-[10px] text-muted-foreground truncate">{member.user.email}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="py-2">
                    {member.position ? (
                      <div className="space-y-0.5">
                        <Badge variant="outline" className="text-[10px]">
                          {member.position.name}
                        </Badge>
                        <div className="text-[10px] text-muted-foreground">{member.position.department.name}</div>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="py-2">
                    <span className="text-xs">{formatDate(member.startDate)}</span>
                  </TableCell>
                  <TableCell className="py-2">
                    {member.isPrimary && (
                      <Badge variant="default" className="gap-1 text-[10px]">
                        <Star className="h-2.5 w-2.5" />
                        Primary
                      </Badge>
                    )}
                    {member.endDate && (
                      <Badge variant="secondary" className="text-[10px]">
                        Ended
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="py-2">
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => setEditStaff(member)}
                        title="Edit staff member"
                      >
                        <Edit className="h-3.5 w-3.5" />
                      </Button>
                      {!member.isPrimary && !member.endDate && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => handleSetPrimary(member.userId)}
                          title="Set as primary branch"
                        >
                          <Star className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => setRemoveStaffId(member.userId)}
                        title="Remove from branch"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}

      {/* Add Staff Dialog */}
      <AddStaffDialog branchId={branchId} open={addDialogOpen} onOpenChange={setAddDialogOpen} />

      {/* Edit Staff Dialog */}
      {editStaff && (
        <EditStaffDialog
          branchId={branchId}
          staff={editStaff}
          open={!!editStaff}
          onOpenChange={(open) => !open && setEditStaff(null)}
        />
      )}

      {/* Remove Staff Dialog */}
      <AlertDialog open={!!removeStaffId} onOpenChange={(open) => !open && setRemoveStaffId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Staff Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove this staff member from the branch?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleRemove}>Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
