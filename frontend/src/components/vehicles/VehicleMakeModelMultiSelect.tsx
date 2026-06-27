import { useState, useEffect } from 'react'
import { Check, ChevronsUpDown, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/utils/cn'
import { useVehicleMakes, useVehicleModels } from '@/hooks/api/useVehicles'

interface VehicleMakeMultiSelectProps {
  value: string[]
  onChange: (value: string[]) => void
  placeholder?: string
}

export function VehicleMakeMultiSelect({
  value = [],
  onChange,
  placeholder = 'Select makes...',
}: VehicleMakeMultiSelectProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const { data: makes = [], isLoading } = useVehicleMakes()

  const filteredMakes = makes.filter((make) => make.toLowerCase().includes(search.toLowerCase()))

  const toggleMake = (make: string) => {
    if (value.includes(make)) {
      onChange(value.filter((v) => v !== make))
    } else {
      onChange([...value, make])
    }
  }

  const removeMake = (make: string) => {
    onChange(value.filter((v) => v !== make))
  }

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-full justify-between font-normal"
            disabled={isLoading}
          >
            {isLoading ? (
              <span className="text-muted-foreground">Loading...</span>
            ) : value.length === 0 ? (
              <span className="text-muted-foreground">{placeholder}</span>
            ) : (
              <span>{value.length} make(s) selected</span>
            )}
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[250px] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput placeholder="Search makes..." value={search} onValueChange={setSearch} />
            <CommandList>
              {filteredMakes.length === 0 ? (
                <CommandEmpty>{makes.length === 0 ? 'No vehicles in inventory' : 'No makes found'}</CommandEmpty>
              ) : (
                <CommandGroup>
                  {filteredMakes.map((make) => (
                    <CommandItem key={make} value={make} onSelect={() => toggleMake(make)}>
                      <span className="flex-1">{make}</span>
                      <Check className={cn('ml-2 h-4 w-4', value.includes(make) ? 'opacity-100' : 'opacity-0')} />
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {value.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {value.map((make) => (
            <Badge key={make} variant="secondary" className="gap-1">
              {make}
              <button type="button" onClick={() => removeMake(make)} className="ml-1 hover:text-destructive">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}

interface VehicleModelMultiSelectProps {
  makes: string[]
  value: string[]
  onChange: (value: string[]) => void
  placeholder?: string
}

export function VehicleModelMultiSelect({
  makes,
  value = [],
  onChange,
  placeholder = 'Select models...',
}: VehicleModelMultiSelectProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')

  // Fetch models for all selected makes
  // For simplicity, we'll fetch for the first make if multiple are selected
  // In a more complete implementation, we'd aggregate models from all makes
  const primaryMake = makes[0] || ''
  const { data: models = [], isLoading } = useVehicleModels(primaryMake)

  // Clear selected models when makes change
  useEffect(() => {
    if (makes.length === 0 && value.length > 0) {
      onChange([])
    }
  }, [makes, value.length, onChange])

  const filteredModels = models.filter((model) => model.toLowerCase().includes(search.toLowerCase()))

  const toggleModel = (model: string) => {
    if (value.includes(model)) {
      onChange(value.filter((v) => v !== model))
    } else {
      onChange([...value, model])
    }
  }

  const removeModel = (model: string) => {
    onChange(value.filter((v) => v !== model))
  }

  const disabled = makes.length === 0 || isLoading

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-full justify-between font-normal"
            disabled={disabled}
          >
            {makes.length === 0 ? (
              <span className="text-muted-foreground">Select make first</span>
            ) : isLoading ? (
              <span className="text-muted-foreground">Loading...</span>
            ) : value.length === 0 ? (
              <span className="text-muted-foreground">{placeholder}</span>
            ) : (
              <span>{value.length} model(s) selected</span>
            )}
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[250px] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput placeholder="Search models..." value={search} onValueChange={setSearch} />
            <CommandList>
              {filteredModels.length === 0 ? (
                <CommandEmpty>{models.length === 0 ? 'No models for selected make' : 'No models found'}</CommandEmpty>
              ) : (
                <CommandGroup>
                  {filteredModels.map((model) => (
                    <CommandItem key={model} value={model} onSelect={() => toggleModel(model)}>
                      <span className="flex-1">{model}</span>
                      <Check className={cn('ml-2 h-4 w-4', value.includes(model) ? 'opacity-100' : 'opacity-0')} />
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {value.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {value.map((model) => (
            <Badge key={model} variant="secondary" className="gap-1">
              {model}
              <button type="button" onClick={() => removeModel(model)} className="ml-1 hover:text-destructive">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}
