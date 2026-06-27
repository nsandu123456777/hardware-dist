import { useState, useEffect, useCallback } from 'react'

const STORAGE_KEY = 'zorah_recently_visited'
const MAX_ITEMS = 10

export type RecentItemType = 'contact' | 'company' | 'deal' | 'quote' | 'invoice' | 'activity'

export interface RecentlyVisitedItem {
  id: string
  type: RecentItemType
  title: string
  subtitle?: string
  href: string
  visitedAt: string
}

interface UseRecentlyVisitedReturn {
  items: RecentlyVisitedItem[]
  addItem: (item: Omit<RecentlyVisitedItem, 'visitedAt'>) => void
  removeItem: (id: string, type: RecentItemType) => void
  clearAll: () => void
}

/**
 * useRecentlyVisited - Tracks recently visited entities in localStorage
 *
 * Stores the last 10 visited entities (contacts, companies, deals, quotes, invoices)
 * in localStorage for quick access from the dashboard.
 *
 * @example
 * ```tsx
 * const { items, addItem } = useRecentlyVisited()
 *
 * // Track a visit to a contact page
 * useEffect(() => {
 *   if (contact) {
 *     addItem({
 *       id: contact.id,
 *       type: 'contact',
 *       title: `${contact.firstName} ${contact.lastName}`,
 *       subtitle: contact.company?.name,
 *       href: `/contacts/${contact.id}`,
 *     })
 *   }
 * }, [contact?.id])
 * ```
 */
export function useRecentlyVisited(): UseRecentlyVisitedReturn {
  const [items, setItems] = useState<RecentlyVisitedItem[]>([])

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored) as RecentlyVisitedItem[]
        setItems(parsed)
      }
    } catch {
      // Ignore parse errors, start fresh
      localStorage.removeItem(STORAGE_KEY)
    }
  }, [])

  // Save to localStorage when items change
  const saveItems = useCallback((newItems: RecentlyVisitedItem[]) => {
    setItems(newItems)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newItems))
    } catch {
      // Ignore storage errors (quota exceeded, etc.)
    }
  }, [])

  const addItem = useCallback((item: Omit<RecentlyVisitedItem, 'visitedAt'>) => {
    const newItem: RecentlyVisitedItem = {
      ...item,
      visitedAt: new Date().toISOString(),
    }

    setItems((current) => {
      // Remove existing entry for same id+type (dedup)
      const filtered = current.filter((i) => !(i.id === item.id && i.type === item.type))
      // Add new item at the beginning, limit to MAX_ITEMS
      const updated = [newItem, ...filtered].slice(0, MAX_ITEMS)

      // Save to localStorage
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      } catch {
        // Ignore storage errors
      }

      return updated
    })
  }, [])

  const removeItem = useCallback((id: string, type: RecentItemType) => {
    setItems((current) => {
      const updated = current.filter((i) => !(i.id === id && i.type === type))
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      } catch {
        // Ignore storage errors
      }
      return updated
    })
  }, [])

  const clearAll = useCallback(() => {
    saveItems([])
  }, [saveItems])

  return { items, addItem, removeItem, clearAll }
}
