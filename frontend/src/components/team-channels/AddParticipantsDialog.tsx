/**
 * Add Participants Dialog
 *
 * Dialog for adding participants to a group direct message conversation.
 * Uses the same pattern as AddMembersDialog for channels.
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
import { useAddParticipants, type DirectConversation } from '@/hooks/api/useDirectMessages'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { getInitials, getFullName } from '@/utils/format'
import { getErrorMessage } from '@/utils/errors'

interface AddParticipantsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  conversation: DirectConversation
}

interface SelectedParticipant {
  userId: string
  name: string
  email: string
}

export function AddParticipantsDialog({ open, onOpenChange, conversation }: AddParticipantsDialogProps): JSX.Element {
  const [selectedParticipants, setSelectedParticipants] = useState<SelectedParticipant[]>([])
  const [searchOpen, setSearchOpen] = useState(false)

  const { data: teamMembersData, isLoading: isLoadingMembers } = useTeamMembers()
  const addParticipants = useAddParticipants()

  const teamMembers = teamMembersData?.members || []

  // Filter out existing participants and already selected ones
  const existingParticipantIds = new Set(conversation.participants?.map((p) => p.userId) || [])
  const selectedIds = new Set(selectedParticipants.map((p) => p.userId))

  const availableMembers = teamMembers.filter(
    (m) => !existingParticipantIds.has(m.user.id) && !selectedIds.has(m.user.id)
  )

  function handleSelect(member: (typeof teamMembers)[0]): void {
    setSelectedParticipants((prev) => [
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
    setSelectedParticipants((prev) => prev.filter((p) => p.userId !== userId))
  }

  async function handleSubmit(): Promise<void> {
    if (selectedParticipants.length === 0) return

    try {
      const userIds = selectedParticipants.map((p) => p.userId)
      await addParticipants.mutateAsync({
        conversationId: conversation.id,
        data: { userIds },
      })
      toast.success(
        `Added ${selectedParticipants.length} participant${selectedParticipants.length > 1 ? 's' : ''} to the conversation`
      )
      setSelectedParticipants([])
      onOpenChange(false)
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to add participants'))
    }
  }

  function handleOpenChange(newOpen: boolean): void {
    if (!newOpen) {
      setSelectedParticipants([])
      setSearchOpen(false)
    }
    onOpenChange(newOpen)
  }

  function getMemberInitials(firstName: string, lastName: string): string {
    const name = getFullName(firstName, lastName)
    return getInitials(name)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Add Participants</DialogTitle>
          <DialogDescription>Select team members to add to this conversation.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Selected participants as badges */}
          {selectedParticipants.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {selectedParticipants.map((participant) => (
                <Badge key={participant.userId} variant="secondary" className="gap-1 pr-1">
                  {participant.name}
                  <button
                    type="button"
                    onClick={() => handleRemove(participant.userId)}
                    className="ml-1 rounded-full hover:bg-muted"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}

          {/* Participant selector */}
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
          <Button onClick={handleSubmit} disabled={selectedParticipants.length === 0 || addParticipants.isPending}>
            {addParticipants.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Add {selectedParticipants.length > 0 && `(${selectedParticipants.length})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
