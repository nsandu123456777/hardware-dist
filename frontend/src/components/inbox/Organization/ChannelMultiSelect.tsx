import { useState } from 'react'
import { Check, ChevronsUpDown, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/utils/cn'

// Channel options based on ConversationChannel enum
const CHANNEL_OPTIONS = [
  { value: 'email', label: 'Email' },
  { value: 'sms', label: 'SMS' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'webchat', label: 'Web Chat' },
] as const

interface ChannelMultiSelectProps {
  value: string[]
  onChange: (value: string[]) => void
  placeholder?: string
}

export function ChannelMultiSelect({
  value = [],
  onChange,
  placeholder = 'Select channels...',
}: ChannelMultiSelectProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')

  // Filter channels by search
  const filteredChannels = CHANNEL_OPTIONS.filter((channel) =>
    channel.label.toLowerCase().includes(search.toLowerCase())
  )

  // Get selected channel objects for display
  const selectedChannels = CHANNEL_OPTIONS.filter((c) => value.includes(c.value))

  const toggleChannel = (channelValue: string) => {
    if (value.includes(channelValue)) {
      onChange(value.filter((v) => v !== channelValue))
    } else {
      onChange([...value, channelValue])
    }
  }

  const removeChannel = (channelValue: string) => {
    onChange(value.filter((v) => v !== channelValue))
  }

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between">
            {value.length === 0 ? (
              <span className="text-muted-foreground">{placeholder}</span>
            ) : (
              <span>{value.length} channel(s) selected</span>
            )}
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[250px] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput placeholder="Search channels..." value={search} onValueChange={setSearch} />
            <CommandList>
              {filteredChannels.length === 0 ? (
                <CommandEmpty>No channels found.</CommandEmpty>
              ) : (
                <CommandGroup>
                  {filteredChannels.map((channel) => (
                    <CommandItem
                      key={channel.value}
                      value={channel.value}
                      onSelect={() => toggleChannel(channel.value)}
                    >
                      <span className="flex-1">{channel.label}</span>
                      <Check
                        className={cn('ml-2 h-4 w-4', value.includes(channel.value) ? 'opacity-100' : 'opacity-0')}
                      />
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Selected channels badges */}
      {selectedChannels.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {selectedChannels.map((channel) => (
            <Badge key={channel.value} variant="secondary" className="gap-1">
              {channel.label}
              <button
                type="button"
                onClick={() => removeChannel(channel.value)}
                className="ml-1 hover:text-destructive"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}
