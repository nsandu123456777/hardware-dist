/**
 * MultiAssigneeSelector
 *
 * Multi-select component for assigning multiple team members to a deal.
 * Features:
 * - Search through team members
 * - Assign roles to each assignee
 * - Mark one assignee as primary (owner)
 * - Badge display for selected assignees
 * - For automotive tenants: filters by user's accessible branches
 */

import { useState, useMemo } from 'react'
import { Check, ChevronsUpDown, Star, Users, X } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Loader2 } from 'lucide-react'
import { useTeamMembers } from '@/hooks/api/useTeamMembers'
import { useMultipleBranchesStaff } from '@/hooks/api/useBranches'
import { useBranchAccess } from '@/hooks/useBranchAccess'
import type { DealAssigneeInput } from '@/types/api'

interface TeamMember {
  id: string
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
}

interface MultiAssigneeSelectorProps {
  /** Currently selected assignees */
  value: DealAssigneeInput[]
  /** Callback when selection changes */
  onChange: (assignees: DealAssigneeInput[]) => void
  /** Placeholder text */
  placeholder?: string
  /** Disable the selector */
  disabled?: boolean
  /** Additional class names */
  className?: string
}

export function MultiAssigneeSelector({
  value,
  onChange,
  placeholder = 'Add team members...',
  disabled = false,
  className,
}: MultiAssigneeSelectorProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null)
  const [roleInput, setRoleInput] = useState('')

  // Get branch access for filtering
  const { branchIds, canViewAllBranches } = useBranchAccess()

  // Fetch team members (all tenant members)
  const { data: teamMembersData, isLoading: isLoadingTeam } = useTeamMembers()
  // Memoize to prevent dependency changes on every render
  const allTeamMembers = useMemo<TeamMember[]>(() => teamMembersData?.members || [], [teamMembersData?.members])

  // Fetch branch staff for filtering (only for non-corporate users)
  const shouldFilterByBranch = !canViewAllBranches && branchIds.length > 0
  const { data: branchStaff, isLoading: isLoadingBranchStaff } = useMultipleBranchesStaff(branchIds, {
    enabled: shouldFilterByBranch,
  })

  // Filter team members by branch for automotive users
  const teamMembers = useMemo(() => {
    if (!shouldFilterByBranch || !branchStaff) {
      return allTeamMembers
    }
    // Create a set of user IDs from branch staff
    const branchUserIds = new Set(branchStaff.map((s) => s.userId))
    return allTeamMembers.filter((m) => branchUserIds.has(m.user.id))
  }, [allTeamMembers, branchStaff, shouldFilterByBranch])

  const isLoading = isLoadingTeam || (shouldFilterByBranch && isLoadingBranchStaff)

  // Filter team members based on search
  const filteredMembers = useMemo(() => {
    let filtered = teamMembers

    // Filter by search term
    if (search) {
      const query = search.toLowerCase()
      filtered = filtered.filter(
        (m) =>
          m.user.firstName.toLowerCase().includes(query) ||
          m.user.lastName.toLowerCase().includes(query) ||
          m.user.email.toLowerCase().includes(query)
      )
    }

    // Exclude already selected members
    const selectedIds = new Set(value.map((v) => v.userId))
    filtered = filtered.filter((m) => !selectedIds.has(m.user.id))

    return filtered
  }, [teamMembers, search, value])

  // Get selected assignee details
  const selectedAssignees = useMemo(() => {
    return value
      .map((v) => {
        const member = teamMembers.find((m) => m.user.id === v.userId)
        return member ? { ...v, member } : null
      })
      .filter((a): a is DealAssigneeInput & { member: TeamMember } => a !== null)
  }, [value, teamMembers])

  const handleSelect = (userId: string) => {
    // If no assignees selected yet, make this one primary
    const isPrimary = value.length === 0
    onChange([...value, { userId, isPrimary }])
    setSearch('')
  }

  const handleRemove = (userId: string) => {
    const newValue = value.filter((v) => v.userId !== userId)
    // If we removed the primary and there are still assignees, make the first one primary
    if (newValue.length > 0 && !newValue.some((v) => v.isPrimary)) {
      newValue[0] = { ...newValue[0], isPrimary: true }
    }
    onChange(newValue)
  }

  const handleSetPrimary = (userId: string) => {
    onChange(
      value.map((v) => ({
        ...v,
        isPrimary: v.userId === userId,
      }))
    )
  }

  const handleRoleEdit = (userId: string) => {
    const assignee = value.find((v) => v.userId === userId)
    setRoleInput(assignee?.role || '')
    setEditingRoleId(userId)
  }

  const handleRoleSave = () => {
    if (editingRoleId) {
      onChange(value.map((v) => (v.userId === editingRoleId ? { ...v, role: roleInput.trim() || undefined } : v)))
      setEditingRoleId(null)
      setRoleInput('')
    }
  }

  const getDisplayName = (user: { firstName: string; lastName: string }) => {
    return `${user.firstName} ${user.lastName}`
  }

  return (
    <div className={cn('space-y-2', className)}>
      {/* Selected assignees as badges */}
      {selectedAssignees.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selectedAssignees.map(({ userId, isPrimary, role, member }) => (
            <Badge
              key={userId}
              variant={isPrimary ? 'default' : 'secondary'}
              className="flex items-center gap-1 py-1 px-2"
            >
              {isPrimary && <Star className="h-3 w-3 fill-current" />}
              <Users className="h-3 w-3" />
              <span className="max-w-[150px] truncate">{getDisplayName(member.user)}</span>
              {editingRoleId === userId ? (
                <Input
                  value={roleInput}
                  onChange={(e) => setRoleInput(e.target.value)}
                  onBlur={handleRoleSave}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleRoleSave()
                    } else if (e.key === 'Escape') {
                      setEditingRoleId(null)
                      setRoleInput('')
                    }
                  }}
                  placeholder="Role..."
                  className="h-5 w-20 text-xs px-1"
                  autoFocus
                />
              ) : role ? (
                <button
                  onClick={() => handleRoleEdit(userId)}
                  className="text-xs opacity-70 hover:opacity-100 px-1 rounded hover:bg-black/10"
                >
                  ({role})
                </button>
              ) : (
                <button
                  onClick={() => handleRoleEdit(userId)}
                  className="text-xs opacity-50 hover:opacity-100 px-1 rounded hover:bg-black/10"
                >
                  +role
                </button>
              )}
              {!isPrimary && (
                <button
                  onClick={() => handleSetPrimary(userId)}
                  className="opacity-50 hover:opacity-100"
                  title="Set as primary owner"
                >
                  <Star className="h-3 w-3" />
                </button>
              )}
              <button
                onClick={() => handleRemove(userId)}
                className="opacity-50 hover:opacity-100"
                title="Remove assignee"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}

      {/* Add assignees popover */}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-label="Add team members"
            disabled={disabled}
            className={cn('h-10 w-full justify-between px-3 font-normal hover:bg-background', 'text-muted-foreground')}
          >
            <span className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              {placeholder}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput placeholder="Search team members..." value={search} onValueChange={setSearch} />
            <CommandList>
              {isLoading ? (
                <div className="flex items-center justify-center py-6">
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <>
                  <CommandEmpty>
                    <div className="text-center py-2">
                      <p className="text-sm text-muted-foreground">
                        {value.length > 0 && filteredMembers.length === 0
                          ? 'All team members are already assigned.'
                          : 'No team members found.'}
                      </p>
                    </div>
                  </CommandEmpty>
                  <CommandGroup>
                    {filteredMembers.map((member) => (
                      <CommandItem
                        key={member.user.id}
                        value={member.user.id}
                        onSelect={() => handleSelect(member.user.id)}
                      >
                        <Check className="mr-2 h-4 w-4 opacity-0" />
                        <Users className="mr-2 h-4 w-4 text-muted-foreground" />
                        <div className="flex flex-col min-w-0">
                          <span className="truncate">{getDisplayName(member.user)}</span>
                          <span className="text-xs text-muted-foreground truncate">{member.user.email}</span>
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Helper text */}
      {value.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {value.length} assignee{value.length !== 1 ? 's' : ''}.
          {value.find((v) => v.isPrimary) && ' Primary owner marked with star.'}
        </p>
      )}
      {shouldFilterByBranch && teamMembers.length > 0 && value.length === 0 && (
        <p className="text-xs text-muted-foreground">
          Showing {teamMembers.length} team member{teamMembers.length !== 1 ? 's' : ''} from your branch
          {branchIds.length > 1 ? 'es' : ''}.
        </p>
      )}
    </div>
  )
}
