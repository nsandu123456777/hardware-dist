/**
 * F&I Products Page
 *
 * F&I (Finance & Insurance) product catalog for automotive dealerships.
 * Displays warranties, GAP insurance, maintenance plans, protection products, etc.
 */

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus,
  Search,
  Filter,
  LayoutGrid,
  List,
  MoreHorizontal,
  Shield,
  Tag,
  Trash2,
  Edit,
  ChevronDown,
  Loader2,
  Star,
  Percent,
} from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { PageTitle } from '@/components/ui/page-title'
import { Input } from '@/components/ui/input'
import { PageContainer } from '@/components/layout'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useFIProducts, useFIProductCategories, useDeleteFIProduct } from '@/hooks/api'
import { formatCurrency } from '@/utils/format'
import type { FIProduct, FIProductType } from '@/types/fi'
import { FI_PRODUCT_TYPE_CONFIG as TYPE_CONFIG, FI_PRICING_TYPE_CONFIG as PRICING_CONFIG } from '@/types/fi'

type TypeFilter = 'all' | FIProductType
type StatusFilter = 'all' | 'active' | 'inactive'

const typeFilterOptions: Array<{ value: TypeFilter; label: string }> = [
  { value: 'all', label: 'All Types' },
  { value: 'SERVICE_CONTRACT', label: 'Service Contract' },
  { value: 'GAP', label: 'GAP Insurance' },
  { value: 'MECHANICAL_BREAKDOWN', label: 'Mechanical Breakdown' },
  { value: 'PREPAID_MAINTENANCE', label: 'Prepaid Maintenance' },
  { value: 'PAINT_FABRIC', label: 'Paint & Fabric' },
  { value: 'TYRE_WHEEL', label: 'Tyre & Wheel' },
  { value: 'SCRATCH_DENT', label: 'Scratch & Dent' },
  { value: 'CREDIT_LIFE', label: 'Credit Life' },
  { value: 'TRACKER', label: 'Tracker' },
  { value: 'THEFT_PROTECTION', label: 'Theft Protection' },
  { value: 'OTHER', label: 'Other' },
]

// Product card component for grid view
// =============================================================================
// COMPACT STYLING APPLIED - To revert, change these values back:
// - Card padding: p-4 → p-3 (current)
// - Header margin: mb-3 → mb-2 (current)
// - Icon container: p-2 → p-1.5 (current), icon h-5 w-5 → h-4 w-4 (current)
// - Product name: font-medium → text-sm font-medium (current)
// - Code: text-xs → text-[10px] (current)
// - Badges margin: mb-3 → mb-2 (current)
// - Description: text-sm mb-3 → text-xs mb-2 (current)
// - Price section: pt-3 → pt-2 (current)
// - Price: text-lg → text-sm (current)
// =============================================================================
interface FIProductCardProps {
  product: FIProduct
  onClick: () => void
  onEdit: () => void
  onDelete: () => void
}

const DEFAULT_TYPE_CONFIG = {
  label: 'Unknown',
  color: 'text-gray-700 dark:text-gray-400',
  bgColor: 'bg-gray-100 dark:bg-gray-900/30',
  description: 'Unknown product type',
}

const DEFAULT_PRICING_CONFIG = {
  label: 'Unknown',
  description: 'Unknown pricing type',
}

function FIProductCard({ product, onClick, onEdit, onDelete }: FIProductCardProps) {
  const typeConfig = TYPE_CONFIG[product.type] || DEFAULT_TYPE_CONFIG
  const pricingConfig = PRICING_CONFIG[product.pricingType] || DEFAULT_PRICING_CONFIG

  return (
    <div
      className="group relative cursor-pointer rounded-lg border bg-card p-3 transition-all hover:shadow-md"
      onClick={onClick}
    >
      {/* Featured badge */}
      {product.isFeatured && (
        <div className="absolute -right-2 -top-2">
          <Badge className="bg-amber-500 text-white text-[10px]">
            <Star className="mr-0.5 h-2.5 w-2.5" />
            Featured
          </Badge>
        </div>
      )}

      {/* Header - ORIGINAL: mb-3, gap-3, p-2, h-5 w-5, font-medium, text-xs */}
      <div className="mb-2 flex items-start justify-between">
        <div className="flex items-center gap-2">
          <div className={cn('rounded-lg p-1.5', typeConfig.bgColor)}>
            <Shield className={cn('h-4 w-4', typeConfig.color)} />
          </div>
          <div>
            <span className="text-sm font-medium">{product.name}</span>
            {product.code && <p className="text-[10px] text-muted-foreground">{product.code}</p>}
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 opacity-0 transition-opacity group-hover:opacity-100"
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation()
                onEdit()
              }}
            >
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation()
                onDelete()
              }}
              className="text-destructive"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Type badge - ORIGINAL: mb-3 gap-2 */}
      <div className="mb-2 flex flex-wrap gap-1.5">
        <Badge variant="outline" className={cn('text-[10px]', typeConfig.bgColor, typeConfig.color)}>
          {typeConfig.label}
        </Badge>
        {product.category && (
          <Badge variant="secondary" className="text-[10px]">
            {product.category.name}
          </Badge>
        )}
      </div>

      {/* Description - ORIGINAL: mb-3 text-sm */}
      {product.description && <p className="mb-2 line-clamp-2 text-xs text-muted-foreground">{product.description}</p>}

      {/* Pricing - ORIGINAL: pt-3, text-lg */}
      <div className="flex items-center justify-between border-t pt-2">
        <div>
          <p className="text-[10px] text-muted-foreground">{pricingConfig.label}</p>
          {product.retailPrice !== null ? (
            <p className="text-sm font-bold">{formatCurrency(product.retailPrice)}</p>
          ) : (
            <p className="text-xs text-muted-foreground">Variable pricing</p>
          )}
        </div>
        <div className="text-right">
          {product.commissionable && product.commissionValue !== null && (
            <div className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
              <Percent className="h-2.5 w-2.5" />
              {product.commissionType === 'PERCENTAGE'
                ? `${product.commissionValue}%`
                : formatCurrency(product.commissionValue)}
            </div>
          )}
          <Badge variant={product.isActive ? 'default' : 'secondary'} className="text-[10px]">
            {product.isActive ? 'Active' : 'Inactive'}
          </Badge>
        </div>
      </div>
    </div>
  )
}

export default function FIProducts() {
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [featuredFilter] = useState<'all' | 'featured' | 'standard'>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [productToDelete, setProductToDelete] = useState<FIProduct | null>(null)

  // API queries
  const {
    data: productsData,
    isLoading,
    error,
  } = useFIProducts({
    search: searchQuery || undefined,
    type: typeFilter !== 'all' ? typeFilter : undefined,
    isActive: statusFilter === 'all' ? undefined : statusFilter === 'active',
    isFeatured: featuredFilter === 'all' ? undefined : featuredFilter === 'featured',
    categoryId: categoryFilter !== 'all' ? categoryFilter : undefined,
    limit: 100,
  })

  const { data: categoriesData } = useFIProductCategories({ limit: 50 })
  const deleteProduct = useDeleteFIProduct()

  const products = productsData?.data || []
  const categories = categoriesData?.data || []

  const handleDeleteClick = (product: FIProduct) => {
    setProductToDelete(product)
    setDeleteDialogOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (!productToDelete) return
    try {
      await deleteProduct.mutateAsync(productToDelete.id)
      setDeleteDialogOpen(false)
      setProductToDelete(null)
    } catch {
      // Error handled by mutation
    }
  }

  // Stats
  const totalProducts = products.length
  const activeProducts = products.filter((p) => p.isActive).length
  const featuredProducts = products.filter((p) => p.isFeatured).length

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex h-96 flex-col items-center justify-center">
        <Shield className="h-12 w-12 text-muted-foreground/50" />
        <p className="mt-4 text-lg font-medium">Failed to load F&I products</p>
        <p className="text-sm text-muted-foreground">{error instanceof Error ? error.message : 'An error occurred'}</p>
      </div>
    )
  }

  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title="F&I Products"
        description="Manage finance and insurance products for your dealership"
        actions={
          <Button onClick={() => navigate('/inventory/fi-products/new')} className="gap-2">
            <Plus className="h-4 w-4" />
            Add Product
          </Button>
        }
      />

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-primary/10 p-2">
              <Shield className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Products</p>
              <p className="text-xl font-bold">{totalProducts}</p>
            </div>
          </div>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-green-100 p-2 dark:bg-green-900/30">
              <Tag className="h-5 w-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Active Products</p>
              <p className="text-xl font-bold">{activeProducts}</p>
            </div>
          </div>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-amber-100 p-2 dark:bg-amber-900/30">
              <Star className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Featured</p>
              <p className="text-xl font-bold">{featuredProducts}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap gap-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          {/* Type filter */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="gap-2">
                <Filter className="h-4 w-4" />
                {typeFilterOptions.find((o) => o.value === typeFilter)?.label || 'All Types'}
                <ChevronDown className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              {typeFilterOptions.map((option) => (
                <DropdownMenuItem key={option.value} onClick={() => setTypeFilter(option.value)}>
                  {option.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {/* Category filter */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="gap-2">
                Category:{' '}
                {categoryFilter === 'all' ? 'All' : categories.find((c) => c.id === categoryFilter)?.name || 'All'}
                <ChevronDown className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => setCategoryFilter('all')}>All Categories</DropdownMenuItem>
              <DropdownMenuSeparator />
              {categories.map((category) => (
                <DropdownMenuItem key={category.id} onClick={() => setCategoryFilter(category.id)}>
                  {category.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {/* Status filter */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="gap-2">
                Status: {statusFilter === 'all' ? 'All' : statusFilter}
                <ChevronDown className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => setStatusFilter('all')}>All</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setStatusFilter('active')}>Active</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setStatusFilter('inactive')}>Inactive</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {/* View toggle */}
        <div className="flex gap-1 rounded-lg border p-1">
          <Button
            variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
            size="icon"
            className="h-8 w-8"
            onClick={() => setViewMode('grid')}
          >
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button
            variant={viewMode === 'list' ? 'secondary' : 'ghost'}
            size="icon"
            className="h-8 w-8"
            onClick={() => setViewMode('list')}
          >
            <List className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Products Grid/List */}
      {viewMode === 'grid' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((product) => (
            <FIProductCard
              key={product.id}
              product={product}
              onClick={() => navigate(`/inventory/fi-products/${product.id}`)}
              onEdit={() => navigate(`/inventory/fi-products/${product.id}/edit`)}
              onDelete={() => handleDeleteClick(product)}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Pricing</TableHead>
                <TableHead className="text-right">Retail Price</TableHead>
                <TableHead className="text-right">Commission</TableHead>
                <TableHead>Status</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((product) => {
                const typeConfig = TYPE_CONFIG[product.type]
                const pricingConfig = PRICING_CONFIG[product.pricingType]
                return (
                  <TableRow
                    key={product.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => navigate(`/inventory/fi-products/${product.id}`)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className={cn('rounded-lg p-1.5', typeConfig.bgColor)}>
                          <Shield className={cn('h-4 w-4', typeConfig.color)} />
                        </div>
                        <div>
                          <span className="font-medium">{product.name}</span>
                          {product.code && <p className="text-xs text-muted-foreground">{product.code}</p>}
                        </div>
                        {product.isFeatured && <Star className="h-4 w-4 fill-amber-400 text-amber-400" />}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn(typeConfig.bgColor, typeConfig.color)}>
                        {typeConfig.label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {product.category ? (
                        <span className="text-sm">{product.category.name}</span>
                      ) : (
                        <span className="text-sm text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="text-sm">{pricingConfig.label}</span>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {product.retailPrice !== null ? (
                        formatCurrency(product.retailPrice)
                      ) : (
                        <span className="text-muted-foreground">Variable</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {product.commissionable && product.commissionValue !== null ? (
                        <span className="text-green-600 dark:text-green-400">
                          {product.commissionType === 'PERCENTAGE'
                            ? `${product.commissionValue}%`
                            : formatCurrency(product.commissionValue)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={product.isActive ? 'default' : 'secondary'}>
                        {product.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation()
                              navigate(`/inventory/fi-products/${product.id}/edit`)
                            }}
                          >
                            <Edit className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDeleteClick(product)
                            }}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Empty state */}
      {products.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
          <Shield className="h-12 w-12 text-muted-foreground/50" />
          <p className="mt-4 text-lg font-medium">No F&I products found</p>
          <p className="text-sm text-muted-foreground">
            {searchQuery || typeFilter !== 'all' || statusFilter !== 'all'
              ? 'Try adjusting your search or filters'
              : 'Get started by adding your first F&I product'}
          </p>
          {!searchQuery && typeFilter === 'all' && statusFilter === 'all' && (
            <Button onClick={() => navigate('/inventory/fi-products/new')} className="mt-4 gap-2">
              <Plus className="h-4 w-4" />
              Add Product
            </Button>
          )}
        </div>
      )}

      {/* Delete confirmation dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete F&I Product</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{productToDelete?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteProduct.isPending}
            >
              {deleteProduct.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  )
}
