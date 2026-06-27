/**
 * Billing Page Tests
 *
 * Tests for the consolidated billing page with tabs:
 * - Overview, Quotes, Invoices, Templates
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '../../utils/render'
import { mockApiResponse } from '../../utils/mocks'
import Billing from '@/pages/billing/Billing'

// Mock the hooks from @/hooks/api (index)
vi.mock('@/hooks/api', () => ({
  useQuotes: vi.fn(),
  useInvoices: vi.fn(),
  useQuoteTemplates: vi.fn(),
  useDeleteQuote: vi.fn(),
  useDeleteInvoice: vi.fn(),
  useDeleteQuoteTemplate: vi.fn(),
  useDownloadQuotePDF: vi.fn(),
  useDownloadInvoicePDF: vi.fn(),
  useDuplicateQuoteTemplate: vi.fn(),
  useTenantBillingSettings: vi.fn(),
  useSetDefaultQuoteTemplate: vi.fn(),
  useSendQuote: vi.fn(),
  useSendInvoice: vi.fn(),
  useFinalizeInvoice: vi.fn(),
  useCancelInvoice: vi.fn(),
}))

// Mock the direct imports from useQuoteTemplates (TemplatesContent imports from here)
vi.mock('@/hooks/api/useQuoteTemplates', () => ({
  useQuoteTemplates: vi.fn(),
  useDeleteQuoteTemplate: vi.fn(),
  useDuplicateQuoteTemplate: vi.fn(),
  useSetDefaultQuoteTemplate: vi.fn(),
  useTenantDefaultTemplates: vi.fn(),
  useSetTenantQuoteDefault: vi.fn(),
  useSetTenantInvoiceDefault: vi.fn(),
}))

// Mock react-router with searchParams
const mockSetSearchParams = vi.fn()
let mockSearchParams = new URLSearchParams()

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useSearchParams: () => [mockSearchParams, mockSetSearchParams],
  }
})

import * as apiHooks from '@/hooks/api'
import * as quoteTemplateHooks from '@/hooks/api/useQuoteTemplates'

// Helper to mock tenant defaults response
function mockTenantDefaultsResponse() {
  return {
    data: { defaultQuoteTemplateId: null, defaultInvoiceTemplateId: null },
    isLoading: false,
    isError: false,
    error: null,
    isFetching: false,
    isSuccess: true,
    refetch: vi.fn(),
    status: 'success' as const,
  }
}

// Mock mutation result
function mockMutationResult() {
  return {
    mutate: vi.fn(),
    mutateAsync: vi.fn().mockResolvedValue(undefined),
    isPending: false,
    isIdle: true,
    isError: false,
    isSuccess: false,
    error: null,
    data: undefined,
    reset: vi.fn(),
    status: 'idle' as const,
    variables: undefined,
    context: undefined,
    failureCount: 0,
    failureReason: null,
    isPaused: false,
    submittedAt: 0,
  }
}

describe('Billing', () => {
  // Mock data structure for useQuotes - returns { data: [...], pagination: {...} }
  const mockQuotes = {
    data: [
      {
        id: 'quote-1',
        quoteNumber: 'Q-001',
        status: 'sent',
        total: 1000,
        type: 'vehicle_sale',
        createdAt: '2024-01-01T00:00:00.000Z',
        contact: { firstName: 'John', lastName: 'Doe' },
        lineItems: [],
      },
    ],
    pagination: { total: 1, page: 1, limit: 20, pages: 1 },
  }

  // Mock data structure for useInvoices - returns { data: [...], pagination: {...} }
  const mockInvoices = {
    data: [
      {
        id: 'inv-1',
        invoiceNumber: 'INV-001',
        status: 'paid',
        total: 2000,
        type: 'vehicle_sale',
        amountDue: 0,
        amountPaid: 2000,
        createdAt: '2024-01-02T00:00:00.000Z',
        billingName: 'Jane Smith',
      },
    ],
    pagination: { total: 1, page: 1, limit: 20, pages: 1 },
  }

  // Mock data structure for useQuoteTemplates - returns { templates: [...], pagination: {...} }
  const mockTemplates = {
    templates: [
      {
        id: 'template-1',
        name: 'Standard Quote',
        description: 'A standard quote template',
        isDefault: true,
        isActive: true,
        pdfLayout: 'modern',
        branding: {
          primaryColor: '#1e40af',
          accentColor: '#3b82f6',
          showCompanyAddress: true,
          showWebsite: true,
          showPageNumbers: true,
        },
        defaultTerms: null,
        defaultNotes: null,
        defaultValidityDays: 30,
        defaultCurrency: 'ZAR',
        defaultTaxRate: 15,
        defaultDiscount: 0,
        defaultLineItems: [],
        paymentInstructions: null,
        usageCount: 5,
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    ],
    pagination: { total: 1, page: 1, limit: 20, pages: 1 },
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockSearchParams = new URLSearchParams()

    // Setup default mocks for query hooks
    vi.mocked(apiHooks.useQuotes).mockReturnValue(
      mockApiResponse(mockQuotes) as unknown as ReturnType<typeof apiHooks.useQuotes>
    )
    vi.mocked(apiHooks.useInvoices).mockReturnValue(
      mockApiResponse(mockInvoices) as unknown as ReturnType<typeof apiHooks.useInvoices>
    )
    vi.mocked(apiHooks.useQuoteTemplates).mockReturnValue(
      mockApiResponse(mockTemplates) as unknown as ReturnType<typeof apiHooks.useQuoteTemplates>
    )
    // Also mock the direct import used by TemplatesContent
    vi.mocked(quoteTemplateHooks.useQuoteTemplates).mockReturnValue(
      mockApiResponse(mockTemplates) as unknown as ReturnType<typeof quoteTemplateHooks.useQuoteTemplates>
    )
    vi.mocked(apiHooks.useTenantBillingSettings).mockReturnValue(
      mockApiResponse(null) as unknown as ReturnType<typeof apiHooks.useTenantBillingSettings>
    )

    // Setup default mocks for mutation hooks
    vi.mocked(apiHooks.useDeleteQuote).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof apiHooks.useDeleteQuote>
    )
    vi.mocked(apiHooks.useDeleteInvoice).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof apiHooks.useDeleteInvoice>
    )
    vi.mocked(apiHooks.useDeleteQuoteTemplate).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof apiHooks.useDeleteQuoteTemplate>
    )
    vi.mocked(quoteTemplateHooks.useDeleteQuoteTemplate).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof quoteTemplateHooks.useDeleteQuoteTemplate>
    )
    vi.mocked(apiHooks.useDownloadQuotePDF).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof apiHooks.useDownloadQuotePDF>
    )
    vi.mocked(apiHooks.useDownloadInvoicePDF).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof apiHooks.useDownloadInvoicePDF>
    )
    vi.mocked(apiHooks.useDuplicateQuoteTemplate).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof apiHooks.useDuplicateQuoteTemplate>
    )
    vi.mocked(quoteTemplateHooks.useDuplicateQuoteTemplate).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof quoteTemplateHooks.useDuplicateQuoteTemplate>
    )
    vi.mocked(apiHooks.useSetDefaultQuoteTemplate).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof apiHooks.useSetDefaultQuoteTemplate>
    )
    vi.mocked(quoteTemplateHooks.useSetDefaultQuoteTemplate).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof quoteTemplateHooks.useSetDefaultQuoteTemplate>
    )
    vi.mocked(quoteTemplateHooks.useTenantDefaultTemplates).mockReturnValue(
      mockTenantDefaultsResponse() as unknown as ReturnType<typeof quoteTemplateHooks.useTenantDefaultTemplates>
    )
    vi.mocked(quoteTemplateHooks.useSetTenantQuoteDefault).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof quoteTemplateHooks.useSetTenantQuoteDefault>
    )
    vi.mocked(quoteTemplateHooks.useSetTenantInvoiceDefault).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof quoteTemplateHooks.useSetTenantInvoiceDefault>
    )
    vi.mocked(apiHooks.useSendQuote).mockReturnValue(
      mockMutationResult() as unknown as ReturnType<typeof apiHooks.useSendQuote>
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
  })

  it('renders the billing page with title', () => {
    render(<Billing />)

    expect(screen.getByText('Billing')).toBeInTheDocument()
  })

  it('renders all tab buttons', () => {
    render(<Billing />)

    expect(screen.getByText('Overview')).toBeInTheDocument()
    expect(screen.getByText('Quotes')).toBeInTheDocument()
    expect(screen.getByText('Invoices')).toBeInTheDocument()
    expect(screen.getByText('Templates')).toBeInTheDocument()
  })

  it('defaults to overview tab (no tab in URL)', () => {
    render(<Billing />)

    // Overview tab should have primary color when active
    const overviewTab = screen.getByText('Overview')
    expect(overviewTab).toHaveClass('text-primary')
  })

  it('switches to quotes tab when clicked', () => {
    render(<Billing />)

    const quotesTab = screen.getByText('Quotes')
    fireEvent.click(quotesTab)

    expect(mockSetSearchParams).toHaveBeenCalled()
  })

  it('switches to invoices tab when clicked', () => {
    render(<Billing />)

    const invoicesTab = screen.getByText('Invoices')
    fireEvent.click(invoicesTab)

    expect(mockSetSearchParams).toHaveBeenCalled()
  })

  it('switches to templates tab when clicked', () => {
    render(<Billing />)

    const templatesTab = screen.getByText('Templates')
    fireEvent.click(templatesTab)

    expect(mockSetSearchParams).toHaveBeenCalled()
  })

  it('respects tab from URL search params - quotes', () => {
    mockSearchParams = new URLSearchParams('tab=quotes')

    render(<Billing />)

    const quotesTab = screen.getByText('Quotes')
    expect(quotesTab).toHaveClass('text-primary')
  })

  it('respects tab from URL search params - invoices', () => {
    mockSearchParams = new URLSearchParams('tab=invoices')

    render(<Billing />)

    const invoicesTab = screen.getByText('Invoices')
    expect(invoicesTab).toHaveClass('text-primary')
  })

  it('respects tab from URL search params - templates', () => {
    mockSearchParams = new URLSearchParams('tab=templates')

    render(<Billing />)

    const templatesTab = screen.getByText('Templates')
    expect(templatesTab).toHaveClass('text-primary')
  })

  it('shows quotes tab content when tab=quotes', () => {
    mockSearchParams = new URLSearchParams('tab=quotes')

    render(<Billing />)

    // Should show quotes content (quote number from mock data)
    expect(screen.getByText('Q-001')).toBeInTheDocument()
  })

  it('shows invoices tab content when tab=invoices', () => {
    mockSearchParams = new URLSearchParams('tab=invoices')

    render(<Billing />)

    // Should show invoices content (invoice number from mock data)
    expect(screen.getByText('INV-001')).toBeInTheDocument()
  })

  it('shows templates tab content when tab=templates', () => {
    mockSearchParams = new URLSearchParams('tab=templates')

    render(<Billing />)

    // Should show templates content (template name appears in multiple places: stats and card)
    const templateNameElements = screen.getAllByText('Standard Quote')
    expect(templateNameElements.length).toBeGreaterThan(0)
  })

  it('shows Create Quote button on quotes tab', () => {
    mockSearchParams = new URLSearchParams('tab=quotes')

    render(<Billing />)

    expect(screen.getByText('Create Quote')).toBeInTheDocument()
  })

  it('shows Create Invoice button on invoices tab', () => {
    mockSearchParams = new URLSearchParams('tab=invoices')

    render(<Billing />)

    expect(screen.getByText('Create Invoice')).toBeInTheDocument()
  })

  it('shows Create Template button on templates tab', () => {
    mockSearchParams = new URLSearchParams('tab=templates')

    render(<Billing />)

    expect(screen.getByText('Create Template')).toBeInTheDocument()
  })
})
