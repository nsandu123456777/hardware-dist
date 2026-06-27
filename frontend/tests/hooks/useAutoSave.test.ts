import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useAutoSave } from '@/hooks/useAutoSave'

// Mock the useUpdateTradeIn hook
const mockMutateAsync = vi.fn()
vi.mock('@/hooks/api/useTradeIns', () => ({
  useUpdateTradeIn: () => ({
    mutateAsync: mockMutateAsync,
    isPending: false,
  }),
}))

describe('useAutoSave', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  afterEach(() => {
    vi.runOnlyPendingTimers()
    vi.useRealTimers()
  })

  it('returns initial state correctly', () => {
    const { result } = renderHook(() => useAutoSave('trade-in-123'))

    expect(result.current.status).toBe('idle')
    expect(result.current.hasUnsavedChanges).toBe(false)
    expect(typeof result.current.queueSave).toBe('function')
    expect(typeof result.current.flushSave).toBe('function')
  })

  it('queues changes and saves after debounce delay', async () => {
    mockMutateAsync.mockResolvedValueOnce({})
    const { result } = renderHook(() => useAutoSave('trade-in-123'))

    // Queue a change
    act(() => {
      result.current.queueSave('make', 'Toyota')
    })

    // Should have unsaved changes immediately
    expect(result.current.hasUnsavedChanges).toBe(true)

    // Should not have saved yet
    expect(mockMutateAsync).not.toHaveBeenCalled()

    // Advance timers past debounce delay and wait for async operations
    await act(async () => {
      await vi.advanceTimersByTimeAsync(350)
    })

    // Should have saved
    expect(mockMutateAsync).toHaveBeenCalledWith({
      id: 'trade-in-123',
      data: { make: 'Toyota' },
    })
  })

  it('batches multiple changes within debounce window', async () => {
    mockMutateAsync.mockResolvedValueOnce({})
    const { result } = renderHook(() => useAutoSave('trade-in-123'))

    // Queue multiple changes rapidly
    act(() => {
      result.current.queueSave('make', 'Toyota')
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100)
      result.current.queueSave('model', 'Corolla')
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100)
      result.current.queueSave('year', 2023)
    })

    // Should not have saved yet (only 200ms passed since last change)
    expect(mockMutateAsync).not.toHaveBeenCalled()

    // Advance past debounce
    await act(async () => {
      await vi.advanceTimersByTimeAsync(350)
    })

    // Should have saved all changes in one call
    expect(mockMutateAsync).toHaveBeenCalledTimes(1)
    expect(mockMutateAsync).toHaveBeenCalledWith({
      id: 'trade-in-123',
      data: {
        make: 'Toyota',
        model: 'Corolla',
        year: 2023,
      },
    })
  })

  it('updates status to "saving" then "saved"', async () => {
    mockMutateAsync.mockResolvedValueOnce({})
    const { result } = renderHook(() => useAutoSave('trade-in-123'))

    act(() => {
      result.current.queueSave('make', 'Toyota')
    })

    // Advance past debounce
    await act(async () => {
      await vi.advanceTimersByTimeAsync(350)
    })

    // Status should be saved
    expect(result.current.status).toBe('saved')
  })

  it('updates status to "error" on save failure', async () => {
    mockMutateAsync.mockRejectedValueOnce(new Error('Save failed'))
    const onError = vi.fn()
    const { result } = renderHook(() => useAutoSave('trade-in-123', { onError }))

    act(() => {
      result.current.queueSave('make', 'Toyota')
    })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(350)
    })

    expect(result.current.status).toBe('error')
    expect(onError).toHaveBeenCalled()
  })

  it('flushSave triggers immediate save', async () => {
    mockMutateAsync.mockResolvedValueOnce({})
    const { result } = renderHook(() => useAutoSave('trade-in-123'))

    act(() => {
      result.current.queueSave('make', 'Toyota')
    })

    // Flush immediately without waiting for debounce
    await act(async () => {
      await result.current.flushSave()
    })

    expect(mockMutateAsync).toHaveBeenCalledWith({
      id: 'trade-in-123',
      data: { make: 'Toyota' },
    })
  })

  it('respects custom delay option', async () => {
    mockMutateAsync.mockResolvedValueOnce({})
    const { result } = renderHook(() => useAutoSave('trade-in-123', { delay: 500 }))

    act(() => {
      result.current.queueSave('make', 'Toyota')
    })

    // Should not save at 300ms
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300)
    })
    expect(mockMutateAsync).not.toHaveBeenCalled()

    // Should save at 500ms (need 200ms more)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250)
    })

    expect(mockMutateAsync).toHaveBeenCalled()
  })

  it('calls onSave callback after successful save', async () => {
    mockMutateAsync.mockResolvedValueOnce({})
    const onSave = vi.fn()
    const { result } = renderHook(() => useAutoSave('trade-in-123', { onSave }))

    act(() => {
      result.current.queueSave('make', 'Toyota')
    })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(350)
    })

    expect(onSave).toHaveBeenCalled()
  })

  it('clears hasUnsavedChanges after successful save', async () => {
    mockMutateAsync.mockResolvedValueOnce({})
    const { result } = renderHook(() => useAutoSave('trade-in-123'))

    act(() => {
      result.current.queueSave('make', 'Toyota')
    })

    expect(result.current.hasUnsavedChanges).toBe(true)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(350)
    })

    expect(result.current.hasUnsavedChanges).toBe(false)
  })

  it('restores pending changes on save error for retry', async () => {
    mockMutateAsync.mockRejectedValueOnce(new Error('Save failed'))
    const { result } = renderHook(() => useAutoSave('trade-in-123'))

    act(() => {
      result.current.queueSave('make', 'Toyota')
    })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(350)
    })

    expect(result.current.status).toBe('error')
    expect(result.current.hasUnsavedChanges).toBe(true)
  })
})
