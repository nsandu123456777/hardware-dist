import { useMemo } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { CalendarFilters as CalendarFiltersValue } from '@/types/assignment'

interface BranchOption {
  id: string
  name: string
}
interface StageOption {
  id: string
  name: string
  color: string | null
}
interface ContractorOption {
  id: string
  firstName: string
  lastName: string
  psiraGrade: string | null
}

interface CalendarFiltersProps {
  value: CalendarFiltersValue
  onChange: (key: keyof CalendarFiltersValue, value: string | undefined) => void
  branches: BranchOption[]
  stages: StageOption[]
  contractors: ContractorOption[]
}

const ANY = '__any__'

export function CalendarFilters({
  value,
  onChange,
  branches,
  stages,
  contractors,
}: CalendarFiltersProps) {
  const activeCount = useMemo(() => {
    let n = 0
    if (value.branchId) n++
    if (value.stageId) n++
    if (value.contractorId) n++
    return n
  }, [value])

  return (
    <div className="flex flex-wrap items-center gap-2">
      {branches.length > 1 && (
        <Select
          value={value.branchId ?? ANY}
          onValueChange={(v) => onChange('branchId', v === ANY ? undefined : v)}
        >
          <SelectTrigger className="h-8 w-40 text-sm">
            <SelectValue placeholder="Site" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>All sites</SelectItem>
            {branches.map((b) => (
              <SelectItem key={b.id} value={b.id}>
                {b.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <Select
        value={value.stageId ?? ANY}
        onValueChange={(v) => onChange('stageId', v === ANY ? undefined : v)}
      >
        <SelectTrigger className="h-8 w-44 text-sm">
          <SelectValue placeholder="Stage" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>All stages</SelectItem>
          {stages.map((s) => (
            <SelectItem key={s.id} value={s.id}>
              <span className="flex items-center gap-2">
                {s.color && (
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: s.color }}
                    aria-hidden
                  />
                )}
                {s.name}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={value.contractorId ?? ANY}
        onValueChange={(v) => onChange('contractorId', v === ANY ? undefined : v)}
      >
        <SelectTrigger className="h-8 w-56 text-sm">
          <SelectValue placeholder="Contractor" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>All contractors</SelectItem>
          {contractors.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {c.firstName} {c.lastName}
              {c.psiraGrade ? ` · ${c.psiraGrade}` : ''}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {activeCount > 0 && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            onChange('branchId', undefined)
            onChange('stageId', undefined)
            onChange('contractorId', undefined)
          }}
          className="h-8 px-2 text-xs text-muted-foreground"
        >
          <X className="mr-1 h-3 w-3" /> Clear ({activeCount})
        </Button>
      )}
    </div>
  )
}
