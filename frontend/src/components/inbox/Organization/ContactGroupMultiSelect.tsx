import { useState } from 'react'
import { Check, ChevronsUpDown, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/utils/cn'
import { useContactGroups } from '@/hooks/api/useContactGroups'
import type { ContactGroup } from '@/types/api'

interface ContactGroupMultiSelectProps {
  value: string[]
  onChange: (value: string[]) => void
  placeholder?: string
}

export function ContactGroupMultiSelect({
  value = [],
  onChange,
  placeholder = 'Select contact groups...',
}: ContactGroupMultiSelectProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')

  const { data: groups = [], isLoading } = useContactGroups()

  // Filter groups by search
  const filteredGroups = groups.filter((group: ContactGroup) => group.name.toLowerCase().includes(search.toLowerCase()))

  // Get selected group objects for display
  const selectedGroups = groups.filter((g: ContactGroup) => value.includes(g.id))

  const toggleGroup = (groupId: string) => {
    if (value.includes(groupId)) {
      onChange(value.filter((id) => id !== groupId))
    } else {
      onChange([...value, groupId])
    }
  }

  const removeGroup = (groupId: string) => {
    onChange(value.filter((id) => id !== groupId))
  }

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between">
            {value.length === 0 ? (
              <span className="text-muted-foreground">{placeholder}</span>
            ) : (
              <span>{value.length} group(s) selected</span>
            )}
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[300px] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput placeholder="Search groups..." value={search} onValueChange={setSearch} />
            <CommandList>
              {isLoading ? (
                <div className="py-6 text-center text-sm text-muted-foreground">Loading groups...</div>
              ) : filteredGroups.length === 0 ? (
                <CommandEmpty>No groups found.</CommandEmpty>
              ) : (
                <CommandGroup>
                  {filteredGroups.map((group) => (
                    <CommandItem key={group.id} value={group.id} onSelect={() => toggleGroup(group.id)}>
                      <div className="flex items-center gap-2 flex-1">
                        <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: group.color }} />
                        <span className="truncate">{group.name}</span>
                        {group.memberCount !== undefined && (
                          <span className="text-xs text-muted-foreground ml-auto">{group.memberCount} members</span>
                        )}
                      </div>
                      <Check
                        className={cn('ml-2 h-4 w-4 shrink-0', value.includes(group.id) ? 'opacity-100' : 'opacity-0')}
                      />
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Selected groups badges */}
      {selectedGroups.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {selectedGroups.map((group) => (
            <Badge key={group.id} variant="secondary" className="gap-1">
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: group.color }} />
              {group.name}
              <button type="button" onClick={() => removeGroup(group.id)} className="ml-1 hover:text-destructive">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}
