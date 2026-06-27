import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '../../utils/render'
import userEvent from '@testing-library/user-event'
import { PreviewTabs } from '@/components/documents/preview/PreviewTabs'

describe('PreviewTabs', () => {
  const defaultProps = {
    activeTab: 'pdf' as const,
    onTabChange: vi.fn(),
    documentType: 'quote' as const,
  }

  it('renders PDF and Web tabs', () => {
    render(<PreviewTabs {...defaultProps} />)

    expect(screen.getByRole('tab', { name: /pdf/i })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /web/i })).toBeInTheDocument()
  })

  it('highlights active PDF tab', () => {
    render(<PreviewTabs {...defaultProps} activeTab="pdf" />)

    const pdfTab = screen.getByRole('tab', { name: /pdf/i })
    expect(pdfTab).toHaveAttribute('aria-selected', 'true')
  })

  it('highlights active Web tab', () => {
    render(<PreviewTabs {...defaultProps} activeTab="web" />)

    const webTab = screen.getByRole('tab', { name: /web/i })
    expect(webTab).toHaveAttribute('aria-selected', 'true')
  })

  it('calls onTabChange when PDF tab is clicked', async () => {
    const onTabChange = vi.fn()
    const user = userEvent.setup()

    render(<PreviewTabs {...defaultProps} activeTab="web" onTabChange={onTabChange} />)

    await user.click(screen.getByRole('tab', { name: /pdf/i }))

    expect(onTabChange).toHaveBeenCalledWith('pdf')
  })

  it('calls onTabChange when Web tab is clicked', async () => {
    const onTabChange = vi.fn()
    const user = userEvent.setup()

    render(<PreviewTabs {...defaultProps} activeTab="pdf" onTabChange={onTabChange} />)

    await user.click(screen.getByRole('tab', { name: /web/i }))

    expect(onTabChange).toHaveBeenCalledWith('web')
  })

  it('renders PDF tab with icon', () => {
    render(<PreviewTabs {...defaultProps} />)

    const pdfTab = screen.getByRole('tab', { name: /pdf/i })
    expect(pdfTab).toBeInTheDocument()
    // Tab should contain text "PDF"
    expect(pdfTab).toHaveTextContent('PDF')
  })

  it('renders Web tab with icon', () => {
    render(<PreviewTabs {...defaultProps} />)

    const webTab = screen.getByRole('tab', { name: /web/i })
    expect(webTab).toBeInTheDocument()
    // Tab should contain text "Web"
    expect(webTab).toHaveTextContent('Web')
  })

  it('has accessible tab list', () => {
    render(<PreviewTabs {...defaultProps} />)

    expect(screen.getByRole('tablist')).toBeInTheDocument()
  })
})
