/**
 * Add Members Dialog
 *
 * Dialog for adding team members to a channel.
 * Uses MultiAssigneeSelector pattern from deals module.
 */

import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Loader2, X, ChevronsUpDown } from 'lucide-react'
import { toast } from 'sonner'
import { useTeamMembers } from '@/hooks/api/useTeamMembers'
import { useAddChannelMembers, type TeamChannel } from '@/hooks/api/useTeamChannels'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { getInitials, getFullName } from '@/utils/format'
import { getErrorMessage } from '@/utils/errors'

interface AddMembersDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  channel: TeamChannel
}

interface SelectedMember {
  userId: string
  name: string
  email: string
}

export function AddMembersDialog({ open, onOpenChange, channel }: AddMembersDialogProps): JSX.Element {
  const [selectedMembers, setSelectedMembers] = useState<SelectedMember[]>([])
  const [searchOpen, setSearchOpen] = useState(false)

  const { data: teamMembersData, isLoading: isLoadingMembers } = useTeamMembers()
  const addMembers = useAddChannelMembers()

  const teamMembers = teamMembersData?.members || []

  const existingMemberIds = new Set(channel.members?.map((m) => m.userId) || [])
  const selectedIds = new Set(selectedMembers.map((m) => m.userId))

  const availableMembers = teamMembers.filter((m) => !existingMemberIds.has(m.user.id) && !selectedIds.has(m.user.id))

  function handleSelect(member: (typeof teamMembers)[0]): void {
    setSelectedMembers((prev) => [
      ...prev,
      {
        userId: member.user.id,
        name: getFullName(member.user.firstName, member.user.lastName, member.user.email),
        email: member.user.email,
      },
    ])
    setSearchOpen(false)
  }

  function handleRemove(userId: string): void {
    setSelectedMembers((prev) => prev.filter((m) => m.userId !== userId))
  }

  async function handleSubmit(): Promise<void> {
    if (selectedMembers.length === 0) return

    try {
      const userIds = selectedMembers.map((m) => m.userId)
      await addMembers.mutateAsync({
        channelId: channel.id,
        data: { userIds },
      })
      toast.success(
        `Added ${selectedMembers.length} member${selectedMembers.length > 1 ? 's' : ''} to #${channel.name}`
      )
      setSelectedMembers([])
      onOpenChange(false)
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to add members'))
    }
  }

  function getMemberInitials(firstName: string, lastName: string): string {
    const name = getFullName(firstName, lastName)
    return getInitials(name)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Add Members to #{channel.name}</DialogTitle>
          <DialogDescription>Select team members to add to this channel.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Selected members as badges */}
          {selectedMembers.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {selectedMembers.map((member) => (
                <Badge key={member.userId} variant="secondary" className="gap-1 pr-1">
                  {member.name}
                  <button
                    type="button"
                    onClick={() => handleRemove(member.userId)}
                    className="ml-1 rounded-full hover:bg-muted"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}

          {/* Member selector */}
          <Popover open={searchOpen} onOpenChange={setSearchOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={searchOpen}
                className="w-full justify-between"
                disabled={isLoadingMembers}
              >
                {isLoadingMembers ? (
                  <span className="text-muted-foreground">Loading members...</span>
                ) : availableMembers.length === 0 ? (
                  <span className="text-muted-foreground">No more members to add</span>
                ) : (
                  <span className="text-muted-foreground">Search team members...</span>
                )}
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[400px] p-0" align="start">
              <Command>
                <CommandInput placeholder="Search by name or email..." />
                <CommandList>
                  <CommandEmpty>No members found.</CommandEmpty>
                  <CommandGroup>
                    {availableMembers.map((member) => (
                      <CommandItem
                        key={member.user.id}
                        value={`${member.user.firstName} ${member.user.lastName} ${member.user.email}`}
                        onSelect={() => handleSelect(member)}
                      >
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8">
                            <AvatarFallback className="text-xs">
                              {getMemberInitials(member.user.firstName, member.user.lastName)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex flex-col">
                            <span className="text-sm font-medium">
                              {member.user.firstName} {member.user.lastName}
                            </span>
                            <span className="text-xs text-muted-foreground">{member.user.email}</span>
                          </div>
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={selectedMembers.length === 0 || addMembers.isPending}>
            {addMembers.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Add {selectedMembers.length > 0 && `(${selectedMembers.length})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
