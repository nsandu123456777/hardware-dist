import { Check, ChevronsUpDown, Building2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Badge } from '@/components/ui/badge'
import { useBranchContext } from '@/contexts/BranchContext'
import { useState } from 'react'

export function BranchSelector() {
  const { branches, activeBranch, setActiveBranch, isCorporateUser } = useBranchContext()
  const [open, setOpen] = useState(false)

  // Corporate users don't need branch selector
  if (isCorporateUser) {
    return (
      <Badge variant="outline" className="gap-1">
        <Building2 className="h-3 w-3" />
        Corporate
      </Badge>
    )
  }

  // Single branch users show static badge
  if (branches.length === 1 && activeBranch) {
    return (
      <Badge variant="outline" className="gap-1">
        <Building2 className="h-3 w-3" />
        {activeBranch.branch.name}
      </Badge>
    )
  }

  // Multi-branch users get selector
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" role="combobox" aria-expanded={open} className="w-[200px] justify-between">
          <Building2 className="h-4 w-4 mr-2 shrink-0" />
          {activeBranch ? activeBranch.branch.name : 'Select branch...'}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[200px] p-0">
        <Command>
          <CommandInput placeholder="Search branches..." />
          <CommandEmpty>No branch found.</CommandEmpty>
          <CommandGroup>
            {branches.map((branch) => (
              <CommandItem
                key={branch.branchId}
                value={branch.branch.name}
                onSelect={() => {
                  setActiveBranch(branch.branchId)
                  setOpen(false)
                }}
              >
                <Check
                  className={cn(
                    'mr-2 h-4 w-4',
                    activeBranch?.branchId === branch.branchId ? 'opacity-100' : 'opacity-0'
                  )}
                />
                <div className="flex flex-col">
                  <span>{branch.branch.name}</span>
                  {branch.isPrimary && <span className="text-xs text-muted-foreground">Primary</span>}
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
