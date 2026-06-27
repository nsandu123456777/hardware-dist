import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useBranches } from '@/hooks/api/useBranches'
import { useBranchFilter } from '@/hooks/useBranchFilter'
import { usePartBrands, usePartTypes } from '@/hooks/api/useParts'
import { PART_STATUS_OPTIONS, PART_CLASSIFICATION_OPTIONS } from './part-form-schema'
import type { PartStatus, PartClassification } from '@/types/part'

export interface PartFiltersState {
  status?: PartStatus[]
  brand?: string
  partType?: string
  partClassification?: PartClassification
  stockStatus?: 'in_stock' | 'low_stock' | 'out_of_stock' | 'on_order'
}

interface PartFiltersProps {
  filters: PartFiltersState
  onChange: (filters: PartFiltersState) => void
}

export function PartFilters({ filters, onChange }: PartFiltersProps): React.ReactElement {
  const { data: branchesData } = useBranches({ limit: 100 })
  const { data: brands } = usePartBrands()
  const { data: partTypes } = usePartTypes()

  // Branch filter with smart defaults (synced to URL):
  // - Corporate users default to "all branches"
  // - Branch users default to their primary branch
  const { selectValue: branchSelectValue, handleSelectChange: handleBranchChange } = useBranchFilter({
    syncToUrl: true,
  })

  const branches = branchesData?.data || []

  function handleChange(key: keyof PartFiltersState, value: string | undefined): void {
    onChange({
      ...filters,
      [key]: value === 'all' ? undefined : value,
    })
  }

  function handleStatusChange(value: string): void {
    onChange({
      ...filters,
      status: value === 'all' ? undefined : [value as PartStatus],
    })
  }

  return (
    <div className="flex flex-wrap gap-2">
      {/* Branch filter with smart defaults */}
      <Select value={branchSelectValue} onValueChange={handleBranchChange}>
        <SelectTrigger className="w-[150px]">
          <SelectValue placeholder="Branch" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Branches</SelectItem>
          {branches.map((branch) => (
            <SelectItem key={branch.id} value={branch.id}>
              {branch.code}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={filters.brand || 'all'} onValueChange={(v) => handleChange('brand', v)}>
        <SelectTrigger className="w-[140px]">
          <SelectValue placeholder="Brand" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Brands</SelectItem>
          {(brands || []).map((brand) => (
            <SelectItem key={brand} value={brand}>
              {brand}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={filters.partType || 'all'} onValueChange={(v) => handleChange('partType', v)}>
        <SelectTrigger className="w-[140px]">
          <SelectValue placeholder="Type" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Types</SelectItem>
          {(partTypes || []).map((type) => (
            <SelectItem key={type} value={type}>
              {type}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={filters.partClassification || 'all'} onValueChange={(v) => handleChange('partClassification', v)}>
        <SelectTrigger className="w-[160px]">
          <SelectValue placeholder="Classification" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Classifications</SelectItem>
          {PART_CLASSIFICATION_OPTIONS.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={filters.stockStatus || 'all'} onValueChange={(v) => handleChange('stockStatus', v)}>
        <SelectTrigger className="w-[130px]">
          <SelectValue placeholder="Stock" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Stock</SelectItem>
          <SelectItem value="in_stock">In Stock</SelectItem>
          <SelectItem value="low_stock">Low Stock</SelectItem>
          <SelectItem value="out_of_stock">Out of Stock</SelectItem>
          <SelectItem value="on_order">On Order</SelectItem>
        </SelectContent>
      </Select>

      <Select value={filters.status?.[0] || 'all'} onValueChange={handleStatusChange}>
        <SelectTrigger className="w-[130px]">
          <SelectValue placeholder="Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Status</SelectItem>
          {PART_STATUS_OPTIONS.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
