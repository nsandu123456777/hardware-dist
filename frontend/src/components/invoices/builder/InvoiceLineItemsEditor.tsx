import type { Dispatch, SetStateAction } from 'react'
import { Plus, Trash2, Settings2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { formatCurrency } from '@/utils/format'
import type { Product } from '@/types/api'
import type { LineItemState } from '@/hooks/useQuoteLineItems'

export interface InvoiceLineItemsEditorProps {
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

  // Product actions
  addProduct: (product: Product) => void
  addCustomLineItem: () => void

  // Dynamic product reconfiguration
  handleReconfigure: (item: LineItemState) => void

  // Calculations
  calculateLineTotal: (item: LineItemState) => number
}

/**
 * Component for editing invoice line items.
 *
 * Includes:
 * - Product search popover for adding items
 * - Editable line items table
 * - Add product/custom item buttons
 * - Reconfigure button for dynamic products
 */
export function InvoiceLineItemsEditor({
  lineItems,
  updateLineItem,
  removeLineItem,
  productSearchOpen,
  setProductSearchOpen,
  productSearch,
  setProductSearch,
  filteredProducts,
  addProduct,
  addCustomLineItem,
  handleReconfigure,
  calculateLineTotal,
}: InvoiceLineItemsEditorProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle>Line Items</CardTitle>
        <div className="flex gap-2">
          <Popover open={productSearchOpen} onOpenChange={setProductSearchOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm">
                <Plus className="mr-2 h-4 w-4" />
                Add Product
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[300px] p-0">
              <Command>
                <CommandInput placeholder="Search products..." value={productSearch} onValueChange={setProductSearch} />
                <CommandList>
                  <CommandEmpty>No products found.</CommandEmpty>
                  <CommandGroup>
                    {filteredProducts.slice(0, 10).map((product) => (
                      <CommandItem key={product.id} value={product.name} onSelect={() => addProduct(product)}>
                        <div className="flex flex-col">
                          <span>{product.name}</span>
                          <span className="text-xs text-muted-foreground">{formatCurrency(product.basePrice)}</span>
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          <Button variant="outline" size="sm" onClick={addCustomLineItem}>
            <Plus className="mr-2 h-4 w-4" />
            Custom Item
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {lineItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <p className="text-sm font-medium">No line items yet</p>
            <p className="text-xs">Add products or custom items above</p>
          </div>
        ) : (
          <TooltipProvider>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Description</TableHead>
                  <TableHead className="w-[100px]">Qty</TableHead>
                  <TableHead className="w-[120px]">Price</TableHead>
                  <TableHead className="w-[80px]">Tax %</TableHead>
                  <TableHead className="w-[120px] text-right">Total</TableHead>
                  <TableHead className="w-[80px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lineItems.map((item) => {
                  const lineTotal = calculateLineTotal(item)

                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Input
                              value={item.description}
                              onChange={(e) => updateLineItem(item.id, { description: e.target.value })}
                              placeholder="Description"
                              disabled={item.isDynamic}
                              className={item.isDynamic ? 'bg-muted' : ''}
                            />
                            {item.isDynamic && (
                              <Badge variant="secondary" className="text-xs whitespace-nowrap">
                                Variable
                              </Badge>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) =>
                            updateLineItem(item.id, {
                              quantity: parseFloat(e.target.value) || 1,
                            })
                          }
                          disabled={item.isDynamic}
                          className={item.isDynamic ? 'bg-muted' : ''}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.01"
                          value={item.unitPrice}
                          onChange={(e) =>
                            updateLineItem(item.id, {
                              unitPrice: parseFloat(e.target.value) || 0,
                            })
                          }
                          disabled={item.isDynamic}
                          className={item.isDynamic ? 'bg-muted' : ''}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.5"
                          value={item.taxRate}
                          onChange={(e) =>
                            updateLineItem(item.id, {
                              taxRate: parseFloat(e.target.value) || 0,
                            })
                          }
                        />
                      </TableCell>
                      <TableCell className="text-right font-medium">{formatCurrency(lineTotal)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          {item.isDynamic && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => handleReconfigure(item)}
                                >
                                  <Settings2 className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>Reconfigure product</p>
                              </TooltipContent>
                            </Tooltip>
                          )}
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => removeLineItem(item.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>Remove item</p>
                            </TooltipContent>
                          </Tooltip>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TooltipProvider>
        )}
      </CardContent>
    </Card>
  )
}
