import type { Dispatch, SetStateAction } from 'react'
import { useState, useCallback, useMemo } from 'react'
import type { Product, LineItemType, FulfillmentStatus } from '@/types/api'
import type { CalculatePriceResult } from '@/types/api'

/**
 * Line item state for quotes and invoices
 */
export interface LineItemState {
  id: string
  productId?: string
  productName: string
  description: string
  quantity: number
  unitPrice: number
  discount: number
  taxRate: number
  // Dynamic pricing fields
  originalQuantity?: number | null
  primaryUnit?: string | null
  variableValues?: Record<string, unknown>
  calculationBreakdown?: CalculatePriceResult | null
  isDynamic?: boolean
  // Automotive extensions
  itemType?: LineItemType
  vehicleId?: string
  tradeInId?: string
  partId?: string
  fiProductId?: string
  fiProductType?: string
  sourceBranchId?: string
  sourceBranchName?: string
  fulfillmentStatus?: FulfillmentStatus
  laborHours?: number
  laborRate?: number
}

/**
 * Return type for useQuoteLineItems hook
 */
export interface UseQuoteLineItemsReturn {
  // State
  lineItems: LineItemState[]
  setLineItems: Dispatch<SetStateAction<LineItemState[]>>

  // Product search state
  productSearchOpen: boolean
  setProductSearchOpen: Dispatch<SetStateAction<boolean>>
  productSearch: string
  setProductSearch: Dispatch<SetStateAction<string>>
  filteredProducts: Product[]

  // Line item operations
  addLineItem: (item: LineItemState) => void
  addSimpleProduct: (product: Product, defaultTaxRate: number) => void
  addCustomLineItem: (defaultTaxRate: number) => void
  updateLineItem: (id: string, updates: Partial<LineItemState>) => void
  removeLineItem: (id: string) => void

  // Utilities
  clearProductSearch: () => void
}

/**
 * Hook for managing quote line items.
 *
 * Handles line item CRUD operations and product search filtering.
 *
 * @param products - Array of available products for search/filtering
 * @returns Line item state and operations
 *
 * @example
 * ```tsx
 * const {
 *   lineItems,
 *   addSimpleProduct,
 *   updateLineItem,
 *   removeLineItem,
 * } = useQuoteLineItems(products)
 * ```
 */
export function useQuoteLineItems(products: Product[]): UseQuoteLineItemsReturn {
  // Line items state
  const [lineItems, setLineItems] = useState<LineItemState[]>([])

  // Product search state
  const [productSearchOpen, setProductSearchOpen] = useState(false)
  const [productSearch, setProductSearch] = useState('')

  // Filter products by search query
  const filteredProducts = useMemo(
    () =>
      products.filter(
        (p) =>
          p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
          (p.description?.toLowerCase().includes(productSearch.toLowerCase()) ?? false)
      ),
    [products, productSearch]
  )

  // Add any line item
  const addLineItem = useCallback((item: LineItemState) => {
    setLineItems((items) => [...items, item])
  }, [])

  // Add a simple (non-dynamic) product
  const addSimpleProduct = useCallback((product: Product, defaultTaxRate: number) => {
    const newItem: LineItemState = {
      id: crypto.randomUUID(),
      productId: product.id,
      productName: product.name,
      description: product.name,
      quantity: 1,
      unitPrice: product.basePrice,
      discount: 0,
      taxRate: product.taxRate || defaultTaxRate,
      isDynamic: false,
    }
    setLineItems((items) => [...items, newItem])
    setProductSearchOpen(false)
    setProductSearch('')
  }, [])

  // Add a custom line item
  const addCustomLineItem = useCallback((defaultTaxRate: number) => {
    const newItem: LineItemState = {
      id: crypto.randomUUID(),
      productId: undefined,
      productName: 'Custom Item',
      description: 'Custom Item',
      quantity: 1,
      unitPrice: 0,
      discount: 0,
      taxRate: defaultTaxRate,
    }
    setLineItems((items) => [...items, newItem])
    setProductSearchOpen(false)
  }, [])

  // Update a line item
  const updateLineItem = useCallback((id: string, updates: Partial<LineItemState>) => {
    setLineItems((items) => items.map((item) => (item.id === id ? { ...item, ...updates } : item)))
  }, [])

  // Remove a line item
  const removeLineItem = useCallback((id: string) => {
    setLineItems((items) => items.filter((item) => item.id !== id))
  }, [])

  // Clear product search state
  const clearProductSearch = useCallback(() => {
    setProductSearchOpen(false)
    setProductSearch('')
  }, [])

  return {
    // State
    lineItems,
    setLineItems,

    // Product search
    productSearchOpen,
    setProductSearchOpen,
    productSearch,
    setProductSearch,
    filteredProducts,

    // Operations
    addLineItem,
    addSimpleProduct,
    addCustomLineItem,
    updateLineItem,
    removeLineItem,

    // Utilities
    clearProductSearch,
  }
}
