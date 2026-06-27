import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { DocumentsTab } from '@/components/trade-in-detail/tabs/DocumentsTab'
import * as useTradeInMediaHook from '@/hooks/api/useTradeInMedia'
import type { TradeInMediaItem } from '@/types/trade-in'

// Mock the useTradeInMedia hook
vi.mock('@/hooks/api/useTradeInMedia', () => ({
  useTradeInMedia: vi.fn(),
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

describe('DocumentsTab', () => {
  const mockUseTradeInMedia = vi.mocked(useTradeInMediaHook.useTradeInMedia)

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders loading state with header', () => {
    mockUseTradeInMedia.mockReturnValue({
      data: [],
      isLoading: true,
      error: null,
    } as ReturnType<typeof useTradeInMediaHook.useTradeInMedia>)

    render(<DocumentsTab tradeInId="trade-in-123" />)

    expect(screen.getByText('Compliance Documents')).toBeInTheDocument()
  })

  it('renders empty state when no documents', () => {
    mockUseTradeInMedia.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as ReturnType<typeof useTradeInMediaHook.useTradeInMedia>)

    render(<DocumentsTab tradeInId="trade-in-123" />)

    expect(screen.getByText('No documents uploaded yet')).toBeInTheDocument()
    expect(screen.getByText(/upload documents from the finance stage/i)).toBeInTheDocument()
  })

  it('renders document cards when documents exist', () => {
    const documents = [
      createMockDocument({ category: 'roadworthy_certificate' }),
      createMockDocument({
        id: 'doc-2',
        filename: 'clearance.pdf',
        category: 'finance_clearance_letter',
      }),
    ]

    mockUseTradeInMedia.mockReturnValue({
      data: documents,
      isLoading: false,
      error: null,
    } as ReturnType<typeof useTradeInMediaHook.useTradeInMedia>)

    render(<DocumentsTab tradeInId="trade-in-123" />)

    expect(screen.getByText('Roadworthy Certificate')).toBeInTheDocument()
    expect(screen.getByText('Finance Clearance')).toBeInTheDocument()
    expect(screen.getByText('2 documents')).toBeInTheDocument()
  })

  it('filters out non-document media types', () => {
    const mixedMedia = [
      createMockDocument({ category: 'roadworthy_certificate' }),
      // This is a photo, not a document type
      createMockDocument({
        id: 'photo-1',
        type: 'PHOTO',
        filename: 'front_left.jpg',
        category: 'front_left', // Photo category, not document
      }),
    ]

    mockUseTradeInMedia.mockReturnValue({
      data: mixedMedia,
      isLoading: false,
      error: null,
    } as ReturnType<typeof useTradeInMediaHook.useTradeInMedia>)

    render(<DocumentsTab tradeInId="trade-in-123" />)

    // Should only show the document, not the photo
    expect(screen.getByText('1 document')).toBeInTheDocument()
    expect(screen.getByText('Roadworthy Certificate')).toBeInTheDocument()
    expect(screen.queryByText('front_left')).not.toBeInTheDocument()
  })

  it('displays document filename and date', () => {
    const documents = [
      createMockDocument({
        filename: 'my-roadworthy.pdf',
        createdAt: '2024-06-15T10:00:00Z',
      }),
    ]

    mockUseTradeInMedia.mockReturnValue({
      data: documents,
      isLoading: false,
      error: null,
    } as ReturnType<typeof useTradeInMediaHook.useTradeInMedia>)

    render(<DocumentsTab tradeInId="trade-in-123" />)

    expect(screen.getByText('my-roadworthy.pdf')).toBeInTheDocument()
  })

  it('renders view and download links for documents', () => {
    const documents = [
      createMockDocument({
        url: 'https://example.com/roadworthy.pdf',
        filename: 'roadworthy.pdf',
      }),
    ]

    mockUseTradeInMedia.mockReturnValue({
      data: documents,
      isLoading: false,
      error: null,
    } as ReturnType<typeof useTradeInMediaHook.useTradeInMedia>)

    render(<DocumentsTab tradeInId="trade-in-123" />)

    const viewLink = screen.getByTitle('View document')
    expect(viewLink).toHaveAttribute('href', 'https://example.com/roadworthy.pdf')
    expect(viewLink).toHaveAttribute('target', '_blank')

    const downloadLink = screen.getByTitle('Download document')
    expect(downloadLink).toHaveAttribute('href', 'https://example.com/roadworthy.pdf')
    expect(downloadLink).toHaveAttribute('download', 'roadworthy.pdf')
  })
})
