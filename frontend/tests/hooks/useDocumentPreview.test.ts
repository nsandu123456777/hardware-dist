import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useDocumentPreview } from '@/hooks/useDocumentPreview'

describe('useDocumentPreview', () => {
  // Store for localStorage mock
  let store: Record<string, string> = {}

  beforeEach(() => {
    // Reset store
    store = {}

    // Mock localStorage
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation((key: string) => store[key] || null)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key: string, value: string) => {
      store[key] = value
    })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation((key: string) => {
      delete store[key]
    })
    vi.spyOn(Storage.prototype, 'clear').mockImplementation(() => {
      store = {}
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('showPreview state', () => {
    it('defaults to true when no localStorage value', () => {
      const { result } = renderHook(() => useDocumentPreview())

      expect(result.current.showPreview).toBe(true)
    })

    it('defaults to custom defaultShowPreview value', () => {
      const { result } = renderHook(() =>
        useDocumentPreview({ defaultShowPreview: false })
      )

      expect(result.current.showPreview).toBe(false)
    })

    it('reads initial value from localStorage', () => {
      store['test-key:visible'] = 'false'

      const { result } = renderHook(() =>
        useDocumentPreview({ storageKey: 'test-key' })
      )

      expect(result.current.showPreview).toBe(false)
    })

    it('toggles preview visibility', () => {
      const { result } = renderHook(() => useDocumentPreview())

      // Initial value
      const initialValue = result.current.showPreview

      act(() => {
        result.current.togglePreview()
      })

      expect(result.current.showPreview).toBe(!initialValue)

      act(() => {
        result.current.togglePreview()
      })

      expect(result.current.showPreview).toBe(initialValue)
    })

    it('sets preview visibility directly', () => {
      const { result } = renderHook(() => useDocumentPreview())

      act(() => {
        result.current.setShowPreview(false)
      })

      expect(result.current.showPreview).toBe(false)

      act(() => {
        result.current.setShowPreview(true)
      })

      expect(result.current.showPreview).toBe(true)
    })

    it('persists visibility to localStorage', () => {
      const { result } = renderHook(() =>
        useDocumentPreview({ storageKey: 'test-persist' })
      )

      act(() => {
        result.current.setShowPreview(false)
      })

      expect(store['test-persist:visible']).toBe('false')
    })
  })

  describe('activeTab state', () => {
    it('defaults to pdf tab', () => {
      const { result } = renderHook(() => useDocumentPreview())

      expect(result.current.activeTab).toBe('pdf')
    })

    it('changes active tab', () => {
      const { result } = renderHook(() => useDocumentPreview())

      act(() => {
        result.current.setActiveTab('web')
      })

      expect(result.current.activeTab).toBe('web')

      act(() => {
        result.current.setActiveTab('pdf')
      })

      expect(result.current.activeTab).toBe('pdf')
    })
  })

  describe('fullscreen state', () => {
    it('defaults to not fullscreen', () => {
      const { result } = renderHook(() => useDocumentPreview())

      expect(result.current.isFullscreen).toBe(false)
    })

    it('opens fullscreen', () => {
      const { result } = renderHook(() => useDocumentPreview())

      act(() => {
        result.current.openFullscreen()
      })

      expect(result.current.isFullscreen).toBe(true)
    })

    it('closes fullscreen', () => {
      const { result } = renderHook(() => useDocumentPreview())

      act(() => {
        result.current.openFullscreen()
      })

      expect(result.current.isFullscreen).toBe(true)

      act(() => {
        result.current.closeFullscreen()
      })

      expect(result.current.isFullscreen).toBe(false)
    })
  })
})
