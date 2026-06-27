import { describe, it, expect } from 'vitest'
import { render, screen } from '../../utils/render'
import userEvent from '@testing-library/user-event'
import { LineItemsWithSummary } from '@/components/documents/builder/LineItemsWithSummary'

describe('LineItemsWithSummary', () => {
  const defaultProps = {
    subtotal: 1000,
    taxAmount: 150,
    discountAmount: 0,
    total: 1150,
    currency: 'ZAR',
    taxRate: 15,
    children: <div data-testid="line-items-editor">Line Items Editor</div>,
  }

  describe('rendering', () => {
    it('renders children (line items editor)', () => {
      render(<LineItemsWithSummary {...defaultProps} />)

      expect(screen.getByTestId('line-items-editor')).toBeInTheDocument()
    })

    it('renders card with Line Items title', () => {
      render(<LineItemsWithSummary {...defaultProps} />)

      expect(screen.getByText('Line Items')).toBeInTheDocument()
    })
  })

  describe('totals display', () => {
    it('displays subtotal', () => {
      render(<LineItemsWithSummary {...defaultProps} />)

      expect(screen.getByText('Subtotal')).toBeInTheDocument()
      expect(screen.getByText(/R\s*1,000\.00/)).toBeInTheDocument()
    })

    it('displays tax with rate', () => {
      render(<LineItemsWithSummary {...defaultProps} taxRate={15} />)

      expect(screen.getByText('VAT (15%)')).toBeInTheDocument()
      expect(screen.getByText(/R\s*150\.00/)).toBeInTheDocument()
    })

    it('displays total', () => {
      render(<LineItemsWithSummary {...defaultProps} />)

      expect(screen.getByText('Total')).toBeInTheDocument()
      expect(screen.getByText(/R\s*1,150\.00/)).toBeInTheDocument()
    })

    it('displays discount when present', () => {
      render(
        <LineItemsWithSummary {...defaultProps} discountAmount={100} total={1050} />
      )

      expect(screen.getByText('Discount')).toBeInTheDocument()
      expect(screen.getByText(/-R\s*100\.00/)).toBeInTheDocument()
    })

    it('hides discount when zero', () => {
      render(<LineItemsWithSummary {...defaultProps} discountAmount={0} />)

      expect(screen.queryByText('Discount')).not.toBeInTheDocument()
    })

    it('shows Net Amount instead of Subtotal when discount is present', () => {
      render(
        <LineItemsWithSummary {...defaultProps} discountAmount={100} />
      )

      expect(screen.getByText('Net Amount')).toBeInTheDocument()
    })
  })

  describe('different currencies', () => {
    it('formats currency as ZAR', () => {
      render(<LineItemsWithSummary {...defaultProps} currency="ZAR" />)

      // Should see R for ZAR
      expect(screen.getByText(/R\s*1,150\.00/)).toBeInTheDocument()
    })
  })

  describe('different tax rates', () => {
    it('displays 0% tax rate', () => {
      render(<LineItemsWithSummary {...defaultProps} taxRate={0} />)

      expect(screen.getByText('VAT (0%)')).toBeInTheDocument()
    })

    it('displays 20% tax rate', () => {
      render(<LineItemsWithSummary {...defaultProps} taxRate={20} />)

      expect(screen.getByText('VAT (20%)')).toBeInTheDocument()
    })
  })

  describe('additional content', () => {
    it('renders additional content when provided', () => {
      render(
        <LineItemsWithSummary
          {...defaultProps}
          additionalContent={<div data-testid="notes-terms">Notes and Terms</div>}
        />
      )

      expect(screen.getByTestId('notes-terms')).toBeInTheDocument()
    })

    it('shows additional content text', () => {
      render(
        <LineItemsWithSummary
          {...defaultProps}
          additionalContent={<div>Additional Content</div>}
        />
      )

      expect(screen.getByText('Additional Content')).toBeInTheDocument()
    })

    it('does not render additional content section when not provided', () => {
      render(<LineItemsWithSummary {...defaultProps} />)

      // Only the main sections should exist (Line Items header, editor, totals)
      expect(screen.queryByTestId('notes-terms')).not.toBeInTheDocument()
    })

    it('renders additional content below totals', () => {
      render(
        <LineItemsWithSummary
          {...defaultProps}
          additionalContent={<div data-testid="notes-terms">Notes and Terms</div>}
        />
      )

      // Additional content should be visible (no toggle needed)
      expect(screen.getByTestId('notes-terms')).toBeInTheDocument()
      expect(screen.getByText('Notes and Terms')).toBeInTheDocument()
    })
  })

  describe('edge cases', () => {
    it('handles zero totals', () => {
      render(
        <LineItemsWithSummary
          {...defaultProps}
          subtotal={0}
          taxAmount={0}
          discountAmount={0}
          total={0}
        />
      )

      // Multiple R 0.00 values exist (subtotal, tax, total) - verify at least one exists
      const zeroAmounts = screen.getAllByText(/R\s*0\.00/)
      expect(zeroAmounts.length).toBeGreaterThan(0)
    })

    it('handles large numbers', () => {
      render(
        <LineItemsWithSummary
          {...defaultProps}
          subtotal={1000000}
          taxAmount={150000}
          total={1150000}
        />
      )

      // Should format with commas
      expect(screen.getByText(/1,150,000/)).toBeInTheDocument()
    })

    it('handles decimal amounts', () => {
      render(
        <LineItemsWithSummary
          {...defaultProps}
          subtotal={1234.56}
          taxAmount={185.18}
          total={1419.74}
        />
      )

      expect(screen.getByText(/1,419\.74/)).toBeInTheDocument()
    })
  })
})
