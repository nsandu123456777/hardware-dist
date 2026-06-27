import type { Dispatch, SetStateAction } from 'react'
import { useState, useCallback } from 'react'
import type { Contact, Deal } from '@/types/api'

/**
 * Return type for useQuoteClient hook
 */
export interface UseQuoteClientReturn {
  // Selection IDs
  contactId: string
  dealId: string

  // Selection data (for display)
  contactData: Contact | null
  dealData: Deal | null

  // Handlers with auto-fill logic
  handleContactChange: (contactId: string | null, contact?: Contact) => void
  handleDealChange: (dealId: string | null, deal?: Deal) => void

  // Direct setters (for external population like editing/duplicating)
  setContactId: Dispatch<SetStateAction<string>>
  setDealId: Dispatch<SetStateAction<string>>
}

interface UseQuoteClientOptions {
  /** Initial deal ID from URL params */
  initialDealId?: string
}

/**
 * Hook for managing quote client selection (contact, deal).
 *
 * Handles auto-fill logic:
 * - Deal selection auto-fills contact if not already set
 * - Contact change resets deal
 *
 * @param options - Optional initial values
 * @returns Client selection state and handlers
 *
 * @example
 * ```tsx
 * const {
 *   contactId,
 *   handleContactChange,
 *   handleDealChange,
 * } = useQuoteClient({ initialDealId })
 * ```
 */
export function useQuoteClient(options: UseQuoteClientOptions = {}): UseQuoteClientReturn {
  const { initialDealId = '' } = options

  // Selection IDs
  const [contactId, setContactId] = useState<string>('')
  const [dealId, setDealId] = useState<string>(initialDealId)

  // Selection data (for display)
  const [contactData, setContactData] = useState<Contact | null>(null)
  const [dealData, setDealData] = useState<Deal | null>(null)

  // Handler for contact selection
  const handleContactChange = useCallback((newContactId: string | null, contact?: Contact) => {
    if (newContactId && contact) {
      setContactId(newContactId)
      setContactData(contact)
      // Reset deal when contact changes
      setDealId('')
      setDealData(null)
    } else {
      setContactId('')
      setContactData(null)
    }
  }, [])

  // Handler for deal selection
  const handleDealChange = useCallback(
    (newDealId: string | null, deal?: Deal) => {
      if (newDealId && deal) {
        setDealId(newDealId)
        setDealData(deal)
        // Auto-fill contact from deal if not already set
        if (deal.contactId && !contactId) {
          setContactId(deal.contactId)
        }
      } else {
        setDealId('')
        setDealData(null)
      }
    },
    [contactId]
  )

  return {
    // Selection IDs
    contactId,
    dealId,

    // Selection data
    contactData,
    dealData,

    // Handlers
    handleContactChange,
    handleDealChange,

    // Direct setters
    setContactId,
    setDealId,
  }
}
