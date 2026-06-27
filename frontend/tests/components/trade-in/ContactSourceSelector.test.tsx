/* eslint-disable @typescript-eslint/no-explicit-any -- Test mocks use partial implementations */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '../../utils/render'
import userEvent from '@testing-library/user-event'
import { ContactSourceSelector, type DealContext } from '@/components/trade-in/ContactSourceSelector'

// Mock the hooks
vi.mock('@/hooks/api/useContacts', () => ({
  useContacts: vi.fn(),
  useCreateContact: vi.fn(),
}))

import { useContacts, useCreateContact } from '@/hooks/api/useContacts'

// Mock contact data
const mockContacts = [
  { id: 'contact-1', firstName: 'John', lastName: 'Doe', email: 'john@example.com', phone: '+27821234567' },
  { id: 'contact-2', firstName: 'Jane', lastName: 'Smith', email: 'jane@example.com', phone: null },
  { id: 'contact-3', firstName: 'Bob', lastName: 'Wilson', email: null, phone: '+27829876543' },
]

// Mock deal context
const mockDealContext: DealContext = {
  dealId: 'deal-123',
  dealName: 'Toyota Corolla 2023 Sale',
  contact: {
    id: 'contact-deal',
    firstName: 'Sarah',
    lastName: 'Connor',
    email: 'sarah@skynet.com',
    phone: '+27821111111',
  },
}

describe('ContactSourceSelector', () => {
  const mockOnChange = vi.fn()
  const mockMutateAsync = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()

    // Default mock implementation for useContacts
    vi.mocked(useContacts).mockReturnValue({
      data: { data: mockContacts, pagination: { total: 3, page: 1, limit: 50, totalPages: 1, hasNextPage: false, hasPrevPage: false } },
      isLoading: false,
      error: null,
    } as ReturnType<typeof useContacts>)

    // Default mock implementation for useCreateContact
    vi.mocked(useCreateContact).mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: false,
    } as any)
  })

  describe('Standard Selection Mode', () => {
    it('renders placeholder when no contact selected', () => {
      render(<ContactSourceSelector value={null} onChange={mockOnChange} />)

      expect(screen.getByRole('combobox')).toHaveTextContent('Select customer...')
    })

    it('renders custom placeholder', () => {
      render(<ContactSourceSelector value={null} onChange={mockOnChange} placeholder="Choose a contact..." />)

      expect(screen.getByRole('combobox')).toHaveTextContent('Choose a contact...')
    })

    it('shows selected contact name when value is set', () => {
      render(<ContactSourceSelector value="contact-1" onChange={mockOnChange} />)

      expect(screen.getByRole('combobox')).toHaveTextContent('John Doe')
    })

    it('opens popover when clicked', async () => {
      const user = userEvent.setup()
      render(<ContactSourceSelector value={null} onChange={mockOnChange} />)

      await user.click(screen.getByRole('combobox'))

      expect(screen.getByPlaceholderText('Search contacts...')).toBeInTheDocument()
    })

    it('displays contacts in dropdown', async () => {
      const user = userEvent.setup()
      render(<ContactSourceSelector value={null} onChange={mockOnChange} />)

      await user.click(screen.getByRole('combobox'))

      expect(screen.getByText('John Doe')).toBeInTheDocument()
      expect(screen.getByText('Jane Smith')).toBeInTheDocument()
      expect(screen.getByText('Bob Wilson')).toBeInTheDocument()
    })

    it('calls onChange when contact is selected', async () => {
      const user = userEvent.setup()
      render(<ContactSourceSelector value={null} onChange={mockOnChange} />)

      await user.click(screen.getByRole('combobox'))
      await user.click(screen.getByText('Jane Smith'))

      expect(mockOnChange).toHaveBeenCalledWith('contact-2')
    })

    it('shows loading state when contacts are loading', async () => {
      vi.mocked(useContacts).mockReturnValue({
        data: null,
        isLoading: true,
        error: null,
      } as any)

      const user = userEvent.setup()
      render(<ContactSourceSelector value={null} onChange={mockOnChange} />)

      await user.click(screen.getByRole('combobox'))

      // Look for the spinner (Loader2 icon has animate-spin class)
      const spinner = document.querySelector('.animate-spin')
      expect(spinner).toBeInTheDocument()
    })

    it('can be disabled', () => {
      render(<ContactSourceSelector value={null} onChange={mockOnChange} disabled />)

      expect(screen.getByRole('combobox')).toBeDisabled()
    })

    it('shows error message when error prop is provided', () => {
      render(<ContactSourceSelector value={null} onChange={mockOnChange} error="Contact is required" />)

      expect(screen.getByText('Contact is required')).toBeInTheDocument()
    })

    it('applies error styling when error is present', () => {
      render(<ContactSourceSelector value={null} onChange={mockOnChange} error="Contact is required" />)

      expect(screen.getByRole('combobox')).toHaveClass('border-destructive')
    })

    it('shows "Change" button when contact is selected', () => {
      render(<ContactSourceSelector value="contact-1" onChange={mockOnChange} />)

      expect(screen.getByText('Change')).toBeInTheDocument()
    })

    it('clears selection when Change button is clicked', async () => {
      const user = userEvent.setup()
      render(<ContactSourceSelector value="contact-1" onChange={mockOnChange} />)

      await user.click(screen.getByText('Change'))

      expect(mockOnChange).toHaveBeenCalledWith(null)
    })
  })

  describe('Deal Context Mode', () => {
    it('renders read-only display when deal context is provided', () => {
      render(<ContactSourceSelector value={mockDealContext.contact.id} onChange={mockOnChange} dealContext={mockDealContext} />)

      expect(screen.getByText('Sarah Connor')).toBeInTheDocument()
      expect(screen.getByText(/From deal: Toyota Corolla 2023 Sale/)).toBeInTheDocument()
    })

    it('shows contact email in deal context display', () => {
      render(<ContactSourceSelector value={mockDealContext.contact.id} onChange={mockOnChange} dealContext={mockDealContext} />)

      expect(screen.getByText(/sarah@skynet.com/)).toBeInTheDocument()
    })

    it('does not show combobox when deal context is provided', () => {
      render(<ContactSourceSelector value={mockDealContext.contact.id} onChange={mockOnChange} dealContext={mockDealContext} />)

      expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    })

    it('does not show Change button in deal context mode', () => {
      render(<ContactSourceSelector value={mockDealContext.contact.id} onChange={mockOnChange} dealContext={mockDealContext} />)

      expect(screen.queryByText('Change')).not.toBeInTheDocument()
    })
  })

  describe('Create Contact Dialog', () => {
    it('shows "Create new contact" option in dropdown', async () => {
      const user = userEvent.setup()
      render(<ContactSourceSelector value={null} onChange={mockOnChange} />)

      await user.click(screen.getByRole('combobox'))

      expect(screen.getByText('Create new contact')).toBeInTheDocument()
    })

    it('opens create dialog when "Create new contact" is clicked', async () => {
      const user = userEvent.setup()
      render(<ContactSourceSelector value={null} onChange={mockOnChange} />)

      await user.click(screen.getByRole('combobox'))
      await user.click(screen.getByText('Create new contact'))

      expect(screen.getByRole('dialog')).toBeInTheDocument()
      expect(screen.getByLabelText('First Name *')).toBeInTheDocument()
      expect(screen.getByLabelText('Last Name *')).toBeInTheDocument()
    })

    it('pre-fills name from search term when opening create dialog', async () => {
      const user = userEvent.setup()
      render(<ContactSourceSelector value={null} onChange={mockOnChange} />)

      await user.click(screen.getByRole('combobox'))
      await user.type(screen.getByPlaceholderText('Search contacts...'), 'Michael Jordan')
      await user.click(screen.getByText('Create new contact'))

      expect(screen.getByLabelText('First Name *')).toHaveValue('Michael')
      expect(screen.getByLabelText('Last Name *')).toHaveValue('Jordan')
    })

    it('creates contact and selects it', async () => {
      const createdContact = { id: 'new-contact-123', firstName: 'New', lastName: 'Contact' }
      mockMutateAsync.mockResolvedValue(createdContact)

      const user = userEvent.setup()
      render(<ContactSourceSelector value={null} onChange={mockOnChange} />)

      await user.click(screen.getByRole('combobox'))
      await user.click(screen.getByText('Create new contact'))

      await user.type(screen.getByLabelText('First Name *'), 'New')
      await user.type(screen.getByLabelText('Last Name *'), 'Contact')
      await user.type(screen.getByLabelText('Email'), 'new@example.com')
      await user.click(screen.getByRole('button', { name: 'Create Contact' }))

      await waitFor(() => {
        expect(mockMutateAsync).toHaveBeenCalledWith({
          firstName: 'New',
          lastName: 'Contact',
          email: 'new@example.com',
          phone: undefined,
        })
      })

      expect(mockOnChange).toHaveBeenCalledWith('new-contact-123')
    })

    it('disables create button when first name is empty', async () => {
      const user = userEvent.setup()
      render(<ContactSourceSelector value={null} onChange={mockOnChange} />)

      await user.click(screen.getByRole('combobox'))
      await user.click(screen.getByText('Create new contact'))

      await user.type(screen.getByLabelText('Last Name *'), 'Contact')

      expect(screen.getByRole('button', { name: 'Create Contact' })).toBeDisabled()
    })

    it('disables create button when last name is empty', async () => {
      const user = userEvent.setup()
      render(<ContactSourceSelector value={null} onChange={mockOnChange} />)

      await user.click(screen.getByRole('combobox'))
      await user.click(screen.getByText('Create new contact'))

      await user.type(screen.getByLabelText('First Name *'), 'New')

      expect(screen.getByRole('button', { name: 'Create Contact' })).toBeDisabled()
    })

    it('closes dialog on cancel', async () => {
      const user = userEvent.setup()
      render(<ContactSourceSelector value={null} onChange={mockOnChange} />)

      await user.click(screen.getByRole('combobox'))
      await user.click(screen.getByText('Create new contact'))

      expect(screen.getByRole('dialog')).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Cancel' }))

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      })
    })

    it('shows loading state during contact creation', async () => {
      vi.mocked(useCreateContact).mockReturnValue({
        mutateAsync: mockMutateAsync,
        isPending: true,
      } as any)

      const user = userEvent.setup()
      render(<ContactSourceSelector value={null} onChange={mockOnChange} />)

      await user.click(screen.getByRole('combobox'))
      await user.click(screen.getByText('Create new contact'))

      await user.type(screen.getByLabelText('First Name *'), 'New')
      await user.type(screen.getByLabelText('Last Name *'), 'Contact')

      // Button should be disabled when pending
      expect(screen.getByRole('button', { name: /Create Contact/i })).toBeDisabled()
    })
  })

  describe('Empty State', () => {
    it('shows empty message and create option when search returns no results', async () => {
      vi.mocked(useContacts).mockReturnValue({
        data: { data: [], pagination: { total: 0, page: 1, limit: 50, totalPages: 0, hasNextPage: false, hasPrevPage: false } },
        isLoading: false,
        error: null,
      } as ReturnType<typeof useContacts>)

      const user = userEvent.setup()
      render(<ContactSourceSelector value={null} onChange={mockOnChange} />)

      await user.click(screen.getByRole('combobox'))

      // Should still show the "Create new contact" option even when no contacts found
      expect(screen.getByText('Create new contact')).toBeInTheDocument()
    })
  })

  describe('Accessibility', () => {
    it('has proper aria-expanded attribute', async () => {
      const user = userEvent.setup()
      render(<ContactSourceSelector value={null} onChange={mockOnChange} />)

      const combobox = screen.getByRole('combobox')
      expect(combobox).toHaveAttribute('aria-expanded', 'false')

      await user.click(combobox)

      expect(combobox).toHaveAttribute('aria-expanded', 'true')
    })

    it('has proper aria-label', () => {
      render(<ContactSourceSelector value={null} onChange={mockOnChange} />)

      expect(screen.getByRole('combobox')).toHaveAttribute('aria-label', 'Select customer')
    })
  })
})
