/**
 * Invoice Detail Page Tests
 *
 * Tests for invoice detail page display and interactions
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '../../utils/render'
import { mockApiResponse, mockMutationResult, mockLoadingResponse, mockErrorResponse } from '../../utils/mocks'
import InvoiceDetail from '@/pages/invoices/InvoiceDetail'

// Mock the hooks
vi.mock('@/hooks/api', () => ({
  useInvoice: vi.fn(),
  useInvoicePayments: vi.fn(),
  useDeleteInvoice: vi.fn(),
  useSendInvoice: vi.fn(),
  useFinalizeInvoice: vi.fn(),
  useCancelInvoice: vi.fn(),
  useDownloadInvoicePDF: vi.fn(),
  usePrintInvoicePDF: vi.fn(),
  useGenerateInvoiceShareLink: vi.fn(),
  useRevokeInvoiceShareLink: vi.fn(),
  useRecordPayment: vi.fn(),
  useDeletePayment: vi.fn(),
}))

// Mock react-router
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useParams: () => ({ id: 'inv-123' }),
    useNavigate: () => vi.fn(),
  }
})

import * as apiHooks from '@/hooks/api'

describe('InvoiceDetail', () => {
  const mockInvoice = {
    id: 'inv-123',
    invoiceNumber: 'INV-001',
    status: 'sent' as const,
    total: 1000,
    subtotal: 870,
    taxAmount: 130,
    discount: 0,
    amountPaid: 0,
    amountDue: 1000,
    currency: 'ZAR',
    billingName: 'John Doe',
    billingEmail: 'john@example.com',
    billingAddress: null,
    issueDate: '2024-01-01T00:00:00.000Z',
    dueDate: '2024-01-31T00:00:00.000Z',
    contact: {
      id: 'contact-123',
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
    },
    lineItems: [
      {
        id: 'line-1',
        description: 'Service 1',
        quantity: 1,
        unitPrice: 1000,
        discount: 0,
        taxRate: 15,
        total: 1150,
        sortOrder: 0,
        productId: null,
        originalQuantity: null,
        primaryUnit: null,
        variableValues: null,
        calculationBreakdown: null,
        product: null,
      },
    ],
    notes: null,
    terms: null,
    paymentInstructions: null,
    deal: null,
    company: null,
    quote: null,
    sourceQuote: null,
    publicToken: null,
    publicTokenExpiresAt: null,
    sentAt: '2024-01-01T00:00:00.000Z',
    viewedAt: null,
    paidAt: null,
    finalizedAt: '2024-01-01T00:00:00.000Z',
    finalizedBy: 'user-123',
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    tenantId: 'tenant-123',
    quoteId: null,
    bookingId: null,
    dealId: null,
    companyId: null,
    contactId: 'contact-123',
    promotionId: null,
    promotionCode: null,
    promotionDiscount: null,
    internalNotes: null,
    pdfKey: null,
    pdfGeneratedAt: null,
    lastReminderSentAt: null,
    reminderCount: 0,
    ownerId: 'user-123',
    createdBy: 'user-123',
  }

  const mockPayments = [
    {
      id: 'payment-1',
      invoiceId: 'inv-123',
      bookingId: null,
      amount: 500,
      currency: 'ZAR',
      paymentMethod: 'bank_transfer' as const,
      reference: 'REF-123',
      status: 'completed' as const,
      paidAt: '2024-01-15T00:00:00.000Z',
      notes: null,
      recordedBy: 'user-123',
      createdAt: '2024-01-15T00:00:00.000Z',
      updatedAt: '2024-01-15T00:00:00.000Z',
    },
  ]

  beforeEach(() => {
    vi.clearAllMocks()

    // Setup default mocks with type casts to satisfy strict React Query types
    vi.mocked(apiHooks.useInvoice).mockReturnValue(
      mockApiResponse(mockInvoice) as unknown as ReturnType<typeof apiHooks.useInvoice>
    )
    vi.mocked(apiHooks.useInvoicePayments).mockReturnValue(
      mockApiResponse(mockPayments) as unknown as ReturnType<typeof apiHooks.useInvoicePayments>
    )
    // Use mockMutationResult helper for all mutations
    vi.mocked(apiHooks.useDeleteInvoice).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof apiHooks.useDeleteInvoice>
    )
    vi.mocked(apiHooks.useSendInvoice).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof apiHooks.useSendInvoice>
    )
    vi.mocked(apiHooks.useFinalizeInvoice).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof apiHooks.useFinalizeInvoice>
    )
    vi.mocked(apiHooks.useCancelInvoice).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof apiHooks.useCancelInvoice>
    )
    vi.mocked(apiHooks.useDownloadInvoicePDF).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof apiHooks.useDownloadInvoicePDF>
    )
    vi.mocked(apiHooks.usePrintInvoicePDF).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof apiHooks.usePrintInvoicePDF>
    )
    vi.mocked(apiHooks.useGenerateInvoiceShareLink).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof apiHooks.useGenerateInvoiceShareLink>
    )
    vi.mocked(apiHooks.useRevokeInvoiceShareLink).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof apiHooks.useRevokeInvoiceShareLink>
    )
    vi.mocked(apiHooks.useRecordPayment).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof apiHooks.useRecordPayment>
    )
    vi.mocked(apiHooks.useDeletePayment).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof apiHooks.useDeletePayment>
    )
  })

  it('displays invoice information', () => {
    render(<InvoiceDetail />)

    expect(screen.getByText('INV-001')).toBeInTheDocument()
    // Currency formatting varies by locale, check for the total amount (may appear multiple times)
    expect(screen.getAllByText(/R\s*1[\s,]*000/).length).toBeGreaterThan(0)
    // John Doe may appear in multiple places (header and contact section)
    expect(screen.getAllByText('John Doe').length).toBeGreaterThan(0)
  })

  it('displays line items', () => {
    render(<InvoiceDetail />)

    expect(screen.getByText('Service 1')).toBeInTheDocument()
  })

  it('shows record payment button for unpaid invoice', () => {
    render(<InvoiceDetail />)

    const recordPaymentButtons = screen.getAllByRole('button', { name: /record payment/i })
    expect(recordPaymentButtons.length).toBeGreaterThan(0)
  })

  it('displays payment history when payments exist', () => {
    render(<InvoiceDetail />)

    expect(screen.getByText('Payment History')).toBeInTheDocument()
    // Currency formatting varies by locale - R 500 may appear in multiple places
    expect(screen.getAllByText(/R\s*500/).length).toBeGreaterThan(0)
    expect(screen.getByText(/REF-123/)).toBeInTheDocument()
  })

  it('shows sent status badge', () => {
    render(<InvoiceDetail />)

    // Status may appear in multiple places - just verify it's present
    expect(screen.getAllByText('Sent').length).toBeGreaterThan(0)
  })

  it('displays contact information', () => {
    render(<InvoiceDetail />)

    // Contact info may appear in multiple places
    expect(screen.getAllByText('John Doe').length).toBeGreaterThan(0)
    expect(screen.getAllByText('john@example.com').length).toBeGreaterThan(0)
  })

  it('shows totals with tax breakdown', () => {
    render(<InvoiceDetail />)

    // Currency formatting varies by locale
    expect(screen.getByText(/R\s*870/)).toBeInTheDocument() // Subtotal
    expect(screen.getByText(/R\s*130/)).toBeInTheDocument() // Tax
  })

  it('hides payment button for paid invoice', () => {
    const paidInvoice = {
      ...mockInvoice,
      status: 'paid' as const,
      amountPaid: 1000,
      amountDue: 0,
      paidAt: '2024-01-20T00:00:00.000Z',
    }

    vi.mocked(apiHooks.useInvoice).mockReturnValue(
      mockApiResponse(paidInvoice) as unknown as ReturnType<typeof apiHooks.useInvoice>
    )

    render(<InvoiceDetail />)

    const recordPaymentButtons = screen.queryAllByRole('button', { name: /record payment/i })
    expect(recordPaymentButtons.length).toBe(0)
  })

  it('shows partially paid status with remaining balance', () => {
    const partiallyPaidInvoice = {
      ...mockInvoice,
      status: 'partially_paid' as const,
      amountPaid: 500,
      amountDue: 500,
    }

    vi.mocked(apiHooks.useInvoice).mockReturnValue(
      mockApiResponse(partiallyPaidInvoice) as unknown as ReturnType<typeof apiHooks.useInvoice>
    )

    render(<InvoiceDetail />)

    // Status may appear in multiple places
    expect(screen.getAllByText('Partially Paid').length).toBeGreaterThan(0)
    // Currency formatting varies by locale - amount may appear multiple times
    expect(screen.getAllByText(/R\s*500/).length).toBeGreaterThan(0) // Amount due
  })

  it('displays loading state', () => {
    vi.mocked(apiHooks.useInvoice).mockReturnValue(
      mockLoadingResponse() as unknown as ReturnType<typeof apiHooks.useInvoice>
    )

    render(<InvoiceDetail />)

    // Loader2 component renders an SVG with animate-spin class
    const container = document.querySelector('.animate-spin')
    expect(container).toBeInTheDocument()
  })

  it('displays error state for non-existent invoice', () => {
    vi.mocked(apiHooks.useInvoice).mockReturnValue(
      mockErrorResponse(new Error('Not found')) as unknown as ReturnType<typeof apiHooks.useInvoice>
    )

    render(<InvoiceDetail />)

    expect(screen.getByText('Invoice not found')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /back to invoices/i })).toBeInTheDocument()
  })
})
