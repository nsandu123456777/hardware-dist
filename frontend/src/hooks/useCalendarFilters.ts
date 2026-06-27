import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { CalendarFilters } from '@/types/assignment'

export type CalendarViewMode = '30d' | 'week'

interface UseCalendarFiltersResult {
  /** ISO date string for the anchor day (the start of the visible window). */
  anchor: string
  /** Current view mode — controls how wide the window is. */
  viewMode: CalendarViewMode
  /** Filter values (branch / stage / contractor). */
  filters: CalendarFilters
  /** The full visible range derived from anchor + viewMode (ISO strings). */
  range: { from: string; to: string }
  setAnchor: (iso: string) => void
  setViewMode: (m: CalendarViewMode) => void
  setFilter: (key: keyof CalendarFilters, value: string | undefined) => void
  jumpBy: (signedDays: number) => void
  jumpToToday: () => void
}

const VIEW_WIDTH_DAYS: Record<CalendarViewMode, number> = {
  week: 7,
  '30d': 30,
}

function startOfDayIso(d: Date): string {
  const x = new Date(d)
  x.setUTCHours(0, 0, 0, 0)
  return x.toISOString()
}

function todayUtcMidnight(): Date {
  const d = new Date()
  d.setUTCHours(0, 0, 0, 0)
  return d
}

/**
 * Calendar filter + window state, mirrored to the URL so the view is
 * shareable + survives reload. Query params used:
 *   ?anchor=YYYY-MM-DD     window start
 *   ?view=week|30d         view width
 *   ?branchId=...
 *   ?stageId=...
 *   ?contractorId=...
 */
export function useCalendarFilters(): UseCalendarFiltersResult {
  const [searchParams, setSearchParams] = useSearchParams()

  const anchorParam = searchParams.get('anchor')
  const anchor = useMemo(() => {
    if (anchorParam) {
      const parsed = new Date(anchorParam)
      if (!Number.isNaN(parsed.getTime())) return startOfDayIso(parsed)
    }
    return startOfDayIso(todayUtcMidnight())
  }, [anchorParam])

  const viewMode: CalendarViewMode =
    searchParams.get('view') === 'week' ? 'week' : '30d'

  const filters: CalendarFilters = useMemo(
    () => ({
      branchId: searchParams.get('branchId') ?? undefined,
      stageId: searchParams.get('stageId') ?? undefined,
      contractorId: searchParams.get('contractorId') ?? undefined,
    }),
    [searchParams]
  )

  const range = useMemo(() => {
    const from = new Date(anchor)
    const to = new Date(from)
    to.setUTCDate(to.getUTCDate() + VIEW_WIDTH_DAYS[viewMode])
    return { from: from.toISOString(), to: to.toISOString() }
  }, [anchor, viewMode])

  const updateParams = (mutator: (params: URLSearchParams) => void) => {
    const next = new URLSearchParams(searchParams)
    mutator(next)
    setSearchParams(next, { replace: false })
  }

  return {
    anchor,
    viewMode,
    filters,
    range,
    setAnchor: (iso) =>
      updateParams((p) => {
        p.set('anchor', iso.slice(0, 10))
      }),
    setViewMode: (m) =>
      updateParams((p) => {
        p.set('view', m)
      }),
    setFilter: (key, value) =>
      updateParams((p) => {
        if (value === undefined || value === '') p.delete(key)
        else p.set(key, value)
      }),
    jumpBy: (signedDays) =>
      updateParams((p) => {
        const next = new Date(anchor)
        next.setUTCDate(next.getUTCDate() + signedDays)
        p.set('anchor', next.toISOString().slice(0, 10))
      }),
    jumpToToday: () =>
      updateParams((p) => {
        p.set('anchor', todayUtcMidnight().toISOString().slice(0, 10))
      }),
  }
}
