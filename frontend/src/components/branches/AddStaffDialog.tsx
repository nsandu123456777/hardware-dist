import { useState } from 'react'
import { Loader2, Search } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAssignBranchStaff, useDepartments } from '@/hooks/api/useBranches'
import { useTeamMembers } from '@/hooks/api/useTeamMembers'
import { toast } from 'sonner'

interface AddStaffDialogProps {
  branchId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AddStaffDialog({ branchId, open, onOpenChange }: AddStaffDialogProps) {
  const [selectedUserId, setSelectedUserId] = useState<string>('')
  const [selectedPositionId, setSelectedPositionId] = useState<string>('')
  const [isPrimary, setIsPrimary] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)

  const { data: teamMembers } = useTeamMembers()
  const { data: departments, isLoading: departmentsLoading } = useDepartments()
  const assignMutation = useAssignBranchStaff()

  const members = teamMembers?.members || []
  const selectedMember = members.find((m) => m.user.id === selectedUserId)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!selectedUserId) {
      toast.error('Please select a user')
      return
    }

    if (!selectedPositionId) {
      toast.error('Please select a position')
      return
    }

    try {
      await assignMutation.mutateAsync({
        branchId,
        userId: selectedUserId,
        positionId: selectedPositionId,
        isPrimary,
      })
      toast.success('Staff member added to branch')
      onOpenChange(false)
      setSelectedUserId('')
      setSelectedPositionId('')
      setIsPrimary(false)
    } catch (_error) {
      toast.error('Failed to add staff member')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Staff Member</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>User *</Label>
            <Popover open={searchOpen} onOpenChange={setSearchOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" className="w-full justify-between">
                  {selectedMember ? (
                    <div className="flex items-center gap-2">
                      <Avatar className="h-5 w-5">
                        <AvatarImage src={selectedMember.user.avatar || undefined} />
                        <AvatarFallback>
                          {selectedMember.user.firstName[0]}
                          {selectedMember.user.lastName[0]}
                        </AvatarFallback>
                      </Avatar>
                      {selectedMember.user.firstName} {selectedMember.user.lastName}
                    </div>
                  ) : (
                    'Select user...'
                  )}
                  <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[400px] p-0">
                <Command>
                  <CommandInput placeholder="Search users..." />
                  <CommandEmpty>No users found.</CommandEmpty>
                  <CommandGroup>
                    {members.map((member) => (
                      <CommandItem
                        key={member.user.id}
                        value={`${member.user.firstName} ${member.user.lastName} ${member.user.email}`}
                        onSelect={() => {
                          setSelectedUserId(member.user.id)
                          setSearchOpen(false)
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <Avatar className="h-6 w-6">
                            <AvatarImage src={member.user.avatar || undefined} />
                            <AvatarFallback>
                              {member.user.firstName[0]}
                              {member.user.lastName[0]}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="font-medium">
                              {member.user.firstName} {member.user.lastName}
                            </div>
                            <div className="text-xs text-muted-foreground">{member.user.email}</div>
                          </div>
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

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

          <div className="flex items-center space-x-2">
            <Switch id="isPrimary" checked={isPrimary} onCheckedChange={setIsPrimary} />
            <Label htmlFor="isPrimary">Set as primary branch for this user</Label>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={assignMutation.isPending}>
              {assignMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Add to Branch
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
