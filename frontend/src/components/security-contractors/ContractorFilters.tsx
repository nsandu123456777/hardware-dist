import { Search, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { PsiraGrade, ContractorListParams } from '@/types/contractor'
import { cn } from '@/utils/cn'

interface ContractorFiltersProps {
  value: ContractorListParams
  onChange: (next: ContractorListParams) => void
  branches?: { id: string; name: string }[]
  className?: string
}

const PSIRA_OPTIONS: { value: PsiraGrade | '__any__'; label: string }[] = [
  { value: '__any__', label: 'Any grade' },
  { value: 'A', label: 'Grade A' },
  { value: 'B', label: 'Grade B' },
  { value: 'C', label: 'Grade C' },
  { value: 'D', label: 'Grade D' },
  { value: 'E', label: 'Grade E' },
]

const ACTIVE_OPTIONS: { value: 'active' | 'inactive' | '__any__'; label: string }[] = [
  { value: 'active', label: 'On roster' },
  { value: 'inactive', label: 'Off roster' },
  { value: '__any__', label: 'All' },
]

export function ContractorFilters({ value, onChange, branches, className }: ContractorFiltersProps) {
  const update = (patch: Partial<ContractorListParams>) => onChange({ ...value, ...patch, page: 1 })
  const hasActive =
    value.search ||
    value.psiraGrade ||
    value.firearmCompetent !== undefined ||
    value.firstAidCertified !== undefined ||
    value.defensiveDriving !== undefined ||
    value.active !== undefined ||
    value.primaryBranchId

  const clearAll = () =>
    onChange({
      page: 1,
      limit: value.limit,
      sortBy: value.sortBy,
      sortOrder: value.sortOrder,
    })

  // Active status uses a tri-state select. The list page defaults to
  // active=true so off-roster contractors are hidden by default — the
  // user has to deliberately select "Off roster" or "All".
  const activeValue: 'active' | 'inactive' | '__any__' =
    value.active === true ? 'active' : value.active === false ? 'inactive' : '__any__'

  return (
    <aside className={cn('flex w-full flex-col gap-4 rounded-lg border bg-card p-4', className)}>
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Filters</h2>
        {hasActive ? (
          <Button variant="ghost" size="sm" onClick={clearAll} className="h-7 px-2 text-xs text-muted-foreground">
            <X className="mr-1 h-3 w-3" /> Clear
          </Button>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="contractor-search" className="text-xs">
          Search
        </Label>
        <div className="relative">
          <Search className="absolute left-2 top-2 h-3.5 w-3.5 text-muted-foreground" aria-hidden />
          <Input
            id="contractor-search"
            placeholder="Name or email"
            value={value.search ?? ''}
            onChange={(e) => update({ search: e.target.value || undefined })}
            className="h-8 pl-7 text-sm"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs">PSIRA grade</Label>
        <Select
          value={value.psiraGrade ?? '__any__'}
          onValueChange={(v) => update({ psiraGrade: v === '__any__' ? undefined : (v as PsiraGrade) })}
        >
          <SelectTrigger className="h-8 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PSIRA_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label className="text-xs">Certifications</Label>
        <div className="space-y-1.5">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={value.firearmCompetent === true}
              onCheckedChange={(v) => update({ firearmCompetent: v === true ? true : undefined })}
            />
            <span>Firearm competent</span>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={value.firstAidCertified === true}
              onCheckedChange={(v) => update({ firstAidCertified: v === true ? true : undefined })}
            />
            <span>First aid certified</span>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={value.defensiveDriving === true}
              onCheckedChange={(v) => update({ defensiveDriving: v === true ? true : undefined })}
            />
            <span>Defensive driving</span>
          </label>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs">Roster status</Label>
        <Select
          value={activeValue}
          onValueChange={(v) =>
            update({
              active: v === 'active' ? true : v === 'inactive' ? false : undefined,
            })
          }
        >
          <SelectTrigger className="h-8 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ACTIVE_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {branches && branches.length > 1 && (
        <div className="space-y-1.5">
          <Label className="text-xs">Site</Label>
          <Select
            value={value.primaryBranchId ?? '__any__'}
            onValueChange={(v) => update({ primaryBranchId: v === '__any__' ? undefined : v })}
          >
            <SelectTrigger className="h-8 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__any__">All sites</SelectItem>
              {branches.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  {b.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </aside>
  )
}
