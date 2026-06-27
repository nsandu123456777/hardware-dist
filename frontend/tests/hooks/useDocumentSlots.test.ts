import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useDocumentSlots } from '@/hooks/useDocumentSlots'
import * as useTradeInMediaModule from '@/hooks/api/useTradeInMedia'
import type { TradeInMediaItem } from '@/types/trade-in'

// Mock the useTradeInMedia hooks
vi.mock('@/hooks/api/useTradeInMedia', () => ({
  useTradeInMedia: vi.fn(),
  useUploadTradeInMedia: vi.fn(),
  useDeleteTradeInMedia: vi.fn(),
}))

// Mock sonner toast
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

// Factory for media items
function createMockDocument(overrides: Partial<TradeInMediaItem> = {}): TradeInMediaItem {
  return {
    id: 'doc-1',
    tradeInId: 'trade-in-123',
    type: 'DOCUMENT',
    filename: 'roadworthy.pdf',
    url: 'https://example.com/roadworthy.pdf',
    thumbnailUrl: null,
    mimeType: 'application/pdf',
    fileSize: 12345,
    isPrimary: false,
    sortOrder: 0,
    altText: null,
    caption: null,
    category: 'roadworthy_certificate',
    createdAt: '2024-01-15T10:00:00Z',
    updatedAt: '2024-01-15T10:00:00Z',
    ...overrides,
  }
}

describe('useDocumentSlots', () => {
  const mockUseTradeInMedia = vi.mocked(useTradeInMediaModule.useTradeInMedia)
  const mockUseUploadTradeInMedia = vi.mocked(useTradeInMediaModule.useUploadTradeInMedia)
  const mockUseDeleteTradeInMedia = vi.mocked(useTradeInMediaModule.useDeleteTradeInMedia)

  const mockMutateAsync = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()

    mockUseTradeInMedia.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as ReturnType<typeof useTradeInMediaModule.useTradeInMedia>)

    mockUseUploadTradeInMedia.mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useTradeInMediaModule.useUploadTradeInMedia>)

    mockUseDeleteTradeInMedia.mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useTradeInMediaModule.useDeleteTradeInMedia>)
  })

  it('returns empty arrays when no documents', () => {
    const { result } = renderHook(() => useDocumentSlots({ tradeInId: 'trade-in-123' }))

    expect(result.current.documentItems).toEqual([])
    expect(result.current.mediaItems).toEqual([])
  })

  it('filters only document types from media items', () => {
    const mixedMedia = [
      createMockDocument({ category: 'roadworthy_certificate' }),
      createMockDocument({ id: 'doc-2', category: 'finance_clearance_letter' }),
      // Photo types should be filtered out
      createMockDocument({ id: 'photo-1', category: 'front_left' }),
      createMockDocument({ id: 'photo-2', category: 'interior_front' }),
    ]

    mockUseTradeInMedia.mockReturnValue({
      data: mixedMedia,
      isLoading: false,
      error: null,
    } as ReturnType<typeof useTradeInMediaModule.useTradeInMedia>)

    const { result } = renderHook(() => useDocumentSlots({ tradeInId: 'trade-in-123' }))

    // Should only have the 2 document types
    expect(result.current.documentItems).toHaveLength(2)
    expect(result.current.documentItems.map((d) => d.category)).toEqual([
      'roadworthy_certificate',
      'finance_clearance_letter',
    ])
  })

  it('returns loading state from useTradeInMedia', () => {
    mockUseTradeInMedia.mockReturnValue({
      data: [],
      isLoading: true,
      error: null,
    } as ReturnType<typeof useTradeInMediaModule.useTradeInMedia>)

    const { result } = renderHook(() => useDocumentSlots({ tradeInId: 'trade-in-123' }))

    expect(result.current.isLoading).toBe(true)
  })

  it('getDocumentByType returns correct document', () => {
    const documents = [
      createMockDocument({ id: 'doc-1', category: 'roadworthy_certificate' }),
      createMockDocument({ id: 'doc-2', category: 'finance_clearance_letter' }),
    ]

    mockUseTradeInMedia.mockReturnValue({
      data: documents,
      isLoading: false,
      error: null,
    } as ReturnType<typeof useTradeInMediaModule.useTradeInMedia>)

    const { result } = renderHook(() => useDocumentSlots({ tradeInId: 'trade-in-123' }))

    const roadworthy = result.current.getDocumentByType('roadworthy_certificate')
    expect(roadworthy?.id).toBe('doc-1')

    const clearance = result.current.getDocumentByType('finance_clearance_letter')
    expect(clearance?.id).toBe('doc-2')

    const notFound = result.current.getDocumentByType('natis_document')
    expect(notFound).toBeUndefined()
  })

  it('calculates completion stats correctly', () => {
    // Currently no required documents in DOCUMENT_SLOT_CONFIGS, but we can test the structure
    const documents = [
      createMockDocument({ category: 'roadworthy_certificate' }),
      createMockDocument({ id: 'doc-2', category: 'finance_clearance_letter' }),
    ]

    mockUseTradeInMedia.mockReturnValue({
      data: documents,
      isLoading: false,
      error: null,
    } as ReturnType<typeof useTradeInMediaModule.useTradeInMedia>)

    const { result } = renderHook(() => useDocumentSlots({ tradeInId: 'trade-in-123' }))

    expect(result.current.stats.totalComplete).toBe(2)
    expect(result.current.stats.isComplete).toBe(true) // No required docs = always complete
  })

  it('provides uploadDocument function', () => {
    const { result } = renderHook(() => useDocumentSlots({ tradeInId: 'trade-in-123' }))

    expect(typeof result.current.uploadDocument).toBe('function')
  })

  it('provides deleteDocument function', () => {
    const { result } = renderHook(() => useDocumentSlots({ tradeInId: 'trade-in-123' }))

    expect(typeof result.current.deleteDocument).toBe('function')
  })
})
