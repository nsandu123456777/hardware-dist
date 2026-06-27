/**
 * Document Preview Hook
 *
 * Manages state for the document builder preview panel including:
 * - Preview visibility (persisted to localStorage)
 * - Active preview tab (PDF/Web)
 * - Fullscreen modal state
 *
 * @module hooks/useDocumentPreview
 */

import { useState, useCallback, useEffect } from 'react'
import type { PreviewTab, UseDocumentPreviewOptions, UseDocumentPreviewReturn } from '@/components/documents/types'

const DEFAULT_STORAGE_KEY = 'zorah:document-preview'

export function useDocumentPreview(options: UseDocumentPreviewOptions = {}): UseDocumentPreviewReturn {
  const { storageKey = DEFAULT_STORAGE_KEY, defaultShowPreview = true } = options

  // Preview visibility state (persisted)
  const [showPreview, setShowPreviewState] = useState(() => {
    if (typeof window === 'undefined') return defaultShowPreview
    const stored = localStorage.getItem(`${storageKey}:visible`)
    return stored !== null ? stored === 'true' : defaultShowPreview
  })

  // Active tab state
  const [activeTab, setActiveTab] = useState<PreviewTab>('pdf')

  // Fullscreen state
  const [isFullscreen, setIsFullscreen] = useState(false)

  // Persist visibility preference
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(`${storageKey}:visible`, String(showPreview))
    }
  }, [showPreview, storageKey])

  // Toggle preview visibility
  const togglePreview = useCallback(() => {
    setShowPreviewState((prev) => !prev)
  }, [])

  // Set preview visibility
  const setShowPreview = useCallback((show: boolean) => {
    setShowPreviewState(show)
  }, [])

  // Open fullscreen
  const openFullscreen = useCallback(() => {
    setIsFullscreen(true)
  }, [])

  // Close fullscreen
  const closeFullscreen = useCallback(() => {
    setIsFullscreen(false)
  }, [])

  return {
    showPreview,
    togglePreview,
    setShowPreview,
    activeTab,
    setActiveTab,
    isFullscreen,
    openFullscreen,
    closeFullscreen,
  }
}

export default useDocumentPreview
