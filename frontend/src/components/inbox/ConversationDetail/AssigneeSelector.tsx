/**
 * AssigneeSelector Component
 *
 * Dropdown selector for assigning conversations to team members.
 * Used in ConversationHeader to show and manage conversation assignment.
 */

import { useState, useMemo } from 'react'
import { Check, ChevronsUpDown, User, UserX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { cn } from '@/utils/cn'
import type { User as UserType } from '@/hooks/api/useInbox'
import type { TeamMember } from '@/hooks/api/useTeamMembers'

interface AssigneeSelectorProps {
  conversationId: string
  currentAssigneeId: string | null
  currentAssignee: UserType | null
  teamMembers: TeamMember[]
  currentUserId?: string
  onAssign: (userId: string | null) => void
  isUpdating?: boolean
}

function getInitials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
}

export function AssigneeSelector({
  currentAssigneeId,
  currentAssignee,
  teamMembers,
  currentUserId,
  onAssign,
  isUpdating = false,
}: AssigneeSelectorProps) {
  const [open, setOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  // Filter team members by search query
  const filteredMembers = useMemo(() => {
    if (!searchQuery.trim()) return teamMembers

    const query = searchQuery.toLowerCase()
    return teamMembers.filter((m) => {
      const fullName = `${m.user.firstName} ${m.user.lastName}`.toLowerCase()
      const email = m.user.email.toLowerCase()
      return fullName.includes(query) || email.includes(query)
    })
  }, [teamMembers, searchQuery])

  // Check if current user is the assignee
  const isAssignedToMe = currentAssigneeId === currentUserId

  // Check if unassigned
  const isUnassigned = !currentAssigneeId

  const handleSelect = (userId: string | null) => {
    onAssign(userId)
    setOpen(false)
    setSearchQuery('')
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" role="combobox" aria-expanded={open} className="h-9 gap-2 px-3" disabled={isUpdating}>
          {currentAssignee ? (
            <>
              <Avatar className="h-5 w-5">
                <AvatarFallback className="text-[10px]">
                  {getInitials(currentAssignee.firstName, currentAssignee.lastName)}
                </AvatarFallback>
              </Avatar>
              <span className="truncate max-w-[120px]">
                {isAssignedToMe ? 'Me' : `${currentAssignee.firstName} ${currentAssignee.lastName}`}
              </span>
            </>
          ) : (
            <>
              <User className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Unassigned</span>
            </>
          )}
          <ChevronsUpDown className="ml-1 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[280px] p-0" align="end">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Search team members..." value={searchQuery} onValueChange={setSearchQuery} />
          <CommandList>
            <CommandEmpty>
              <div className="flex flex-col items-center gap-2 py-4 text-muted-foreground">
                <User className="h-8 w-8 opacity-50" />
                <span className="text-sm">No team members found</span>
              </div>
            </CommandEmpty>

            {/* Quick action: Assign to me (only show when unassigned) */}
            {isUnassigned && currentUserId && (
              <>
                <CommandGroup>
                  <CommandItem onSelect={() => handleSelect(currentUserId)} className="flex items-center gap-2 py-2">
                    <User className="h-4 w-4 text-primary" />
                    <span className="font-medium text-primary">Assign to me</span>
                  </CommandItem>
                </CommandGroup>
                <CommandSeparator />
              </>
            )}

            {/* Team members list */}
            <CommandGroup heading="Team Members">
              {filteredMembers.map((member) => (
                <CommandItem
                  key={member.user.id}
                  value={member.user.id}
                  onSelect={() => handleSelect(member.user.id)}
                  className="flex items-center gap-2 py-2"
                >
                  <Avatar className="h-7 w-7">
                    <AvatarImage src={member.user.avatar || undefined} />
                    <AvatarFallback className="text-xs">
                      {getInitials(member.user.firstName, member.user.lastName)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="font-medium truncate">
                      {member.user.id === currentUserId ? 'Me' : `${member.user.firstName} ${member.user.lastName}`}
                    </span>
                    <span className="text-xs text-muted-foreground truncate">{member.user.email}</span>
                  </div>
                  <Check
                    className={cn(
                      'ml-auto h-4 w-4 shrink-0',
                      currentAssigneeId === member.user.id ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                </CommandItem>
              ))}
            </CommandGroup>

            {/* Unassign option (only show when assigned) */}
            {!isUnassigned && (
              <>
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem
                    onSelect={() => handleSelect(null)}
                    className="flex items-center gap-2 py-2 text-muted-foreground"
                  >
                    <UserX className="h-4 w-4" />
                    <span>Unassign</span>
                  </CommandItem>
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
