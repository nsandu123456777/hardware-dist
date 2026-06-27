import { useState, useMemo, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Receipt,
  CreditCard,
  Banknote,
  Building2,
  Search,
  Package,
  AlertCircle,
  X,
  History,
  User,
} from 'lucide-react'
import { useSearch } from '@/hooks/useSearch'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { PageLoader } from '@/components/ui/page-loader'
import { Pagination } from '@/components/ui/pagination'
import { useParts } from '@/hooks/api/useParts'
import {
  usePartInvoices,
  usePartInvoiceSummary,
  useCreatePartInvoice,
  useVoidPartInvoice,
} from '@/hooks/api/usePartInvoices'
import { useTenantBillingSettings } from '@/hooks/api/useTenantBilling'
import { useBranchContext } from '@/contexts/BranchContext'
import { useAuthStore } from '@/store/auth'
import { formatCurrency } from '@/lib/currency'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-errors'
import { cn } from '@/utils/cn'
import type { Part } from '@/types/part'
import type { POSCartItem, PartInvoice } from '@/types/part-invoice'

const DEFAULT_TAX_RATE = 15 // Fallback VAT percentage

export default function CounterSales(): React.ReactElement {
  const { activeBranch, isCorporateUser } = useBranchContext()
  const selectedBranchId = activeBranch?.branchId || null
  const [searchParams, setSearchParams] = useSearchParams()

  // Get tenant billing settings for default tax rate
  const { data: billingSettings } = useTenantBillingSettings()

  // Get current user's role to determine tax rate edit permission
  const { tenants, currentTenant } = useAuthStore()
  const currentMembership = tenants.find((t) => t.tenant.id === currentTenant?.id)
  const userRole = currentMembership?.role?.name?.toLowerCase() || ''
  const isOwner = currentMembership?.isOwner || false
  // Owner, Admin, Manager can edit tax rate; User role is read-only
  const canEditTaxRate = isOwner || ['admin', 'manager'].includes(userRole)

  // View state: 'pos' or 'history'
  const view = searchParams.get('view') || 'pos'

  // POS state
  const { query: partSearch, debouncedQuery: debouncedPartSearch, setQuery: setPartSearch } = useSearch()
  const [cart, setCart] = useState<POSCartItem[]>([])
  const [customerName, setCustomerName] = useState('')
  const [notes, setNotes] = useState('')
  const [taxRate, setTaxRate] = useState<number>(DEFAULT_TAX_RATE)

  // Sync tax rate from tenant billing settings when loaded
  useEffect(() => {
    if (billingSettings?.defaultTaxRate !== undefined) {
      setTaxRate(billingSettings.defaultTaxRate)
    }
  }, [billingSettings?.defaultTaxRate])

  // Dialog state
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false)
  const [receiptDialogOpen, setReceiptDialogOpen] = useState(false)
  const [voidDialogOpen, setVoidDialogOpen] = useState(false)
  const [selectedInvoice, setSelectedInvoice] = useState<PartInvoice | null>(null)
  const [voidReason, setVoidReason] = useState('')
  const [lastReceipt, setLastReceipt] = useState<PartInvoice | null>(null)

  // History pagination
  const historyPage = parseInt(searchParams.get('page') || '1')

  // Queries
  const { data: partsData, isLoading: partsLoading } = useParts({
    branchId: selectedBranchId || undefined,
    status: ['ACTIVE'],
    search: debouncedPartSearch || undefined,
    limit: 20,
  })

  const { data: invoicesData, isLoading: invoicesLoading } = usePartInvoices({
    branchId: selectedBranchId || undefined,
    page: historyPage,
    limit: 20,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  })

  const { data: summary } = usePartInvoiceSummary({
    branchId: selectedBranchId || undefined,
  })

  // Mutations
  const createInvoice = useCreatePartInvoice()
  const voidInvoice = useVoidPartInvoice()

  const parts = partsData?.data || []
  const invoices = invoicesData?.data || []
  const pagination = invoicesData?.pagination

  // Calculate cart totals
  const cartTotals = useMemo(() => {
    const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
    const taxAmount = subtotal * (taxRate / 100)
    const total = subtotal + taxAmount
    return { subtotal, taxAmount, total, itemCount: cart.reduce((sum, item) => sum + item.quantity, 0) }
  }, [cart, taxRate])

  // Add part to cart
  function addToCart(part: Part) {
    const available = part.quantityOnHand - part.quantityReserved
    if (available <= 0) {
      toast.error('Part is out of stock')
      return
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.partId === part.id)
      if (existing) {
        if (existing.quantity >= available) {
          toast.error(`Only ${available} available`)
          return prev
        }
        return prev.map((item) => (item.partId === part.id ? { ...item, quantity: item.quantity + 1 } : item))
      }
      return [
        ...prev,
        {
          partId: part.id,
          partNumber: part.partNumber,
          partName: part.partName,
          quantity: 1,
          unitPrice: part.retailPrice,
          availableStock: available,
        },
      ]
    })
  }

  // Update cart quantity
  function updateQuantity(partId: string, delta: number) {
    setCart((prev) =>
      prev.map((item) => {
        if (item.partId !== partId) return item
        const newQty = item.quantity + delta
        if (newQty <= 0) return item
        if (newQty > item.availableStock) {
          toast.error(`Only ${item.availableStock} available`)
          return item
        }
        return { ...item, quantity: newQty }
      })
    )
  }

  // Remove from cart
  function removeFromCart(partId: string) {
    setCart((prev) => prev.filter((item) => item.partId !== partId))
  }

  // Clear cart
  function clearCart() {
    setCart([])
    setCustomerName('')
    setNotes('')
    // Reset tax rate to default from billing settings
    if (billingSettings?.defaultTaxRate !== undefined) {
      setTaxRate(billingSettings.defaultTaxRate)
    }
  }

  // Process payment
  async function handlePayment(method: 'cash' | 'card' | 'account') {
    if (!selectedBranchId) {
      toast.error('Please select a branch')
      return
    }

    if (cart.length === 0) {
      toast.error('Cart is empty')
      return
    }

    try {
      const invoice = await createInvoice.mutateAsync({
        branchId: selectedBranchId,
        customerName: customerName || undefined,
        items: cart.map((item) => ({
          partId: item.partId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        })),
        taxRate: taxRate,
        paymentMethod: method,
        notes: notes || undefined,
      })

      setLastReceipt(invoice)
      setPaymentDialogOpen(false)
      setReceiptDialogOpen(true)
      clearCart()
      toast.success('Sale completed')
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to process sale'))
    }
  }

  // Void invoice
  async function handleVoidInvoice() {
    if (!selectedInvoice || !voidReason.trim()) {
      toast.error('Please provide a reason for voiding')
      return
    }

    try {
      await voidInvoice.mutateAsync({ id: selectedInvoice.id, reason: voidReason })
      setVoidDialogOpen(false)
      setSelectedInvoice(null)
      setVoidReason('')
      toast.success('Invoice voided, stock restored')
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to void invoice'))
    }
  }

  function handleViewChange(newView: 'pos' | 'history') {
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      newParams.set('view', newView)
      newParams.delete('page')
      return newParams
    })
  }

  function handlePageChange(newPage: number) {
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      newParams.set('page', newPage.toString())
      return newParams
    })
  }

  if (!selectedBranchId && !isCorporateUser) {
    return (
      <PageContainer>
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>Please select a branch to access counter sales.</AlertDescription>
        </Alert>
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <PageTitle
        title="Counter Sales"
        description="Quick parts sales at the counter"
        actions={
          <div className="flex items-center gap-2">
            <Button variant={view === 'pos' ? 'default' : 'outline'} size="sm" onClick={() => handleViewChange('pos')}>
              <ShoppingCart className="h-3.5 w-3.5 mr-1.5" />
              POS
            </Button>
            <Button
              variant={view === 'history' ? 'default' : 'outline'}
              size="sm"
              onClick={() => handleViewChange('history')}
            >
              <History className="h-3.5 w-3.5 mr-1.5" />
              History
            </Button>
          </div>
        }
      />

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="pt-4 pb-3">
              <div className="text-xs text-muted-foreground">Today's Sales</div>
              <div className="text-lg font-semibold">{formatCurrency(summary.totalSales, 'ZAR')}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3">
              <div className="text-xs text-muted-foreground">Transactions</div>
              <div className="text-lg font-semibold">{summary.salesCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3">
              <div className="text-xs text-muted-foreground">Avg Sale</div>
              <div className="text-lg font-semibold">{formatCurrency(summary.averageSale, 'ZAR')}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3">
              <div className="text-xs text-muted-foreground">Cash / Card / Account</div>
              <div className="text-sm font-medium">
                {formatCurrency(summary.cashSales, 'ZAR')} / {formatCurrency(summary.cardSales, 'ZAR')} /{' '}
                {formatCurrency(summary.accountSales, 'ZAR')}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {view === 'pos' ? (
        /* POS View */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Parts Search */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by part# or name..."
                      value={partSearch}
                      onChange={(e) => setPartSearch(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {partsLoading ? (
                  <div className="p-8 text-center text-muted-foreground">Loading parts...</div>
                ) : parts.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground">
                    {partSearch ? 'No parts found' : 'Search for parts to add to cart'}
                  </div>
                ) : (
                  <ScrollArea className="h-[400px]">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Part</TableHead>
                          <TableHead className="text-right">Stock</TableHead>
                          <TableHead className="text-right">Price</TableHead>
                          <TableHead className="w-[60px]" />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {parts.map((part) => {
                          const available = part.quantityOnHand - part.quantityReserved
                          const inCart = cart.find((c) => c.partId === part.id)
                          return (
                            <TableRow key={part.id}>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <Package className="h-4 w-4 text-muted-foreground" />
                                  <div>
                                    <div className="font-medium text-xs">{part.partName}</div>
                                    <div className="text-xs text-muted-foreground font-mono">{part.partNumber}</div>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="text-right">
                                <span
                                  className={cn(
                                    'text-xs',
                                    available <= 0 && 'text-destructive',
                                    available > 0 && available <= 5 && 'text-amber-600'
                                  )}
                                >
                                  {available}
                                </span>
                              </TableCell>
                              <TableCell className="text-right text-xs">
                                {formatCurrency(part.retailPrice, 'ZAR')}
                              </TableCell>
                              <TableCell>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  onClick={() => addToCart(part)}
                                  disabled={available <= 0 || (inCart && inCart.quantity >= available)}
                                >
                                  <Plus className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Cart */}
          <div>
            <Card className="sticky top-4">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <ShoppingCart className="h-4 w-4" />
                    Cart ({cartTotals.itemCount})
                  </CardTitle>
                  {cart.length > 0 && (
                    <Button variant="ghost" size="sm" onClick={clearCart}>
                      Clear
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {cart.length === 0 ? (
                  <div className="p-6 text-center text-muted-foreground text-sm">Add parts to cart</div>
                ) : (
                  <>
                    <ScrollArea className="max-h-[250px]">
                      <div className="px-4 divide-y">
                        {cart.map((item) => (
                          <div key={item.partId} className="py-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <div className="text-xs font-medium truncate">{item.partName}</div>
                                <div className="text-xs text-muted-foreground font-mono">{item.partNumber}</div>
                              </div>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 shrink-0"
                                onClick={() => removeFromCart(item.partId)}
                              >
                                <X className="h-3 w-3" />
                              </Button>
                            </div>
                            <div className="flex items-center justify-between mt-1">
                              <div className="flex items-center gap-1">
                                <Button
                                  variant="outline"
                                  size="icon"
                                  className="h-6 w-6"
                                  onClick={() => updateQuantity(item.partId, -1)}
                                  disabled={item.quantity <= 1}
                                >
                                  <Minus className="h-3 w-3" />
                                </Button>
                                <span className="w-8 text-center text-xs">{item.quantity}</span>
                                <Button
                                  variant="outline"
                                  size="icon"
                                  className="h-6 w-6"
                                  onClick={() => updateQuantity(item.partId, 1)}
                                  disabled={item.quantity >= item.availableStock}
                                >
                                  <Plus className="h-3 w-3" />
                                </Button>
                              </div>
                              <span className="text-xs font-medium">
                                {formatCurrency(item.unitPrice * item.quantity, 'ZAR')}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>

                    <Separator />

                    {/* Customer & Notes */}
                    <div className="p-4 space-y-3">
                      <div className="relative">
                        <User className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                        <Input
                          placeholder="Customer name (optional)"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          className="pl-8 h-8 text-xs"
                        />
                      </div>
                      <Input
                        placeholder="Notes (optional)"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="h-8 text-xs"
                      />
                    </div>

                    <Separator />

                    {/* Totals */}
                    <div className="p-4 space-y-1 text-xs">
                      <div className="flex justify-between text-muted-foreground">
                        <span>Subtotal</span>
                        <span>{formatCurrency(cartTotals.subtotal, 'ZAR')}</span>
                      </div>
                      <div className="flex justify-between items-center text-muted-foreground">
                        <span className="flex items-center gap-1">
                          VAT
                          {canEditTaxRate ? (
                            <Input
                              type="number"
                              min={0}
                              max={100}
                              step={0.5}
                              value={taxRate}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value)
                                if (!isNaN(val) && val >= 0 && val <= 100) {
                                  setTaxRate(val)
                                }
                              }}
                              className="w-14 h-5 px-1 text-xs text-center inline-block"
                            />
                          ) : (
                            <span>({taxRate}%)</span>
                          )}
                          {canEditTaxRate && <span>%</span>}
                        </span>
                        <span>{formatCurrency(cartTotals.taxAmount, 'ZAR')}</span>
                      </div>
                      <div className="flex justify-between font-semibold text-sm pt-1">
                        <span>Total</span>
                        <span>{formatCurrency(cartTotals.total, 'ZAR')}</span>
                      </div>
                    </div>

                    <div className="p-4 pt-0">
                      <Button
                        className="w-full"
                        onClick={() => setPaymentDialogOpen(true)}
                        disabled={createInvoice.isPending}
                      >
                        <CreditCard className="h-4 w-4 mr-2" />
                        Checkout
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        /* History View */
        <Card>
          <CardContent className="p-0">
            {invoicesLoading ? (
              <PageLoader />
            ) : invoices.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">No sales history</div>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice #</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Items</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead>Payment</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="w-[100px]" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoices.map((invoice) => {
                      const isVoided = invoice.notes?.startsWith('[VOIDED:')
                      return (
                        <TableRow key={invoice.id} className={cn(isVoided && 'opacity-50')}>
                          <TableCell className="font-mono text-xs">{invoice.invoiceNumber}</TableCell>
                          <TableCell className="text-xs">{invoice.customerName || '—'}</TableCell>
                          <TableCell className="text-xs">{invoice.items.length} items</TableCell>
                          <TableCell className="text-right text-xs font-medium">
                            {formatCurrency(invoice.total, 'ZAR')}
                          </TableCell>
                          <TableCell>
                            {isVoided ? (
                              <Badge variant="destructive" className="text-[10px]">
                                Voided
                              </Badge>
                            ) : invoice.paidAt ? (
                              <Badge variant="secondary" className="text-[10px] capitalize">
                                {invoice.paymentMethod}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px]">
                                Unpaid
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {new Date(invoice.createdAt).toLocaleDateString()}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => {
                                  setLastReceipt(invoice)
                                  setReceiptDialogOpen(true)
                                }}
                              >
                                <Receipt className="h-3.5 w-3.5" />
                              </Button>
                              {!isVoided && !invoice.paidAt && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-destructive"
                                  onClick={() => {
                                    setSelectedInvoice(invoice)
                                    setVoidDialogOpen(true)
                                  }}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>

                {pagination && pagination.totalPages > 1 && (
                  <div className="border-t px-4 py-3">
                    <Pagination
                      currentPage={pagination.page}
                      totalPages={pagination.totalPages}
                      onPageChange={handlePageChange}
                    />
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Payment Dialog */}
      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Select Payment Method</DialogTitle>
            <DialogDescription>Total: {formatCurrency(cartTotals.total, 'ZAR')}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-3 gap-3 py-4">
            <Button
              variant="outline"
              className="h-24 flex-col gap-2"
              onClick={() => handlePayment('cash')}
              disabled={createInvoice.isPending}
            >
              <Banknote className="h-8 w-8" />
              <span>Cash</span>
            </Button>
            <Button
              variant="outline"
              className="h-24 flex-col gap-2"
              onClick={() => handlePayment('card')}
              disabled={createInvoice.isPending}
            >
              <CreditCard className="h-8 w-8" />
              <span>Card</span>
            </Button>
            <Button
              variant="outline"
              className="h-24 flex-col gap-2"
              onClick={() => handlePayment('account')}
              disabled={createInvoice.isPending}
            >
              <Building2 className="h-8 w-8" />
              <span>Account</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Receipt Dialog */}
      <Dialog open={receiptDialogOpen} onOpenChange={setReceiptDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5" />
              Receipt
            </DialogTitle>
          </DialogHeader>
          {lastReceipt && (
            <div className="space-y-4">
              <div className="text-center">
                <div className="text-lg font-bold">{lastReceipt.invoiceNumber}</div>
                <div className="text-xs text-muted-foreground">{new Date(lastReceipt.createdAt).toLocaleString()}</div>
                {lastReceipt.customerName && <div className="text-sm mt-1">Customer: {lastReceipt.customerName}</div>}
              </div>

              <Separator />

              <div className="space-y-2">
                {lastReceipt.items.map((item) => (
                  <div key={item.id} className="flex justify-between text-sm">
                    <div>
                      <span>{item.quantity}x </span>
                      <span>{item.partName}</span>
                    </div>
                    <span>{formatCurrency(item.totalPrice, 'ZAR')}</span>
                  </div>
                ))}
              </div>

              <Separator />

              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatCurrency(lastReceipt.subtotal, 'ZAR')}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>VAT</span>
                  <span>{formatCurrency(lastReceipt.taxAmount, 'ZAR')}</span>
                </div>
                <div className="flex justify-between font-bold text-lg">
                  <span>Total</span>
                  <span>{formatCurrency(lastReceipt.total, 'ZAR')}</span>
                </div>
              </div>

              {lastReceipt.paymentMethod && (
                <div className="text-center">
                  <Badge variant="secondary" className="capitalize">
                    Paid by {lastReceipt.paymentMethod}
                  </Badge>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReceiptDialogOpen(false)}>
              Close
            </Button>
            <Button onClick={() => window.print()}>Print</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Void Dialog */}
      <Dialog open={voidDialogOpen} onOpenChange={setVoidDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Void Invoice</DialogTitle>
            <DialogDescription>
              This will void the invoice and restore stock. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Input
              placeholder="Reason for voiding..."
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setVoidDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleVoidInvoice}
              disabled={!voidReason.trim() || voidInvoice.isPending}
            >
              Void Invoice
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  )
}
