/**
 * DealCombobox
 *
 * A searchable combobox for selecting deals.
 * Features:
 * - Search through existing deals
 * - Optional filtering by company or contact
 * - Shows deal value and stage
 * - Clear selection option
 * - Keyboard navigation support
 *
 * Uses shadcn/ui Command + Popover pattern.
 */

import { useState, useEffect, useMemo } from 'react'
import { Check, ChevronsUpDown, Briefcase, X } from 'lucide-react'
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
import { Loader2 } from 'lucide-react'
import { useDeals } from '@/hooks/api/useDeals'
import type { Deal } from '@/types/api'
import { formatCurrency } from './types'

interface DealComboboxProps {
  /** Currently selected deal ID */
  value?: string | null
  /** Callback when selection changes */
  onChange: (dealId: string | null, deal?: Deal) => void
  /** Filter deals by company ID */
  companyId?: string | null
  /** Filter deals by contact ID */
  contactId?: string | null
  /** Placeholder text */
  placeholder?: string
  /** Disable the combobox */
  disabled?: boolean
  /** Allow clearing the selection */
  allowClear?: boolean
  /** Additional class names */
  className?: string
}

export function DealCombobox({
  value,
  onChange,
  companyId,
  contactId,
  placeholder = 'Select deal...',
  disabled = false,
  allowClear = true,
  className,
}: DealComboboxProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')

  // Fetch deals - using limit of 100 for dropdown
  const { data: dealsData, isLoading } = useDeals({ limit: 100 })
  // Memoize to prevent dependency changes on every render
  const deals = useMemo(() => dealsData?.data || [], [dealsData?.data])

  // Find selected deal for display
  const selectedDeal = deals.find((d) => d.id === value)

  // Filter deals based on search and optionally by company/contact
  const filteredDeals = useMemo(() => {
    let filtered = deals

    // Filter by company if specified
    if (companyId) {
      filtered = filtered.filter((d) => d.companyId === companyId)
    }

    // Filter by contact if specified
    if (contactId) {
      filtered = filtered.filter((d) => d.contactId === contactId)
    }

    // Filter by search term
    if (search) {
      const query = search.toLowerCase()
      filtered = filtered.filter(
        (d) =>
          d.name.toLowerCase().includes(query) ||
          d.company?.name.toLowerCase().includes(query) ||
          d.contact?.firstName.toLowerCase().includes(query) ||
          d.contact?.lastName.toLowerCase().includes(query)
      )
    }

    return filtered
  }, [deals, companyId, contactId, search])

  // Reset search when popover closes
  useEffect(() => {
    if (!open) {
      setSearch('')
    }
  }, [open])

  const handleSelect = (dealId: string) => {
    const deal = deals.find((d) => d.id === dealId)
    onChange(dealId, deal)
    setOpen(false)
  }

  const handleClear = () => {
    onChange(null)
    setOpen(false)
  }

  const getEmptyMessage = () => {
    if (companyId && contactId && deals.length > 0 && filteredDeals.length === 0) {
      return 'No deals for this contact at this company.'
    }
    if (companyId && deals.length > 0 && filteredDeals.length === 0) {
      return 'No deals for this company.'
    }
    if (contactId && deals.length > 0 && filteredDeals.length === 0) {
      return 'No deals for this contact.'
    }
    return 'No deals found.'
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label="Select deal"
          disabled={disabled}
          className={cn(
            'h-10 w-full justify-between px-3 font-normal hover:bg-background',
            !selectedDeal && 'text-muted-foreground',
            className
          )}
        >
          <span className="flex items-center gap-2 truncate">
            {selectedDeal ? (
              <>
                <Briefcase className="h-4 w-4 shrink-0" />
                <span className="truncate">{selectedDeal.name}</span>
              </>
            ) : (
              placeholder
            )}
          </span>
          {allowClear && selectedDeal ? (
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
          <CommandInput placeholder="Search deals..." value={search} onValueChange={setSearch} />
          <CommandList>
            {isLoading ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                <CommandEmpty>
                  <div className="text-center py-2">
                    <p className="text-sm text-muted-foreground">{getEmptyMessage()}</p>
                  </div>
                </CommandEmpty>
                <CommandGroup>
                  {filteredDeals.map((deal) => (
                    <CommandItem key={deal.id} value={deal.id} onSelect={() => handleSelect(deal.id)}>
                      <Check className={cn('mr-2 h-4 w-4', value === deal.id ? 'opacity-100' : 'opacity-0')} />
                      <Briefcase className="mr-2 h-4 w-4 text-muted-foreground" />
                      <div className="flex flex-col min-w-0 flex-1">
                        <span className="truncate">{deal.name}</span>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>{formatCurrency(deal.value)}</span>
                          {deal.stage && (
                            <>
                              <span>•</span>
                              <span>{deal.stage.name}</span>
                            </>
                          )}
                        </div>
                      </div>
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
