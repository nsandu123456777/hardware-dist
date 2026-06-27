/**
 * PartCombobox
 *
 * A searchable combobox for selecting parts with cross-branch visibility.
 * Features:
 * - Search through parts across all branches
 * - Shows stock availability per branch
 * - Indicates when a part requires inter-branch transfer
 * - Shows part details (number, brand, price, stock)
 */

import { useState, useEffect } from 'react'
import { Check, ChevronsUpDown, Package, X, MapPin, ArrowRight, Loader2 } from 'lucide-react'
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
import { useParts } from '@/hooks/api/useParts'
import { useBranchContext } from '@/contexts/BranchContext'
import type { Part } from '@/types/part'
import { formatCurrency } from '@/utils/format'

export interface PartSelection {
  part: Part
  sourceBranchId: string
  sourceBranchName: string
  requiresTransfer: boolean
}

interface PartComboboxProps {
  value?: string | null
  onChange: (selection: PartSelection | null) => void
  placeholder?: string
  disabled?: boolean
  className?: string
}

export function PartCombobox({
  value,
  onChange,
  placeholder = 'Search parts...',
  disabled = false,
  className,
}: PartComboboxProps): JSX.Element {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const { activeBranch } = useBranchContext()

  // Fetch parts - include all branches for cross-branch visibility
  const { data: partsData, isLoading } = useParts({
    search: search || undefined,
    status: ['ACTIVE'],
    limit: 50,
  })
  const parts = partsData?.data || []

  // Find selected part for display
  const selectedPart = parts.find((p) => p.id === value)

  // Reset search when popover closes
  useEffect(() => {
    if (!open) {
      setSearch('')
    }
  }, [open])

  function handleSelect(part: Part): void {
    const isCurrentBranch = part.branchId === activeBranch?.branchId
    onChange({
      part,
      sourceBranchId: part.branchId,
      sourceBranchName: part.branch?.name || 'Unknown Branch',
      requiresTransfer: !isCurrentBranch,
    })
    setOpen(false)
  }

  function handleClear(): void {
    onChange(null)
    setOpen(false)
  }

  // Group parts by whether they're from current branch
  const currentBranchParts = parts.filter((p) => p.branchId === activeBranch?.branchId)
  const otherBranchParts = parts.filter((p) => p.branchId !== activeBranch?.branchId)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label="Select part"
          disabled={disabled}
          className={cn(
            'h-10 w-full justify-between px-3 font-normal hover:bg-background',
            !selectedPart && 'text-muted-foreground',
            className
          )}
        >
          <span className="flex items-center gap-2 truncate">
            {selectedPart ? (
              <>
                <Package className="h-4 w-4 shrink-0" />
                <span className="truncate">{selectedPart.partName}</span>
              </>
            ) : (
              <>
                <Package className="h-4 w-4 shrink-0 opacity-50" />
                {placeholder}
              </>
            )}
          </span>
          {selectedPart ? (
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
      <PopoverContent className="w-[400px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search by part name, number, or brand..."
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            {isLoading ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                <CommandEmpty>
                  <div className="text-center py-2">
                    <p className="text-sm text-muted-foreground">No parts found.</p>
                    <p className="text-xs text-muted-foreground mt-1">Try a different search term</p>
                  </div>
                </CommandEmpty>

                {/* Current Branch Parts */}
                {currentBranchParts.length > 0 && (
                  <CommandGroup
                    heading={
                      <span className="flex items-center gap-1.5">
                        <MapPin className="h-3 w-3" />
                        {activeBranch?.branch?.name || 'Your Branch'}
                      </span>
                    }
                  >
                    {currentBranchParts.map((part) => (
                      <PartCommandItem
                        key={part.id}
                        part={part}
                        isSelected={value === part.id}
                        isCurrentBranch={true}
                        onSelect={() => handleSelect(part)}
                      />
                    ))}
                  </CommandGroup>
                )}

                {/* Other Branch Parts */}
                {otherBranchParts.length > 0 && (
                  <>
                    {currentBranchParts.length > 0 && <CommandSeparator />}
                    <CommandGroup
                      heading={
                        <span className="flex items-center gap-1.5">
                          <ArrowRight className="h-3 w-3" />
                          Other Branches
                        </span>
                      }
                    >
                      {otherBranchParts.map((part) => (
                        <PartCommandItem
                          key={part.id}
                          part={part}
                          isSelected={value === part.id}
                          isCurrentBranch={false}
                          onSelect={() => handleSelect(part)}
                        />
                      ))}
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

interface PartCommandItemProps {
  part: Part
  isSelected: boolean
  isCurrentBranch: boolean
  onSelect: () => void
}

function PartCommandItem({ part, isSelected, isCurrentBranch, onSelect }: PartCommandItemProps): JSX.Element {
  const hasStock = part.quantityAvailable > 0

  return (
    <CommandItem value={part.id} onSelect={onSelect} disabled={!hasStock} className={cn(!hasStock && 'opacity-50')}>
      <Check className={cn('mr-2 h-4 w-4', isSelected ? 'opacity-100' : 'opacity-0')} />
      <Package className="mr-2 h-4 w-4 text-muted-foreground" />
      <div className="flex flex-col min-w-0 flex-1">
        <span className="truncate">{part.partName}</span>
        <span className="text-xs text-muted-foreground flex items-center gap-2">
          <span>{part.partNumber}</span>
          <span className="text-muted-foreground/50">|</span>
          <span>{part.brand}</span>
          {!isCurrentBranch && part.branch && (
            <>
              <span className="text-muted-foreground/50">|</span>
              <span className="text-amber-600">{part.branch.name}</span>
            </>
          )}
        </span>
      </div>
      <div className="flex items-center gap-2 ml-2">
        <Badge
          variant={hasStock ? 'secondary' : 'outline'}
          className={cn('text-[10px] h-5 px-1.5', !hasStock && 'text-red-600')}
        >
          {hasStock ? `${part.quantityAvailable} in stock` : 'Out of stock'}
        </Badge>
        <span className="text-sm font-medium">{formatCurrency(part.retailPrice)}</span>
      </div>
    </CommandItem>
  )
}
