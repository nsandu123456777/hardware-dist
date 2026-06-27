import { useState, useEffect, useCallback } from 'react'

const STORAGE_KEY_PREFIX = 'zorah_column_visibility_'

export interface ColumnConfig {
  id: string
  label: string
  defaultVisible: boolean
  alwaysVisible?: boolean // Cannot be hidden (e.g., Name, Actions)
}

interface UseColumnVisibilityReturn {
  isColumnVisible: (columnId: string) => boolean
  toggleColumn: (columnId: string) => void
  setColumnVisible: (columnId: string, visible: boolean) => void
  visibleColumns: string[]
  resetToDefaults: () => void
}

/**
 * useColumnVisibility - Manages table column visibility preferences in localStorage
 *
 * @param tableKey - Unique key for this table (e.g., 'contacts', 'deals')
 * @param columns - Array of column configurations
 *
 * @example
 * ```tsx
 * const columns: ColumnConfig[] = [
 *   { id: 'name', label: 'Name', defaultVisible: true, alwaysVisible: true },
 *   { id: 'email', label: 'Email', defaultVisible: true },
 *   { id: 'groups', label: 'Groups', defaultVisible: true },
 * ]
 *
 * const { isColumnVisible, toggleColumn } = useColumnVisibility('contacts', columns)
 *
 * // In table header
 * {isColumnVisible('groups') && <th>Groups</th>}
 * ```
 */
export function useColumnVisibility(tableKey: string, columns: ColumnConfig[]): UseColumnVisibilityReturn {
  const storageKey = `${STORAGE_KEY_PREFIX}${tableKey}`

  // Build default visibility state from column configs
  const getDefaultState = useCallback(() => {
    const defaults: Record<string, boolean> = {}
    columns.forEach((col) => {
      defaults[col.id] = col.defaultVisible
    })
    return defaults
  }, [columns])

  const [visibility, setVisibility] = useState<Record<string, boolean>>(() => getDefaultState())

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey)
      if (stored) {
        const parsed = JSON.parse(stored) as Record<string, boolean>
        // Merge with defaults (in case new columns were added)
        const defaults = getDefaultState()
        setVisibility({
          ...defaults,
          ...parsed,
        })
      }
    } catch {
      // Ignore parse errors, use defaults
      localStorage.removeItem(storageKey)
    }
  }, [storageKey, getDefaultState])

  // Save to localStorage when visibility changes
  const saveVisibility = useCallback(
    (newVisibility: Record<string, boolean>) => {
      setVisibility(newVisibility)
      try {
        localStorage.setItem(storageKey, JSON.stringify(newVisibility))
      } catch {
        // Ignore storage errors (quota exceeded, etc.)
      }
    },
    [storageKey]
  )

  const isColumnVisible = useCallback(
    (columnId: string) => {
      // AlwaysVisible columns are always visible
      const column = columns.find((c) => c.id === columnId)
      if (column?.alwaysVisible) return true
      return visibility[columnId] ?? true
    },
    [visibility, columns]
  )

  const toggleColumn = useCallback(
    (columnId: string) => {
      // Cannot toggle alwaysVisible columns
      const column = columns.find((c) => c.id === columnId)
      if (column?.alwaysVisible) return

      const newVisibility = {
        ...visibility,
        [columnId]: !visibility[columnId],
      }
      saveVisibility(newVisibility)
    },
    [visibility, columns, saveVisibility]
  )

  const setColumnVisible = useCallback(
    (columnId: string, visible: boolean) => {
      // Cannot hide alwaysVisible columns
      const column = columns.find((c) => c.id === columnId)
      if (column?.alwaysVisible && !visible) return

      const newVisibility = {
        ...visibility,
        [columnId]: visible,
      }
      saveVisibility(newVisibility)
    },
    [visibility, columns, saveVisibility]
  )

  const resetToDefaults = useCallback(() => {
    const defaults = getDefaultState()
    saveVisibility(defaults)
  }, [getDefaultState, saveVisibility])

  const visibleColumns = columns.filter((col) => col.alwaysVisible || visibility[col.id]).map((col) => col.id)

  return {
    isColumnVisible,
    toggleColumn,
    setColumnVisible,
    visibleColumns,
    resetToDefaults,
  }
}
