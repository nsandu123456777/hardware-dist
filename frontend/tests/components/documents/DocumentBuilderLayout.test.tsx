import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '../../utils/render'
import userEvent from '@testing-library/user-event'
import { DocumentBuilderLayout } from '@/components/documents/builder/DocumentBuilderLayout'

describe('DocumentBuilderLayout', () => {
  const defaultProps = {
    documentType: 'quote' as const,
    title: 'Create Quote',
    description: 'Build a new quote for your client',
    onBack: vi.fn(),
    actions: <button>Save</button>,
    previewContent: <div data-testid="preview-content">Preview Panel</div>,
    children: <div data-testid="form-content">Form Content</div>,
  }

  beforeEach(() => {
    vi.spyOn(Storage.prototype, 'getItem').mockReturnValue(null)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('header', () => {
    it('renders title', () => {
      render(<DocumentBuilderLayout {...defaultProps} />)

      expect(screen.getByText('Create Quote')).toBeInTheDocument()
    })

    it('renders description', () => {
      render(<DocumentBuilderLayout {...defaultProps} />)

      expect(screen.getByText('Build a new quote for your client')).toBeInTheDocument()
    })

    it('renders without description', () => {
      const { description: _desc, ...propsWithoutDesc } = defaultProps
      render(<DocumentBuilderLayout {...propsWithoutDesc} />)

      expect(screen.getByText('Create Quote')).toBeInTheDocument()
    })

    it('renders action buttons', () => {
      render(<DocumentBuilderLayout {...defaultProps} />)

      expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument()
    })

    it('calls onBack when back button is clicked', async () => {
      const onBack = vi.fn()
      const user = userEvent.setup()

      render(<DocumentBuilderLayout {...defaultProps} onBack={onBack} />)

      await user.click(screen.getByRole('button', { name: /go back/i }))

      expect(onBack).toHaveBeenCalledOnce()
    })

    it('disables back button when saving', () => {
      render(<DocumentBuilderLayout {...defaultProps} isSaving={true} />)

      expect(screen.getByRole('button', { name: /go back/i })).toBeDisabled()
    })
  })

  describe('form content', () => {
    it('renders children as form content', () => {
      render(<DocumentBuilderLayout {...defaultProps} />)

      expect(screen.getByTestId('form-content')).toBeInTheDocument()
    })
  })

  describe('preview panel', () => {
    it('renders preview content when showPreview is true', () => {
      render(<DocumentBuilderLayout {...defaultProps} showPreview={true} />)

      expect(screen.getByTestId('preview-content')).toBeInTheDocument()
    })

    it('hides preview content when showPreview is false', () => {
      render(<DocumentBuilderLayout {...defaultProps} showPreview={false} />)

      // Preview should be hidden on desktop (aside panel)
      const previewPanel = screen.queryByRole('complementary')
      expect(previewPanel).not.toBeInTheDocument()
    })

    it('renders toggle button with aria-label', () => {
      render(<DocumentBuilderLayout {...defaultProps} showPreview={true} />)

      // Mobile toggle button has aria-label for accessibility
      const toggleButton = screen.getByRole('button', { name: /hide preview/i })
      expect(toggleButton).toBeInTheDocument()
    })

    it('calls onTogglePreview when toggle button is clicked', async () => {
      const onTogglePreview = vi.fn()
      const user = userEvent.setup()

      render(
        <DocumentBuilderLayout
          {...defaultProps}
          showPreview={true}
          onTogglePreview={onTogglePreview}
        />
      )

      // Find the button by aria-label
      const toggleButton = screen.getByRole('button', { name: /hide preview/i })
      await user.click(toggleButton)

      expect(onTogglePreview).toHaveBeenCalledOnce()
    })
  })

  describe('template selector', () => {
    it('renders template selector in desktop header area', () => {
      render(
        <DocumentBuilderLayout
          {...defaultProps}
          showPreview={false}
          templateSelector={<button data-testid="template-selector">Select Template</button>}
        />
      )

      // Template selector is rendered in multiple locations (desktop header and mobile area)
      const templateSelectors = screen.getAllByTestId('template-selector')
      expect(templateSelectors.length).toBeGreaterThan(0)
    })

    it('does not render template selector when not provided', () => {
      render(<DocumentBuilderLayout {...defaultProps} />)

      expect(screen.queryByTestId('template-selector')).not.toBeInTheDocument()
    })
  })


  describe('different document types', () => {
    it('works with quote document type', () => {
      render(<DocumentBuilderLayout {...defaultProps} documentType="quote" />)

      expect(screen.getByText('Create Quote')).toBeInTheDocument()
    })

    it('works with invoice document type', () => {
      render(
        <DocumentBuilderLayout
          {...defaultProps}
          documentType="invoice"
          title="Create Invoice"
        />
      )

      expect(screen.getByText('Create Invoice')).toBeInTheDocument()
    })
  })
})
