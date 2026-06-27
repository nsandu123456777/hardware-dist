/**
 * useAutoSave Hook
 *
 * Provides debounced auto-save functionality for form fields.
 * Saves changes 300ms after the last change (on blur or after typing stops).
 */

import { useRef, useCallback, useState, useEffect } from 'react'
import { useUpdateTradeIn } from '@/hooks/api/useTradeIns'
import type { UpdateTradeInInput } from '@/types/trade-in'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

interface UseAutoSaveOptions {
  /** Delay in ms before saving (default: 300) */
  delay?: number
  /** Callback after successful save */
  onSave?: () => void
  /** Callback on save error */
  onError?: (error: Error) => void
}

interface UseAutoSaveReturn {
  /** Queue a field change for saving */
  queueSave: (field: keyof UpdateTradeInInput, value: unknown) => void
  /** Force immediate save of pending changes */
  flushSave: () => Promise<void>
  /** Current save status */
  status: SaveStatus
  /** Whether there are unsaved changes */
  hasUnsavedChanges: boolean
  /** Pending changes not yet saved */
  pendingChanges: Partial<UpdateTradeInInput>
}

/**
 * Hook for auto-saving trade-in field changes with debounce.
 *
 * @example
 * const { queueSave, status } = useAutoSave(tradeIn.id)
 *
 * // In a field's onBlur or onChange handler:
 * <Input
 *   onBlur={(e) => queueSave('make', e.target.value)}
 * />
 *
 * // Show save status:
 * {status === 'saving' && <span>Saving...</span>}
 * {status === 'saved' && <span>Saved</span>}
 */
export function useAutoSave(tradeInId: string, options: UseAutoSaveOptions = {}): UseAutoSaveReturn {
  const { delay = 300, onSave, onError } = options

  const updateMutation = useUpdateTradeIn()
  const pendingChanges = useRef<Partial<UpdateTradeInInput>>({})
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>()
  const [status, setStatus] = useState<SaveStatus>('idle')
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)

  // Clear saved status after 2 seconds
  useEffect(() => {
    if (status === 'saved') {
      const timeout = setTimeout(() => setStatus('idle'), 2000)
      return () => clearTimeout(timeout)
    }
  }, [status])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [])

  const performSave = useCallback(async () => {
    const changes = { ...pendingChanges.current }

    if (Object.keys(changes).length === 0) {
      return
    }

    // Clear pending before save (in case more changes come in during save)
    pendingChanges.current = {}
    setHasUnsavedChanges(false)
    setStatus('saving')

    try {
      await updateMutation.mutateAsync({ id: tradeInId, data: changes })
      setStatus('saved')
      onSave?.()
    } catch (error) {
      // Restore pending changes on error so they can be retried
      pendingChanges.current = { ...pendingChanges.current, ...changes }
      setHasUnsavedChanges(true)
      setStatus('error')
      onError?.(error as Error)
    }
  }, [tradeInId, updateMutation, onSave, onError])

  const queueSave = useCallback(
    (field: keyof UpdateTradeInInput, value: unknown) => {
      // Add to pending changes
      pendingChanges.current = {
        ...pendingChanges.current,
        [field]: value,
      }
      setHasUnsavedChanges(true)

      // Clear existing timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }

      // Schedule save after delay
      timeoutRef.current = setTimeout(performSave, delay)
    },
    [delay, performSave]
  )

  const flushSave = useCallback(async () => {
    // Clear any pending timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
    }

    // Immediately save
    await performSave()
  }, [performSave])

  return {
    queueSave,
    flushSave,
    status,
    hasUnsavedChanges,
    pendingChanges: pendingChanges.current,
  }
}
