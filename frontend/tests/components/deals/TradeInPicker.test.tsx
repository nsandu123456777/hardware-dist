import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '../../utils/render'
import userEvent from '@testing-library/user-event'
import { TradeInPicker } from '@/components/deals/TradeInPicker'

// Mock the hooks
vi.mock('@/hooks/api/useTradeIns', () => ({
  useAvailableTradeIns: vi.fn(),
}))

import { useAvailableTradeIns } from '@/hooks/api/useTradeIns'

// Mock trade-in data with various statuses
const mockTradeIns = [
  {
    id: 'ti-1',
    year: 2020,
    make: 'Toyota',
    model: 'Corolla',
    vin: 'ABC123456789',
    registrationNo: 'CA 123-456',
    status: 'APPROVED',
    offeredValue: 150000,
    acceptedValue: 145000,
  },
  {
    id: 'ti-2',
    year: 2019,
    make: 'Honda',
    model: 'Civic',
    vin: 'DEF987654321',
    registrationNo: 'GP 789-012',
    status: 'PENDING',
    offeredValue: null,
    acceptedValue: null,
  },
  {
    id: 'ti-3',
    year: 2021,
    make: 'Ford',
    model: 'Ranger',
    vin: 'GHI456789012',
    registrationNo: null,
    status: 'APPRAISED',
    offeredValue: 280000,
    acceptedValue: null,
  },
]

describe('TradeInPicker', () => {
  const mockOnLink = vi.fn()
  const defaultProps = {
    dealId: 'deal-123',
    linkedTradeInIds: [] as string[],
    onLink: mockOnLink,
  }

  beforeEach(() => {
    vi.clearAllMocks()

    vi.mocked(useAvailableTradeIns).mockReturnValue({
      data: mockTradeIns,
      isLoading: false,
      error: null,
    } as ReturnType<typeof useAvailableTradeIns>)
  })

  describe('Basic Rendering', () => {
    it('renders the Add button trigger', () => {
      render(<TradeInPicker {...defaultProps} />)
      expect(screen.getByRole('button', { name: /add/i })).toBeInTheDocument()
    })

    it('opens dialog when Add button is clicked', async () => {
      const user = userEvent.setup()
      render(<TradeInPicker {...defaultProps} />)

      await user.click(screen.getByRole('button', { name: /add/i }))

      expect(screen.getByRole('dialog')).toBeInTheDocument()
      expect(screen.getByText('Add Trade-In')).toBeInTheDocument()
    })

    it('shows search input in dialog', async () => {
      const user = userEvent.setup()
      render(<TradeInPicker {...defaultProps} />)

      await user.click(screen.getByRole('button', { name: /add/i }))

      expect(screen.getByPlaceholderText(/search by vin/i)).toBeInTheDocument()
    })
  })

  describe('Trade-In List', () => {
    it('displays trade-ins with vehicle details', async () => {
      const user = userEvent.setup()
      render(<TradeInPicker {...defaultProps} />)

      await user.click(screen.getByRole('button', { name: /add/i }))

      expect(screen.getByText('2020 Toyota Corolla')).toBeInTheDocument()
      expect(screen.getByText('2019 Honda Civic')).toBeInTheDocument()
      expect(screen.getByText('2021 Ford Ranger')).toBeInTheDocument()
    })

    it('shows registration number when available', async () => {
      const user = userEvent.setup()
      render(<TradeInPicker {...defaultProps} />)

      await user.click(screen.getByRole('button', { name: /add/i }))

      expect(screen.getByText('CA 123-456')).toBeInTheDocument()
      expect(screen.getByText('GP 789-012')).toBeInTheDocument()
    })

    it('shows status badges for each trade-in', async () => {
      const user = userEvent.setup()
      render(<TradeInPicker {...defaultProps} />)

      await user.click(screen.getByRole('button', { name: /add/i }))

      expect(screen.getByText('APPROVED')).toBeInTheDocument()
      expect(screen.getByText('PENDING')).toBeInTheDocument()
      expect(screen.getByText('APPRAISED')).toBeInTheDocument()
    })

    it('shows "Pending valuation" for trade-ins without value', async () => {
      const user = userEvent.setup()
      render(<TradeInPicker {...defaultProps} />)

      await user.click(screen.getByRole('button', { name: /add/i }))

      expect(screen.getByText('Pending valuation')).toBeInTheDocument()
    })

    it('shows value for appraised trade-ins', async () => {
      const user = userEvent.setup()
      render(<TradeInPicker {...defaultProps} />)

      await user.click(screen.getByRole('button', { name: /add/i }))

      // Approved trade-in should show acceptedValue
      expect(screen.getByText(/145.*000/)).toBeInTheDocument()
      // Appraised trade-in should show offeredValue
      expect(screen.getByText(/280.*000/)).toBeInTheDocument()
    })
  })

  describe('Linking Trade-Ins', () => {
    it('calls onLink when a trade-in is clicked', async () => {
      const user = userEvent.setup()
      render(<TradeInPicker {...defaultProps} />)

      await user.click(screen.getByRole('button', { name: /add/i }))
      await user.click(screen.getByText('2020 Toyota Corolla'))

      expect(mockOnLink).toHaveBeenCalledWith('ti-1')
    })

    it('closes dialog after linking', async () => {
      const user = userEvent.setup()
      render(<TradeInPicker {...defaultProps} />)

      await user.click(screen.getByRole('button', { name: /add/i }))
      await user.click(screen.getByText('2020 Toyota Corolla'))

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      })
    })

    it('shows "Already linked" badge for linked trade-ins', async () => {
      const user = userEvent.setup()
      render(<TradeInPicker {...defaultProps} linkedTradeInIds={['ti-1']} />)

      await user.click(screen.getByRole('button', { name: /add/i }))

      expect(screen.getByText('Already linked')).toBeInTheDocument()
    })

    it('disables linked trade-ins from being clicked', async () => {
      const user = userEvent.setup()
      render(<TradeInPicker {...defaultProps} linkedTradeInIds={['ti-1']} />)

      await user.click(screen.getByRole('button', { name: /add/i }))
      await user.click(screen.getByText('2020 Toyota Corolla'))

      expect(mockOnLink).not.toHaveBeenCalled()
    })
  })

  describe('Create New Trade-In', () => {
    it('shows "Create New Trade-In" button', async () => {
      const user = userEvent.setup()
      render(<TradeInPicker {...defaultProps} />)

      await user.click(screen.getByRole('button', { name: /add/i }))

      expect(screen.getByRole('link', { name: /create new trade-in/i })).toBeInTheDocument()
    })

    it('links to trade-in create page with dealId', async () => {
      const user = userEvent.setup()
      render(<TradeInPicker {...defaultProps} />)

      await user.click(screen.getByRole('button', { name: /add/i }))

      const createLink = screen.getByRole('link', { name: /create new trade-in/i })
      expect(createLink).toHaveAttribute('href', '/trade-ins/new?dealId=deal-123')
    })
  })

  describe('Empty State', () => {
    it('shows empty state when no trade-ins available', async () => {
      vi.mocked(useAvailableTradeIns).mockReturnValue({
        data: [],
        isLoading: false,
        error: null,
      } as ReturnType<typeof useAvailableTradeIns>)

      const user = userEvent.setup()
      render(<TradeInPicker {...defaultProps} />)

      await user.click(screen.getByRole('button', { name: /add/i }))

      expect(screen.getByText('No trade-ins found')).toBeInTheDocument()
      expect(screen.getByText('Create a new one to get started')).toBeInTheDocument()
    })

    it('still shows create button in empty state', async () => {
      vi.mocked(useAvailableTradeIns).mockReturnValue({
        data: [],
        isLoading: false,
        error: null,
      } as ReturnType<typeof useAvailableTradeIns>)

      const user = userEvent.setup()
      render(<TradeInPicker {...defaultProps} />)

      await user.click(screen.getByRole('button', { name: /add/i }))

      expect(screen.getByRole('link', { name: /create new trade-in/i })).toBeInTheDocument()
    })
  })

  describe('Loading State', () => {
    it('shows loading message while fetching', async () => {
      vi.mocked(useAvailableTradeIns).mockReturnValue({
        data: undefined,
        isLoading: true,
        error: null,
      } as ReturnType<typeof useAvailableTradeIns>)

      const user = userEvent.setup()
      render(<TradeInPicker {...defaultProps} />)

      await user.click(screen.getByRole('button', { name: /add/i }))

      expect(screen.getByText('Loading trade-ins...')).toBeInTheDocument()
    })
  })

  describe('Disabled State', () => {
    it('disables trigger button when disabled prop is true', () => {
      render(<TradeInPicker {...defaultProps} disabled />)

      expect(screen.getByRole('button', { name: /add/i })).toBeDisabled()
    })
  })

  describe('Controlled Mode', () => {
    it('can be controlled externally', async () => {
      const onOpenChange = vi.fn()
      render(<TradeInPicker {...defaultProps} open={true} onOpenChange={onOpenChange} hideTrigger />)

      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })

    it('hides trigger when hideTrigger is true', () => {
      render(<TradeInPicker {...defaultProps} open={false} hideTrigger />)

      expect(screen.queryByRole('button', { name: /add/i })).not.toBeInTheDocument()
    })
  })
})
