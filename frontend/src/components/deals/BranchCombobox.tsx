/**
 * BranchCombobox
 *
 * A searchable combobox for selecting a branch in forms.
 * Features:
 * - For single-branch users: auto-selects their branch, shows as read-only
 * - For multi-branch users: allows selection from their accessible branches
 * - For corporate users: allows selection from all branches
 * - Auto-fills on mount with user's primary branch
 *
 * Uses shadcn/ui Command + Popover pattern.
 */

import { useState, useEffect } from 'react'
import { Check, ChevronsUpDown, Building2, X } from 'lucide-react'
import { cn } from '@/utils/cn'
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
import { Badge } from '@/components/ui/badge'
import { Loader2 } from 'lucide-react'
import { useBranches } from '@/hooks/api/useBranches'
import { useBranchAccess } from '@/hooks/useBranchAccess'

interface BranchComboboxProps {
  /** Currently selected branch ID */
  value?: string | null
  /** Callback when selection changes */
  onChange: (branchId: string | null) => void
  /** Placeholder text */
  placeholder?: string
  /** Disable the combobox */
  disabled?: boolean
  /** Allow clearing the selection */
  allowClear?: boolean
  /** Additional class names */
  className?: string
  /** Auto-fill with user's primary branch on mount */
  autoFill?: boolean
}

export function BranchCombobox({
  value,
  onChange,
  placeholder = 'Select branch...',
  disabled = false,
  allowClear = true,
  className,
  autoFill = true,
}: BranchComboboxProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')

  // Get user's branch access info
  const { branchIds, primaryBranchId, canViewAllBranches } = useBranchAccess()

  // Fetch all branches (will be filtered by user's access)
  const { data: branchesData, isLoading } = useBranches({ limit: 100, isActive: true })
  const allBranches = branchesData?.data || []

  // Filter branches based on user's access
  const accessibleBranches = canViewAllBranches ? allBranches : allBranches.filter((b) => branchIds.includes(b.id))

  // Filter by search
  const filteredBranches = search
    ? accessibleBranches.filter(
        (b) =>
          b.name.toLowerCase().includes(search.toLowerCase()) || b.code.toLowerCase().includes(search.toLowerCase())
      )
    : accessibleBranches

  // Find selected branch for display
  const selectedBranch = accessibleBranches.find((b) => b.id === value)

  // Single branch user - auto-select and disable
  const isSingleBranchUser = !canViewAllBranches && branchIds.length === 1

  // Auto-fill with primary branch on mount
  useEffect(() => {
    if (autoFill && !value && primaryBranchId) {
      onChange(primaryBranchId)
    }
  }, [autoFill, value, primaryBranchId, onChange])

  // Reset search when popover closes
  useEffect(() => {
    if (!open) {
      setSearch('')
    }
  }, [open])

  const handleSelect = (branchId: string) => {
    onChange(branchId)
    setOpen(false)
  }

  const handleClear = () => {
    onChange(null)
    setOpen(false)
  }

  // Single branch user: show read-only badge
  if (isSingleBranchUser && selectedBranch) {
    return (
      <Badge variant="secondary" className="h-10 px-3 justify-start gap-2 font-normal">
        <Building2 className="h-4 w-4" />
        {selectedBranch.name}
      </Badge>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label="Select branch"
          disabled={disabled || isSingleBranchUser}
          className={cn(
            'h-10 w-full justify-between px-3 font-normal hover:bg-background',
            !selectedBranch && 'text-muted-foreground',
            className
          )}
        >
          <span className="flex items-center gap-2 truncate">
            {selectedBranch ? (
              <>
                <Building2 className="h-4 w-4 shrink-0" />
                <span className="truncate">{selectedBranch.name}</span>
              </>
            ) : (
              <>
                <Building2 className="h-4 w-4 shrink-0 opacity-50" />
                {placeholder}
              </>
            )}
          </span>
          {allowClear && selectedBranch && !isSingleBranchUser ? (
            <X
              className="ml-2 h-4 w-4 shrink-0 opacity-50 hover:opacity-100"
              onClick={(e) => {
                e.stopPropagation()
                handleClear()
              }}
            />
          ) : (
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Search branches..." value={search} onValueChange={setSearch} />
          <CommandList>
            {isLoading ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                <CommandEmpty>
                  <div className="text-center py-2">
                    <p className="text-sm text-muted-foreground">No branches found.</p>
                  </div>
                </CommandEmpty>
                <CommandGroup>
                  {filteredBranches.map((branch) => (
                    <CommandItem key={branch.id} value={branch.id} onSelect={() => handleSelect(branch.id)}>
                      <Check className={cn('mr-2 h-4 w-4', value === branch.id ? 'opacity-100' : 'opacity-0')} />
                      <Building2 className="mr-2 h-4 w-4 text-muted-foreground" />
                      <div className="flex flex-col min-w-0 flex-1">
                        <span className="truncate">{branch.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {branch.code}
                          {branch.city && ` • ${branch.city}`}
                        </span>
                      </div>
                      {branch.id === primaryBranchId && (
                        <Badge variant="outline" className="ml-2 text-xs">
                          Primary
                        </Badge>
                      )}
                    </CommandItem>
                  ))}
                </CommandGroup>
                {allowClear && value && (
                  <>
                    <CommandSeparator />
                    <CommandGroup>
                      <CommandItem onSelect={handleClear} className="text-muted-foreground">
                        <X className="mr-2 h-4 w-4" />
                        Clear selection
                      </CommandItem>
                    </CommandGroup>
                  </>
                )}
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
