import type { Dispatch, SetStateAction } from 'react'
import { Plus, Trash2, Package, Search, GripVertical, Settings2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/utils/format'
import type { Product } from '@/types/api'
import type { LineItemState } from '@/hooks/useQuoteLineItems'

export interface QuoteLineItemsTableProps {
  // Line items
  lineItems: LineItemState[]
  updateLineItem: (id: string, updates: Partial<LineItemState>) => void
  removeLineItem: (id: string) => void

  // Product search
  productSearchOpen: boolean
  setProductSearchOpen: Dispatch<SetStateAction<boolean>>
  productSearch: string
  setProductSearch: Dispatch<SetStateAction<string>>
  filteredProducts: Product[]
  productsLoading: boolean

  // Product addition
  onAddProduct: (product: Product) => void
  onAddCustomItem: () => void

  // Dynamic product reconfiguration
  onReconfigure: (item: LineItemState) => void

  // Calculations
  calculateLineTotal: (item: LineItemState) => number
  subtotal: number
  taxAmount: number
  total: number
}

/**
 * Component for displaying and editing quote line items.
 *
 * Includes:
 * - Product search dialog for adding items
 * - Editable line items table
 * - Reconfigure button for dynamic products
 * - Summary totals
 */
export function QuoteLineItemsTable({
  lineItems,
  updateLineItem,
  removeLineItem,
  productSearchOpen,
  setProductSearchOpen,
  productSearch,
  setProductSearch,
  filteredProducts,
  productsLoading,
  onAddProduct,
  onAddCustomItem,
  onReconfigure,
  calculateLineTotal,
  subtotal,
  taxAmount,
  total,
}: QuoteLineItemsTableProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Package className="h-4 w-4" />
              Products & Services
            </CardTitle>
            <CardDescription className="text-xs">Add products and services to your quote</CardDescription>
          </div>
          <Dialog open={productSearchOpen} onOpenChange={setProductSearchOpen}>
            <DialogTrigger asChild>
              <Button size="sm" disabled={productsLoading}>
                <Plus className="mr-2 h-4 w-4" />
                Add Item
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle className="text-base">Add Product</DialogTitle>
                <DialogDescription className="text-xs">
                  Search and select a product to add to the quote
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search products..."
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <div className="max-h-[300px] overflow-y-auto space-y-2">
                  {filteredProducts.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Package className="h-10 w-10 mx-auto mb-2 opacity-50" />
                      <p>No products found</p>
                    </div>
                  ) : (
                    filteredProducts.map((product) => {
                      const hasDynamicPricing = product.variables && product.variables.length > 0
                      return (
                        <div
                          key={product.id}
                          className="flex items-center justify-between rounded-lg border p-3 hover:bg-muted/50 cursor-pointer"
                          onClick={() => onAddProduct(product)}
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-medium">{product.name}</p>
                              {hasDynamicPricing && (
                                <Badge variant="secondary" className="text-xs">
                                  {product.variables.length} variable
                                  {product.variables.length !== 1 ? 's' : ''}
                                </Badge>
                              )}
                            </div>
                            {product.description && (
                              <p className="text-sm text-muted-foreground truncate">{product.description}</p>
                            )}
                          </div>
                          <div className="text-right ml-3">
                            <p className="font-semibold">{formatCurrency(product.basePrice)}</p>
                            {hasDynamicPricing && <p className="text-xs text-muted-foreground">base price</p>}
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
                <Separator />
                <Button variant="outline" className="w-full" onClick={onAddCustomItem}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Custom Item
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {lineItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-8 text-muted-foreground">
            <Package className="h-8 w-8 mb-3" />
            <p className="text-sm font-medium">No items added yet</p>
            <p className="text-xs">Add products and services to build your quote</p>
          </div>
        ) : (
          <div className="space-y-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[40px]"></TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead className="w-[100px]">Qty</TableHead>
                  <TableHead className="w-[140px]">Unit Price</TableHead>
                  <TableHead className="w-[120px]">Discount</TableHead>
                  <TableHead className="w-[100px]">Tax %</TableHead>
                  <TableHead className="w-[120px] text-right">Total</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lineItems.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab" />
                    </TableCell>
                    <TableCell>
                      <div>
                        <Input
                          value={item.description}
                          onChange={(e) =>
                            updateLineItem(item.id, {
                              description: e.target.value,
                              productName: e.target.value,
                            })
                          }
                          placeholder="Item description"
                          className="font-medium border-0 px-0 focus-visible:ring-0"
                        />
                        {item.isDynamic && (
                          <Badge variant="secondary" className="mt-1 text-xs">
                            Dynamic Pricing
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          updateLineItem(item.id, {
                            quantity: parseInt(e.target.value) || 1,
                          })
                        }
                        className="w-20"
                        disabled={item.isDynamic}
                        title={item.isDynamic ? 'Quantity is included in the configured price' : undefined}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                          R
                        </span>
                        <Input
                          type="number"
                          min="0"
                          value={item.unitPrice}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                            updateLineItem(item.id, {
                              unitPrice: parseFloat(e.target.value) || 0,
                            })
                          }
                          className="pl-7"
                          disabled={item.isDynamic}
                          title={item.isDynamic ? 'Price is calculated from configuration' : undefined}
                        />
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="relative">
                        <Input
                          type="number"
                          min="0"
                          max="100"
                          step="0.1"
                          value={item.discount}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                            updateLineItem(item.id, {
                              discount: parseFloat(e.target.value) || 0,
                            })
                          }
                          className="pr-7 w-24"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                          %
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        value={item.taxRate}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          updateLineItem(item.id, {
                            taxRate: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-16"
                      />
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatCurrency(calculateLineTotal(item))}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        {item.isDynamic && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-primary"
                            onClick={() => onReconfigure(item)}
                            title="Reconfigure product"
                          >
                            <Settings2 className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => removeLineItem(item.id)}
                          title="Remove item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {/* Totals */}
            <div className="flex justify-end">
              <div className="w-64 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">VAT</span>
                  <span>{formatCurrency(taxAmount)}</span>
                </div>
                <Separator />
                <div className="flex justify-between font-semibold text-lg">
                  <span>Total</span>
                  <span>{formatCurrency(total)}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
