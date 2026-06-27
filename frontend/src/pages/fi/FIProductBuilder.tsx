/**
 * F&I Product Builder Page
 *
 * Create or edit F&I products with full form for:
 * - Basic info (name, code, description, type)
 * - Pricing (pricing type, retail/min/max/cost prices, tax)
 * - Contract terms (term options, coverage options, vehicle age/mileage limits)
 * - Eligibility (new/used only, eligible/excluded makes)
 * - Commission settings
 * - Accounting (GL accounts)
 */

import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, Save, Loader2, Shield, Plus, X } from 'lucide-react'
import { toast } from 'sonner'

import { PageContainer } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

import {
  useFIProduct,
  useFIProductCategories,
  useFIProviders,
  useCreateFIProduct,
  useUpdateFIProduct,
} from '@/hooks/api'
import type { FIProductType, FIPricingType, CreateFIProductData, UpdateFIProductData } from '@/types/fi'
import { FI_PRODUCT_TYPE_CONFIG } from '@/types/fi'

// Form options
const PRODUCT_TYPE_OPTIONS: Array<{ value: FIProductType; label: string; description: string }> = [
  { value: 'SERVICE_CONTRACT', label: 'Service Contract', description: 'Extended warranty/service contract' },
  { value: 'GAP', label: 'GAP Insurance', description: 'Guaranteed Asset Protection' },
  { value: 'MECHANICAL_BREAKDOWN', label: 'Mechanical Breakdown', description: 'Mechanical breakdown insurance' },
  { value: 'PREPAID_MAINTENANCE', label: 'Prepaid Maintenance', description: 'Service/maintenance plans' },
  { value: 'PAINT_FABRIC', label: 'Paint & Fabric', description: 'Paint protection and fabric treatment' },
  { value: 'TYRE_WHEEL', label: 'Tyre & Wheel', description: 'Tyre and wheel protection' },
  { value: 'SCRATCH_DENT', label: 'Scratch & Dent', description: 'Minor scratch and dent repair' },
  { value: 'CREDIT_LIFE', label: 'Credit Life', description: 'Credit life insurance' },
  { value: 'TRACKER', label: 'Tracker', description: 'Vehicle tracking system' },
  { value: 'THEFT_PROTECTION', label: 'Theft Protection', description: 'Vehicle theft protection' },
  { value: 'OTHER', label: 'Other', description: 'Other F&I products' },
]

const PRICING_TYPE_OPTIONS: Array<{ value: FIPricingType; label: string; description: string }> = [
  { value: 'FIXED', label: 'Fixed Price', description: 'Single fixed retail price' },
  { value: 'MANUAL', label: 'Manual', description: 'Price entered at point of sale' },
  { value: 'RANGE', label: 'Price Range', description: 'Price within min/max range' },
  { value: 'RATE_TABLE', label: 'Rate Table', description: 'Price from term/coverage table' },
]

const COMMISSION_TYPE_OPTIONS = [
  { value: 'FLAT', label: 'Flat Amount' },
  { value: 'PERCENTAGE', label: 'Percentage' },
  { value: 'TIERED', label: 'Tiered' },
]

interface FormData {
  categoryId: string
  providerId: string
  name: string
  code: string
  description: string
  type: FIProductType
  pricingType: FIPricingType
  retailPrice: string
  minPrice: string
  maxPrice: string
  costPrice: string
  taxable: boolean
  vatInclusive: boolean
  termMonthsOptions: number[]
  coverageKmOptions: number[]
  maxVehicleAge: string
  maxVehicleMileage: string
  newVehiclesOnly: boolean
  usedVehiclesOnly: boolean
  eligibleMakes: string[]
  excludedMakes: string[]
  commissionable: boolean
  commissionType: string
  commissionValue: string
  glRevenueAccount: string
  glCostAccount: string
  sortOrder: string
  isActive: boolean
  isFeatured: boolean
}

const defaultFormData: FormData = {
  categoryId: '',
  providerId: '',
  name: '',
  code: '',
  description: '',
  type: 'SERVICE_CONTRACT',
  pricingType: 'FIXED',
  retailPrice: '',
  minPrice: '',
  maxPrice: '',
  costPrice: '',
  taxable: true,
  vatInclusive: true,
  termMonthsOptions: [],
  coverageKmOptions: [],
  maxVehicleAge: '',
  maxVehicleMileage: '',
  newVehiclesOnly: false,
  usedVehiclesOnly: false,
  eligibleMakes: [],
  excludedMakes: [],
  commissionable: true,
  commissionType: 'PERCENTAGE',
  commissionValue: '',
  glRevenueAccount: '',
  glCostAccount: '',
  sortOrder: '0',
  isActive: true,
  isFeatured: false,
}

// Component for managing term/km options as tags
interface TagInputProps {
  value: number[]
  onChange: (value: number[]) => void
  placeholder: string
  unit: string
}

function TagInput({ value, onChange, placeholder, unit }: TagInputProps) {
  const [inputValue, setInputValue] = useState('')

  const handleAdd = () => {
    const num = parseInt(inputValue, 10)
    if (!isNaN(num) && num > 0 && !value.includes(num)) {
      onChange([...value, num].sort((a, b) => a - b))
      setInputValue('')
    }
  }

  const handleRemove = (num: number) => {
    onChange(value.filter((v) => v !== num))
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleAdd()
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input
          type="number"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="flex-1"
        />
        <Button type="button" variant="outline" onClick={handleAdd}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {value.map((num) => (
            <Badge key={num} variant="secondary" className="gap-1">
              {num.toLocaleString()} {unit}
              <button type="button" onClick={() => handleRemove(num)} className="ml-1 hover:text-destructive">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}

// Component for managing makes as tags
interface MakesInputProps {
  value: string[]
  onChange: (value: string[]) => void
  placeholder: string
}

function MakesInput({ value, onChange, placeholder }: MakesInputProps) {
  const [inputValue, setInputValue] = useState('')

  const handleAdd = () => {
    const make = inputValue.trim()
    if (make && !value.includes(make)) {
      onChange([...value, make].sort())
      setInputValue('')
    }
  }

  const handleRemove = (make: string) => {
    onChange(value.filter((v) => v !== make))
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleAdd()
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="flex-1"
        />
        <Button type="button" variant="outline" onClick={handleAdd}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {value.map((make) => (
            <Badge key={make} variant="secondary" className="gap-1">
              {make}
              <button type="button" onClick={() => handleRemove(make)} className="ml-1 hover:text-destructive">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}

export default function FIProductBuilder() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const isEditMode = Boolean(id)

  const [formData, setFormData] = useState<FormData>(defaultFormData)
  const [isSaving, setIsSaving] = useState(false)

  // API queries
  const { data: product, isLoading: productLoading } = useFIProduct(id || '')
  const { data: categoriesData } = useFIProductCategories({ limit: 50, isActive: true })
  const { data: providersData } = useFIProviders({ limit: 50, isActive: true })

  const createProduct = useCreateFIProduct()
  const updateProduct = useUpdateFIProduct()

  const categories = categoriesData?.data || []
  const providers = providersData?.data || []

  // Populate form when editing
  useEffect(() => {
    if (isEditMode && product) {
      setFormData({
        categoryId: product.categoryId,
        providerId: product.providerId || '',
        name: product.name,
        code: product.code || '',
        description: product.description || '',
        type: product.type,
        pricingType: product.pricingType,
        retailPrice: product.retailPrice !== null ? String(product.retailPrice) : '',
        minPrice: product.minPrice !== null ? String(product.minPrice) : '',
        maxPrice: product.maxPrice !== null ? String(product.maxPrice) : '',
        costPrice: product.costPrice !== null ? String(product.costPrice) : '',
        taxable: product.taxable,
        vatInclusive: product.vatInclusive,
        termMonthsOptions: product.termMonthsOptions,
        coverageKmOptions: product.coverageKmOptions,
        maxVehicleAge: product.maxVehicleAge !== null ? String(product.maxVehicleAge) : '',
        maxVehicleMileage: product.maxVehicleMileage !== null ? String(product.maxVehicleMileage) : '',
        newVehiclesOnly: product.newVehiclesOnly,
        usedVehiclesOnly: product.usedVehiclesOnly,
        eligibleMakes: product.eligibleMakes,
        excludedMakes: product.excludedMakes,
        commissionable: product.commissionable,
        commissionType: product.commissionType || 'PERCENTAGE',
        commissionValue: product.commissionValue !== null ? String(product.commissionValue) : '',
        glRevenueAccount: product.glRevenueAccount || '',
        glCostAccount: product.glCostAccount || '',
        sortOrder: String(product.sortOrder),
        isActive: product.isActive,
        isFeatured: product.isFeatured,
      })
    }
  }, [isEditMode, product])

  const updateField = <K extends keyof FormData>(field: K, value: FormData[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Validation
    if (!formData.name.trim()) {
      toast.error('Product name is required')
      return
    }
    if (!formData.categoryId) {
      toast.error('Please select a category')
      return
    }

    setIsSaving(true)

    try {
      const data: CreateFIProductData | UpdateFIProductData = {
        categoryId: formData.categoryId,
        providerId: formData.providerId || null,
        name: formData.name.trim(),
        code: formData.code.trim() || null,
        description: formData.description.trim() || null,
        type: formData.type,
        pricingType: formData.pricingType,
        retailPrice: formData.retailPrice ? parseFloat(formData.retailPrice) : null,
        minPrice: formData.minPrice ? parseFloat(formData.minPrice) : null,
        maxPrice: formData.maxPrice ? parseFloat(formData.maxPrice) : null,
        costPrice: formData.costPrice ? parseFloat(formData.costPrice) : null,
        taxable: formData.taxable,
        vatInclusive: formData.vatInclusive,
        termMonthsOptions: formData.termMonthsOptions,
        coverageKmOptions: formData.coverageKmOptions,
        maxVehicleAge: formData.maxVehicleAge ? parseInt(formData.maxVehicleAge, 10) : null,
        maxVehicleMileage: formData.maxVehicleMileage ? parseInt(formData.maxVehicleMileage, 10) : null,
        newVehiclesOnly: formData.newVehiclesOnly,
        usedVehiclesOnly: formData.usedVehiclesOnly,
        eligibleMakes: formData.eligibleMakes,
        excludedMakes: formData.excludedMakes,
        commissionable: formData.commissionable,
        commissionType: formData.commissionable ? formData.commissionType : null,
        commissionValue:
          formData.commissionable && formData.commissionValue ? parseFloat(formData.commissionValue) : null,
        glRevenueAccount: formData.glRevenueAccount.trim() || null,
        glCostAccount: formData.glCostAccount.trim() || null,
        sortOrder: parseInt(formData.sortOrder, 10) || 0,
        isActive: formData.isActive,
        isFeatured: formData.isFeatured,
      }

      if (isEditMode && id) {
        await updateProduct.mutateAsync({ id, data })
        toast.success('Product updated')
        navigate(`/inventory/fi-products/${id}`)
      } else {
        const newProduct = await createProduct.mutateAsync(data as CreateFIProductData)
        toast.success('Product created')
        navigate(`/inventory/fi-products/${newProduct.id}`)
      }
    } catch (_error) {
      toast.error(isEditMode ? 'Failed to update product' : 'Failed to create product')
    } finally {
      setIsSaving(false)
    }
  }

  if (isEditMode && productLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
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
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
              <Shield className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">{isEditMode ? 'Edit F&I Product' : 'New F&I Product'}</h1>
              <p className="text-muted-foreground">
                {isEditMode ? 'Update product details' : 'Create a new finance & insurance product'}
              </p>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate('/inventory/fi-products')}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSaving}>
            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {isEditMode ? 'Save Changes' : 'Create Product'}
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-3">
        {/* Main Form */}
        <div className="lg:col-span-2 space-y-6">
          {/* Basic Info */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Basic Information</h2>
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="name">Product Name *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => updateField('name', e.target.value)}
                    placeholder="e.g., 5-Year Extended Warranty"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="code">Product Code</Label>
                  <Input
                    id="code"
                    value={formData.code}
                    onChange={(e) => updateField('code', e.target.value)}
                    placeholder="e.g., WAR-5YR"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => updateField('description', e.target.value)}
                  placeholder="Describe the product benefits and coverage..."
                  rows={3}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="type">Product Type *</Label>
                  <Select value={formData.type} onValueChange={(value) => updateField('type', value as FIProductType)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PRODUCT_TYPE_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          <div>
                            <div>{option.label}</div>
                            <div className="text-xs text-muted-foreground">{option.description}</div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="category">Category *</Label>
                  <Select value={formData.categoryId} onValueChange={(value) => updateField('categoryId', value)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="provider">Provider</Label>
                <Select
                  value={formData.providerId || 'none'}
                  onValueChange={(value) => updateField('providerId', value === 'none' ? '' : value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select provider (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No provider</SelectItem>
                    {providers.map((provider) => (
                      <SelectItem key={provider.id} value={provider.id}>
                        {provider.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </Card>

          {/* Pricing */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Pricing</h2>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="pricingType">Pricing Type</Label>
                <Select
                  value={formData.pricingType}
                  onValueChange={(value) => updateField('pricingType', value as FIPricingType)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRICING_TYPE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        <div>
                          <div>{option.label}</div>
                          <div className="text-xs text-muted-foreground">{option.description}</div>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <div className="space-y-2">
                  <Label htmlFor="retailPrice">Retail Price</Label>
                  <Input
                    id="retailPrice"
                    type="number"
                    step="0.01"
                    value={formData.retailPrice}
                    onChange={(e) => updateField('retailPrice', e.target.value)}
                    placeholder="0.00"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="minPrice">Min Price</Label>
                  <Input
                    id="minPrice"
                    type="number"
                    step="0.01"
                    value={formData.minPrice}
                    onChange={(e) => updateField('minPrice', e.target.value)}
                    placeholder="0.00"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="maxPrice">Max Price</Label>
                  <Input
                    id="maxPrice"
                    type="number"
                    step="0.01"
                    value={formData.maxPrice}
                    onChange={(e) => updateField('maxPrice', e.target.value)}
                    placeholder="0.00"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="costPrice">Cost Price</Label>
                  <Input
                    id="costPrice"
                    type="number"
                    step="0.01"
                    value={formData.costPrice}
                    onChange={(e) => updateField('costPrice', e.target.value)}
                    placeholder="0.00"
                  />
                </div>
              </div>

              <Separator />

              <div className="flex flex-wrap gap-6">
                <div className="flex items-center gap-2">
                  <Switch
                    id="taxable"
                    checked={formData.taxable}
                    onCheckedChange={(checked) => updateField('taxable', checked)}
                  />
                  <Label htmlFor="taxable">Taxable</Label>
                </div>
                {formData.taxable && (
                  <div className="flex items-center gap-2">
                    <Switch
                      id="vatInclusive"
                      checked={formData.vatInclusive}
                      onCheckedChange={(checked) => updateField('vatInclusive', checked)}
                    />
                    <Label htmlFor="vatInclusive">VAT Inclusive</Label>
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Contract Terms */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Contract Terms</h2>
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Term Options (months)</Label>
                  <TagInput
                    value={formData.termMonthsOptions}
                    onChange={(value) => updateField('termMonthsOptions', value)}
                    placeholder="Enter months"
                    unit="months"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Coverage Options (km)</Label>
                  <TagInput
                    value={formData.coverageKmOptions}
                    onChange={(value) => updateField('coverageKmOptions', value)}
                    placeholder="Enter km"
                    unit="km"
                  />
                </div>
              </div>

              <Separator />

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="maxVehicleAge">Max Vehicle Age (years)</Label>
                  <Input
                    id="maxVehicleAge"
                    type="number"
                    value={formData.maxVehicleAge}
                    onChange={(e) => updateField('maxVehicleAge', e.target.value)}
                    placeholder="No limit"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="maxVehicleMileage">Max Vehicle Mileage (km)</Label>
                  <Input
                    id="maxVehicleMileage"
                    type="number"
                    value={formData.maxVehicleMileage}
                    onChange={(e) => updateField('maxVehicleMileage', e.target.value)}
                    placeholder="No limit"
                  />
                </div>
              </div>
            </div>
          </Card>

          {/* Eligibility */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Eligibility</h2>
            <div className="space-y-4">
              <div className="flex flex-wrap gap-6">
                <div className="flex items-center gap-2">
                  <Switch
                    id="newVehiclesOnly"
                    checked={formData.newVehiclesOnly}
                    onCheckedChange={(checked) => {
                      updateField('newVehiclesOnly', checked)
                      if (checked) updateField('usedVehiclesOnly', false)
                    }}
                  />
                  <Label htmlFor="newVehiclesOnly">New Vehicles Only</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    id="usedVehiclesOnly"
                    checked={formData.usedVehiclesOnly}
                    onCheckedChange={(checked) => {
                      updateField('usedVehiclesOnly', checked)
                      if (checked) updateField('newVehiclesOnly', false)
                    }}
                  />
                  <Label htmlFor="usedVehiclesOnly">Used Vehicles Only</Label>
                </div>
              </div>

              <Separator />

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Eligible Makes</Label>
                  <MakesInput
                    value={formData.eligibleMakes}
                    onChange={(value) => updateField('eligibleMakes', value)}
                    placeholder="Add make (e.g., Toyota)"
                  />
                  <p className="text-xs text-muted-foreground">Leave empty to allow all makes</p>
                </div>
                <div className="space-y-2">
                  <Label>Excluded Makes</Label>
                  <MakesInput
                    value={formData.excludedMakes}
                    onChange={(value) => updateField('excludedMakes', value)}
                    placeholder="Add make to exclude"
                  />
                </div>
              </div>
            </div>
          </Card>

          {/* Commission */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Commission</h2>
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Switch
                  id="commissionable"
                  checked={formData.commissionable}
                  onCheckedChange={(checked) => updateField('commissionable', checked)}
                />
                <Label htmlFor="commissionable">Commissionable</Label>
              </div>

              {formData.commissionable && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="commissionType">Commission Type</Label>
                    <Select
                      value={formData.commissionType}
                      onValueChange={(value) => updateField('commissionType', value)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {COMMISSION_TYPE_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="commissionValue">
                      Commission Value
                      {formData.commissionType === 'PERCENTAGE' ? ' (%)' : ' (R)'}
                    </Label>
                    <Input
                      id="commissionValue"
                      type="number"
                      step="0.01"
                      value={formData.commissionValue}
                      onChange={(e) => updateField('commissionValue', e.target.value)}
                      placeholder={formData.commissionType === 'PERCENTAGE' ? '10' : '500'}
                    />
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* Accounting */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Accounting</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="glRevenueAccount">GL Revenue Account</Label>
                <Input
                  id="glRevenueAccount"
                  value={formData.glRevenueAccount}
                  onChange={(e) => updateField('glRevenueAccount', e.target.value)}
                  placeholder="e.g., 4100-00"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="glCostAccount">GL Cost Account</Label>
                <Input
                  id="glCostAccount"
                  value={formData.glCostAccount}
                  onChange={(e) => updateField('glCostAccount', e.target.value)}
                  placeholder="e.g., 5100-00"
                />
              </div>
            </div>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Status */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Status</h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label htmlFor="isActive">Active</Label>
                <Switch
                  id="isActive"
                  checked={formData.isActive}
                  onCheckedChange={(checked) => updateField('isActive', checked)}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="isFeatured">Featured</Label>
                <Switch
                  id="isFeatured"
                  checked={formData.isFeatured}
                  onCheckedChange={(checked) => updateField('isFeatured', checked)}
                />
              </div>
              <Separator />
              <div className="space-y-2">
                <Label htmlFor="sortOrder">Sort Order</Label>
                <Input
                  id="sortOrder"
                  type="number"
                  value={formData.sortOrder}
                  onChange={(e) => updateField('sortOrder', e.target.value)}
                />
                <p className="text-xs text-muted-foreground">Lower numbers appear first</p>
              </div>
            </div>
          </Card>

          {/* Product Type Preview */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Preview</h2>
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className={`rounded-lg p-2 ${FI_PRODUCT_TYPE_CONFIG[formData.type].bgColor}`}>
                  <Shield className={`h-5 w-5 ${FI_PRODUCT_TYPE_CONFIG[formData.type].color}`} />
                </div>
                <div>
                  <p className="font-medium">{formData.name || 'Product Name'}</p>
                  <p className="text-sm text-muted-foreground">{formData.code || 'CODE'}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge
                  variant="outline"
                  className={`${FI_PRODUCT_TYPE_CONFIG[formData.type].bgColor} ${FI_PRODUCT_TYPE_CONFIG[formData.type].color}`}
                >
                  {FI_PRODUCT_TYPE_CONFIG[formData.type].label}
                </Badge>
                <Badge variant={formData.isActive ? 'default' : 'secondary'}>
                  {formData.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              {formData.retailPrice && (
                <p className="text-lg font-bold">
                  R {parseFloat(formData.retailPrice).toLocaleString('en-ZA', { minimumFractionDigits: 2 })}
                </p>
              )}
            </div>
          </Card>
        </div>
      </form>
    </PageContainer>
  )
}
