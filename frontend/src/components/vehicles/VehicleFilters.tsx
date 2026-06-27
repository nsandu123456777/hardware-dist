import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useBranches } from '@/hooks/api/useBranches'
import { useBranchFilter } from '@/hooks/useBranchFilter'
import { useVehicleMakes, useVehicleModels } from '@/hooks/api/useVehicles'
import type { VehicleStatus } from '@/types/vehicle'

const STATUS_OPTIONS: { value: VehicleStatus; label: string }[] = [
  { value: 'IN_STOCK', label: 'In Stock' },
  { value: 'RESERVED', label: 'Reserved' },
  { value: 'SOLD', label: 'Sold' },
  { value: 'IN_TRANSIT', label: 'In Transit' },
  { value: 'IN_WORKSHOP', label: 'In Workshop' },
]

const CONDITION_OPTIONS = ['New', 'Used', 'Demo']

interface VehicleFiltersProps {
  filters: {
    status?: VehicleStatus[]
    make?: string
    model?: string
    condition?: string
  }
  onChange: (filters: VehicleFiltersProps['filters']) => void
}

export function VehicleFilters({ filters, onChange }: VehicleFiltersProps) {
  const { data: branchesData } = useBranches({ limit: 100 })
  const { data: makes } = useVehicleMakes()
  const { data: models } = useVehicleModels(filters.make || '')

  // Branch filter with smart defaults (synced to URL):
  // - Corporate users default to "all branches"
  // - Branch users default to their primary branch
  const { selectValue: branchSelectValue, handleSelectChange: handleBranchChange } = useBranchFilter({
    syncToUrl: true,
  })

  const branches = branchesData?.data || []
  // Count active filters (excluding branch which is managed separately)
  const activeFilterCount = Object.values(filters).filter((v) => v && (Array.isArray(v) ? v.length > 0 : true)).length

  const clearAll = () => onChange({})

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Branch Filter - managed by useBranchFilter hook for smart defaults */}
      <Select value={branchSelectValue} onValueChange={handleBranchChange}>
        <SelectTrigger className="w-[180px]">
          <SelectValue placeholder="All Branches" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Branches</SelectItem>
          {branches.map((branch) => (
            <SelectItem key={branch.id} value={branch.id}>
              {branch.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Status Filter */}
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" className="min-w-[120px]">
            Status
            {filters.status?.length ? (
              <Badge variant="secondary" className="ml-2">
                {filters.status.length}
              </Badge>
            ) : null}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[200px] p-2">
          {STATUS_OPTIONS.map((option) => (
            <label key={option.value} className="flex items-center gap-2 p-2 hover:bg-muted rounded cursor-pointer">
              <input
                type="checkbox"
                checked={filters.status?.includes(option.value) || false}
                onChange={(e) => {
                  const current = filters.status || []
                  const newStatus = e.target.checked
                    ? [...current, option.value]
                    : current.filter((s) => s !== option.value)
                  onChange({ ...filters, status: newStatus.length ? newStatus : undefined })
                }}
              />
              {option.label}
            </label>
          ))}
        </PopoverContent>
      </Popover>

      {/* Make Filter */}
      <Select
        value={filters.make || 'all'}
        onValueChange={(value) => onChange({ ...filters, make: value === 'all' ? undefined : value, model: undefined })}
      >
        <SelectTrigger className="w-[150px]">
          <SelectValue placeholder="All Makes" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Makes</SelectItem>
          {makes?.map((make) => (
            <SelectItem key={make} value={make}>
              {make}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Model Filter (only when make selected) */}
      {filters.make && models && models.length > 0 && (
        <Select
          value={filters.model || 'all'}
          onValueChange={(value) => onChange({ ...filters, model: value === 'all' ? undefined : value })}
        >
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="All Models" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Models</SelectItem>
            {models.map((model) => (
              <SelectItem key={model} value={model}>
                {model}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {/* Condition Filter */}
      <Select
        value={filters.condition || 'all'}
        onValueChange={(value) => onChange({ ...filters, condition: value === 'all' ? undefined : value })}
      >
        <SelectTrigger className="w-[120px]">
          <SelectValue placeholder="Condition" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All</SelectItem>
          {CONDITION_OPTIONS.map((condition) => (
            <SelectItem key={condition} value={condition}>
              {condition}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Clear All */}
      {activeFilterCount > 0 && (
        <Button variant="ghost" size="sm" onClick={clearAll}>
          <X className="h-4 w-4 mr-1" />
          Clear ({activeFilterCount})
        </Button>
      )}
    </div>
  )
}
