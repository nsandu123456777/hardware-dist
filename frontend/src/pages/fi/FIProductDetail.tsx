/**
 * F&I Product Detail Page
 *
 * Displays detailed information about a single F&I product including:
 * - Product details (name, code, description, type, pricing)
 * - Contract terms (term options, coverage options, eligibility)
 * - Commission settings
 * - Branch pricing overrides
 */

import { Link, useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Shield,
  Edit,
  Trash2,
  MoreHorizontal,
  Loader2,
  AlertCircle,
  Star,
  Building2,
  Calendar,
  Car,
  DollarSign,
  Percent,
  Clock,
  Gauge,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/utils/cn'
import { formatCurrency } from '@/utils/format'
import { PageContainer } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useFIProduct, useFIProductBranchOverrides, useDeleteFIProduct } from '@/hooks/api'
import { FI_PRODUCT_TYPE_CONFIG, FI_PRICING_TYPE_CONFIG } from '@/types/fi'
import { useState } from 'react'

export default function FIProductDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)

  // API queries
  const { data: product, isLoading, error } = useFIProduct(id || '')
  const { data: branchOverrides } = useFIProductBranchOverrides(id || '')
  const deleteProduct = useDeleteFIProduct()

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-ZA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  }

  const handleDelete = async () => {
    if (!id) return

    try {
      await deleteProduct.mutateAsync(id)
      toast.success('Product deleted')
      navigate('/inventory/fi-products')
    } catch {
      toast.error('Failed to delete product')
    }
  }

  // Loading state
  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  // Error state
  if (error || !product) {
    return (
      <div className="flex h-96 flex-col items-center justify-center">
        <AlertCircle className="h-12 w-12 text-destructive mb-4" />
        <h2 className="text-lg font-semibold">Product not found</h2>
        <p className="text-muted-foreground mb-4">The F&I product you're looking for doesn't exist.</p>
        <Button onClick={() => navigate('/inventory/fi-products')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to F&I Products
        </Button>
      </div>
    )
  }

  const typeConfig = FI_PRODUCT_TYPE_CONFIG[product.type] || {
    label: product.type || 'Unknown',
    color: 'text-gray-700 dark:text-gray-400',
    bgColor: 'bg-gray-100 dark:bg-gray-900/30',
    description: 'Unknown product type',
  }
  const pricingConfig = FI_PRICING_TYPE_CONFIG[product.pricingType] || {
    label: product.pricingType || 'Unknown',
    description: 'Unknown pricing type',
  }

  return (
    <PageContainer className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/inventory/fi-products">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex items-center gap-4">
            <div className={cn('flex h-16 w-16 items-center justify-center rounded-xl', typeConfig.bgColor)}>
              <Shield className={cn('h-8 w-8', typeConfig.color)} />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold">{product.name}</h1>
                <Badge variant={product.isActive ? 'default' : 'secondary'}>
                  {product.isActive ? 'Active' : 'Inactive'}
                </Badge>
                {product.isFeatured && (
                  <Badge className="bg-amber-500 text-white">
                    <Star className="mr-1 h-3 w-3" />
                    Featured
                  </Badge>
                )}
              </div>
              <p className="text-muted-foreground">{product.code || 'No code'}</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => navigate(`/inventory/fi-products/${id}/edit`)} className="gap-2">
            <Edit className="h-4 w-4" />
            Edit
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setShowDeleteDialog(true)} className="text-destructive">
                <Trash2 className="mr-2 h-4 w-4" />
                Delete Product
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Product Details Card */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Product Details</h2>
            <div className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground">Description</p>
                <p className="mt-1">{product.description || 'No description'}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-sm text-muted-foreground">Product Type</p>
                  <Badge variant="outline" className={cn('mt-1', typeConfig.bgColor, typeConfig.color)}>
                    {typeConfig.label}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Category</p>
                  <p className="mt-1 font-medium">{product.category?.name || 'Uncategorized'}</p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-sm text-muted-foreground">Provider</p>
                  <p className="mt-1 font-medium">{product.provider?.name || 'No provider'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Created</p>
                  <p className="mt-1 font-medium">{formatDate(product.createdAt)}</p>
                </div>
              </div>
            </div>
          </Card>

          {/* Pricing Card */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Pricing
            </h2>
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-sm text-muted-foreground">Pricing Type</p>
                  <p className="mt-1 font-medium">{pricingConfig.label}</p>
                  <p className="text-xs text-muted-foreground">{pricingConfig.description}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Tax Settings</p>
                  <div className="mt-1 flex gap-2">
                    <Badge variant={product.taxable ? 'default' : 'secondary'}>
                      {product.taxable ? 'Taxable' : 'Non-taxable'}
                    </Badge>
                    {product.taxable && (
                      <Badge variant="outline">{product.vatInclusive ? 'VAT Inclusive' : 'VAT Exclusive'}</Badge>
                    )}
                  </div>
                </div>
              </div>
              <Separator />
              <div className="grid gap-4 sm:grid-cols-4">
                <div>
                  <p className="text-sm text-muted-foreground">Retail Price</p>
                  <p className="mt-1 text-lg font-bold text-primary">
                    {product.retailPrice !== null ? formatCurrency(product.retailPrice) : 'Variable'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Min Price</p>
                  <p className="mt-1 font-medium">
                    {product.minPrice !== null ? formatCurrency(product.minPrice) : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Max Price</p>
                  <p className="mt-1 font-medium">
                    {product.maxPrice !== null ? formatCurrency(product.maxPrice) : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Cost Price</p>
                  <p className="mt-1 font-medium">
                    {product.costPrice !== null ? formatCurrency(product.costPrice) : '-'}
                  </p>
                </div>
              </div>
            </div>
          </Card>

          {/* Contract Terms Card */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Contract Terms
            </h2>
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-sm text-muted-foreground">Term Options (months)</p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {(product.termMonthsOptions?.length ?? 0) > 0 ? (
                      product.termMonthsOptions.map((term) => (
                        <Badge key={term} variant="outline">
                          <Clock className="mr-1 h-3 w-3" />
                          {term} months
                        </Badge>
                      ))
                    ) : (
                      <span className="text-muted-foreground">No term options</span>
                    )}
                  </div>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Coverage Options (km)</p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {(product.coverageKmOptions?.length ?? 0) > 0 ? (
                      product.coverageKmOptions.map((km) => (
                        <Badge key={km} variant="outline">
                          <Gauge className="mr-1 h-3 w-3" />
                          {km !== null && km !== undefined ? km.toLocaleString() : '-'} km
                        </Badge>
                      ))
                    ) : (
                      <span className="text-muted-foreground">No coverage options</span>
                    )}
                  </div>
                </div>
              </div>
              <Separator />
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-sm text-muted-foreground">Max Vehicle Age</p>
                  <p className="mt-1 font-medium">
                    {product.maxVehicleAge !== null ? `${product.maxVehicleAge} years` : 'No limit'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Max Vehicle Mileage</p>
                  <p className="mt-1 font-medium">
                    {product.maxVehicleMileage !== null && product.maxVehicleMileage !== undefined
                      ? `${product.maxVehicleMileage.toLocaleString()} km`
                      : 'No limit'}
                  </p>
                </div>
              </div>
            </div>
          </Card>

          {/* Eligibility Card */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Car className="h-5 w-5" />
              Eligibility
            </h2>
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex items-center gap-2">
                  {product.newVehiclesOnly ? (
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                  ) : (
                    <XCircle className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span className={product.newVehiclesOnly ? '' : 'text-muted-foreground'}>New Vehicles Only</span>
                </div>
                <div className="flex items-center gap-2">
                  {product.usedVehiclesOnly ? (
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                  ) : (
                    <XCircle className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span className={product.usedVehiclesOnly ? '' : 'text-muted-foreground'}>Used Vehicles Only</span>
                </div>
              </div>
              {((product.eligibleMakes?.length ?? 0) > 0 || (product.excludedMakes?.length ?? 0) > 0) && (
                <>
                  <Separator />
                  <div className="grid gap-4 sm:grid-cols-2">
                    {(product.eligibleMakes?.length ?? 0) > 0 && (
                      <div>
                        <p className="text-sm text-muted-foreground mb-2">Eligible Makes</p>
                        <div className="flex flex-wrap gap-2">
                          {product.eligibleMakes.map((make) => (
                            <Badge key={make} variant="secondary">
                              {make}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                    {(product.excludedMakes?.length ?? 0) > 0 && (
                      <div>
                        <p className="text-sm text-muted-foreground mb-2">Excluded Makes</p>
                        <div className="flex flex-wrap gap-2">
                          {product.excludedMakes.map((make) => (
                            <Badge key={make} variant="destructive">
                              {make}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </Card>

          {/* Branch Overrides Card */}
          {branchOverrides && branchOverrides.length > 0 && (
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                Branch Pricing Overrides
              </h2>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Branch</TableHead>
                    <TableHead className="text-right">Retail</TableHead>
                    <TableHead className="text-right">Min</TableHead>
                    <TableHead className="text-right">Max</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                    <TableHead className="text-right">Commission</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {branchOverrides.map((override) => (
                    <TableRow key={override.id}>
                      <TableCell className="font-medium">{override.branch?.name || override.branchId}</TableCell>
                      <TableCell className="text-right">
                        {override.retailPrice !== null ? formatCurrency(override.retailPrice) : '-'}
                      </TableCell>
                      <TableCell className="text-right">
                        {override.minPrice !== null ? formatCurrency(override.minPrice) : '-'}
                      </TableCell>
                      <TableCell className="text-right">
                        {override.maxPrice !== null ? formatCurrency(override.maxPrice) : '-'}
                      </TableCell>
                      <TableCell className="text-right">
                        {override.costPrice !== null ? formatCurrency(override.costPrice) : '-'}
                      </TableCell>
                      <TableCell className="text-right">
                        {override.commissionValue !== null ? formatCurrency(override.commissionValue) : '-'}
                      </TableCell>
                      <TableCell>
                        {override.isActive !== null ? (
                          <Badge variant={override.isActive ? 'default' : 'secondary'}>
                            {override.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">Default</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Commission Card */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Percent className="h-5 w-5" />
              Commission
            </h2>
            {product.commissionable ? (
              <div className="space-y-4">
                <div className="rounded-lg bg-green-50 p-4 dark:bg-green-900/20">
                  <p className="text-sm text-green-600 dark:text-green-400">Commissionable</p>
                  <p className="text-2xl font-bold text-green-700 dark:text-green-300">
                    {product.commissionType === 'PERCENTAGE'
                      ? `${product.commissionValue}%`
                      : product.commissionValue !== null
                        ? formatCurrency(product.commissionValue)
                        : 'Variable'}
                  </p>
                  <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                    {product.commissionType === 'PERCENTAGE'
                      ? 'of sale price'
                      : product.commissionType === 'FLAT'
                        ? 'flat amount'
                        : 'tiered'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-lg bg-muted p-4 text-center">
                <p className="text-muted-foreground">Not commissionable</p>
              </div>
            )}
          </Card>

          {/* Provider Card */}
          {product.provider && (
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">Provider</h2>
              <div className="space-y-3">
                <div>
                  <p className="font-medium">{product.provider.name}</p>
                  {product.provider.code && <p className="text-sm text-muted-foreground">{product.provider.code}</p>}
                </div>
                <Separator />
                <div>
                  <p className="text-sm text-muted-foreground">Chargeback Window</p>
                  <p className="font-medium">{product.provider.chargebackWindowDays} days</p>
                </div>
              </div>
            </Card>
          )}

          {/* Accounting Card */}
          {(product.glRevenueAccount || product.glCostAccount) && (
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">Accounting</h2>
              <div className="space-y-3">
                {product.glRevenueAccount && (
                  <div>
                    <p className="text-sm text-muted-foreground">Revenue Account</p>
                    <p className="font-mono text-sm">{product.glRevenueAccount}</p>
                  </div>
                )}
                {product.glCostAccount && (
                  <div>
                    <p className="text-sm text-muted-foreground">Cost Account</p>
                    <p className="font-mono text-sm">{product.glCostAccount}</p>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Quick Actions */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
            <div className="space-y-2">
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => navigate(`/inventory/fi-products/${id}/edit`)}
              >
                <Edit className="mr-2 h-4 w-4" />
                Edit Product
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start text-destructive hover:text-destructive"
                onClick={() => setShowDeleteDialog(true)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete Product
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete F&I Product</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{product.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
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
