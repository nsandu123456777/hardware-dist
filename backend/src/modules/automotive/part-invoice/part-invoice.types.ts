export interface PartInvoiceItemResponse {
  id: string
  partId: string
  partNumber: string
  partName: string
  quantity: number
  unitPrice: number
  totalPrice: number
}

export interface PartInvoiceResponse {
  id: string
  tenantId: string
  branchId: string
  invoiceNumber: string
  customerId: string | null
  customerName: string | null
  subtotal: number
  taxAmount: number
  total: number
  paymentMethod: string | null
  paidAt: Date | null
  notes: string | null
  createdBy: string
  createdAt: Date
  updatedAt: Date
  items: PartInvoiceItemResponse[]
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
