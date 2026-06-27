export interface PartInvoiceItem {
  id: string
  partId: string
  partNumber: string
  partName: string
  quantity: number
  unitPrice: number
  totalPrice: number
}

export interface PartInvoice {
  id: string
  tenantId: string
  branchId: string
  invoiceNumber: string
  customerId: string | null
  customerName: string | null
  subtotal: number
  taxAmount: number
  total: number
  paymentMethod: 'cash' | 'card' | 'account' | null
  paidAt: string | null
  notes: string | null
  createdBy: string
  createdAt: string
  updatedAt: string
  items: PartInvoiceItem[]
  branch?: {
    id: string
    name: string
    code: string
  }
  customer?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
    phone: string | null
  } | null
  createdByUser?: {
    id: string
    firstName: string
    lastName: string
  }
}

export interface PartInvoiceSummary {
  totalSales: number
  salesCount: number
  averageSale: number
  cashSales: number
  cardSales: number
  accountSales: number
}

export interface PartInvoiceListParams {
  page?: number
  limit?: number
  branchId?: string
  customerId?: string
  paymentMethod?: 'cash' | 'card' | 'account'
  paid?: 'true' | 'false'
  fromDate?: string
  toDate?: string
  search?: string
  sortBy?: 'createdAt' | 'total' | 'invoiceNumber'
  sortOrder?: 'asc' | 'desc'
}

export interface CreatePartInvoiceInput {
  branchId: string
  customerId?: string
  customerName?: string
  items: {
    partId: string
    quantity: number
    unitPrice?: number
  }[]
  taxRate?: number
  paymentMethod?: 'cash' | 'card' | 'account'
  notes?: string
}

export interface PartInvoiceSummaryParams {
  branchId?: string
  fromDate?: string
  toDate?: string
}

// Cart item for POS UI
export interface POSCartItem {
  partId: string
  partNumber: string
  partName: string
  quantity: number
  unitPrice: number
  availableStock: number
}
