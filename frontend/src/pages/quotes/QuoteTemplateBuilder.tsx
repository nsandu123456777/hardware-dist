/**
 * Quote Template Builder
 *
 * Template creation/editing page using the same split-screen layout as QuoteBuilder.
 * Features live PDF preview, flat section-based form structure, and all template
 * configuration options.
 *
 * @module pages/quotes/QuoteTemplateBuilder
 */

import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Save,
  Loader2,
  Palette,
  FileText,
  DollarSign,
  Settings,
  Trash2,
  Plus,
  GripVertical,
  Image,
  AlertCircle,
  LayoutTemplate,
  Type,
  ToggleLeft,
} from 'lucide-react'
import { cn } from '@/utils/cn'
import { QuotePDFPreview, PDF_LAYOUTS, FontSelector } from '@/components/quotes'
import { DEFAULT_PDF_FONT, type PDFFont } from '@/types/branding'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { BrandSelector, BrandPreviewCard } from '@/components/email-templates'
import { BrandAssetPicker } from '@/components/brand-hub'
import { useBrandIdentity, useBrandIdentities } from '@/hooks/api/useBrands'
import { useTenant } from '@/hooks/api/useTenant'
import type { BrandAsset } from '@/types/brand'
import {
  useQuoteTemplate,
  useCreateQuoteTemplate,
  useUpdateQuoteTemplate,
  type CreateQuoteTemplateData,
  type LineItemTemplate,
  type TemplateBranding,
} from '@/hooks/api/useQuoteTemplates'
import { DocumentBuilderLayout } from '@/components/documents'
import { useDocumentPreview } from '@/hooks/useDocumentPreview'

const currencies = [
  { value: 'ZAR', label: 'South African Rand (ZAR)' },
  { value: 'USD', label: 'US Dollar (USD)' },
  { value: 'EUR', label: 'Euro (EUR)' },
  { value: 'GBP', label: 'British Pound (GBP)' },
]

// Color presets for the color picker
const colorPresets = [
  '#1f8a4c', // Zorah green
  '#2563eb', // Blue
  '#7c3aed', // Purple
  '#dc2626', // Red
  '#ea580c', // Orange
  '#ca8a04', // Yellow
  '#16a34a', // Green
  '#0d9488', // Teal
  '#6366f1', // Indigo
  '#ec4899', // Pink
  '#64748b', // Slate
  '#171717', // Black
]

interface ColorPickerProps {
  value: string | null | undefined
  onChange: (color: string | null) => void
  label: string
}

const HEX_COLOR_REGEX = /^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/

function isValidHexColor(hex: string): boolean {
  return HEX_COLOR_REGEX.test(hex)
}

function normalizeHexInput(input: string): string {
  const cleaned = input
    .replace(/^#/, '')
    .replace(/[^0-9A-Fa-f]/g, '')
    .slice(0, 6)
  return cleaned ? `#${cleaned.toUpperCase()}` : ''
}

function ColorPicker({ value, onChange, label }: ColorPickerProps) {
  const [customColor, setCustomColor] = useState(value || '')

  useEffect(() => {
    setCustomColor(value || '')
  }, [value])

  function handleCustomColorChange(e: React.ChangeEvent<HTMLInputElement>) {
    const rawInput = e.target.value
    if (!rawInput) {
      setCustomColor('')
      return
    }
    const normalized = normalizeHexInput(rawInput)
    setCustomColor(normalized)
    if (isValidHexColor(normalized)) {
      onChange(normalized)
    }
  }

  return (
    <div className="space-y-2">
      <Label className="text-xs">{label}</Label>
      <div className="flex items-center gap-2">
        <div className="flex gap-1 flex-wrap">
          {colorPresets.map((color) => (
            <button
              key={color}
              type="button"
              className={cn(
                'h-6 w-6 rounded-md border-2 transition-all',
                value === color ? 'border-foreground scale-110' : 'border-transparent'
              )}
              style={{ backgroundColor: color }}
              onClick={() => {
                onChange(color)
                setCustomColor(color)
              }}
            />
          ))}
        </div>
        <div className="flex items-center gap-2">
          {/* Color preview swatch */}
          <div
            className="h-6 w-6 rounded-md border border-input shrink-0"
            style={{
              backgroundColor: isValidHexColor(customColor) ? customColor : '#e5e7eb',
            }}
          />
          <Input
            type="text"
            placeholder="#3DA44A"
            value={customColor}
            onChange={handleCustomColorChange}
            className="w-24 font-mono text-sm uppercase"
            maxLength={7}
          />
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onChange(null)
                setCustomColor('')
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

interface LineItemEditorProps {
  items: LineItemTemplate[]
  onChange: (items: LineItemTemplate[]) => void
}

function LineItemEditor({ items, onChange }: LineItemEditorProps) {
  function addItem() {
    onChange([...items, { description: '', quantity: 1, unitPrice: 0, discount: 0, taxRate: 15 }])
  }

  function removeItem(index: number) {
    onChange(items.filter((_, i) => i !== index))
  }

  function updateItem(index: number, updates: Partial<LineItemTemplate>) {
    onChange(items.map((item, i) => (i === index ? { ...item, ...updates } : item)))
  }

  return (
    <div className="space-y-4">
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-4">
          No default line items. Quotes created from this template will start empty.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((item, index) => (
            <div key={index} className="flex items-start gap-3 p-3 rounded-lg border bg-muted/30">
              <GripVertical className="h-5 w-5 text-muted-foreground mt-2 cursor-grab" />
              <div className="flex-1 grid gap-3 sm:grid-cols-6">
                <div className="sm:col-span-2">
                  <Label className="text-xs">Description</Label>
                  <Input
                    value={item.description}
                    onChange={(e) => updateItem(index, { description: e.target.value })}
                    placeholder="Item description"
                  />
                </div>
                <div>
                  <Label className="text-xs">Quantity</Label>
                  <Input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={item.quantity}
                    onChange={(e) => updateItem(index, { quantity: parseFloat(e.target.value) || 1 })}
                  />
                </div>
                <div>
                  <Label className="text-xs">Unit Price</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.unitPrice}
                    onChange={(e) => updateItem(index, { unitPrice: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <Label className="text-xs">Discount %</Label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={item.discount}
                    onChange={(e) => updateItem(index, { discount: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <Label className="text-xs">Tax %</Label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={item.taxRate}
                    onChange={(e) => updateItem(index, { taxRate: parseFloat(e.target.value) || 0 })}
                  />
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-destructive hover:text-destructive"
                onClick={() => removeItem(index)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
      <Button type="button" variant="outline" onClick={addItem}>
        <Plus className="mr-2 h-4 w-4" />
        Add Default Line Item
      </Button>
    </div>
  )
}

export default function QuoteTemplateBuilder() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEditing = !!id

  // Preview state management
  const { showPreview, togglePreview } = useDocumentPreview({
    storageKey: 'zorah:template-builder',
    defaultShowPreview: true,
  })

  const [formData, setFormData] = useState<CreateQuoteTemplateData>({
    name: '',
    description: '',
    applicableTo: 'BOTH',
    isDefault: false,
    pdfLayout: 'standard',
    branding: {
      primaryColor: '#1f8a4c',
      accentColor: null,
      fontFamily: DEFAULT_PDF_FONT,
      showPageNumbers: true,
      showCompanyAddress: true,
      showWebsite: true,
    },
    defaultTerms: 'Payment is due within 30 days of invoice date.',
    defaultNotes: '',
    defaultValidityDays: 30,
    defaultCurrency: 'ZAR',
    defaultTaxRate: 15,
    defaultDiscount: 0,
    defaultLineItems: [],
    paymentInstructions: '',
  })
  const [isActive, setIsActive] = useState(true)
  const [selectedBrandId, setSelectedBrandId] = useState<string | null>(null)
  const [showAssetPicker, setShowAssetPicker] = useState(false)

  const { data: template, isLoading: isLoadingTemplate } = useQuoteTemplate(id || '')
  const createTemplate = useCreateQuoteTemplate()
  const updateTemplate = useUpdateQuoteTemplate()
  const { data: brandsData } = useBrandIdentities()
  const { data: selectedBrand } = useBrandIdentity(selectedBrandId || '')
  const { data: tenant } = useTenant()

  const hasBrands = (brandsData?.brands?.length || 0) > 0

  useEffect(() => {
    if (template) {
      setFormData({
        name: template.name,
        description: template.description,
        applicableTo: template.applicableTo,
        isDefault: template.isDefault,
        pdfLayout: template.pdfLayout,
        branding: template.branding,
        defaultTerms: template.defaultTerms,
        defaultNotes: template.defaultNotes,
        defaultValidityDays: template.defaultValidityDays,
        defaultCurrency: template.defaultCurrency,
        defaultTaxRate: template.defaultTaxRate,
        defaultDiscount: template.defaultDiscount,
        defaultLineItems: template.defaultLineItems,
        paymentInstructions: template.paymentInstructions,
      })
      setIsActive(template.isActive)
    }
  }, [template])

  function updateFormData<K extends keyof CreateQuoteTemplateData>(key: K, value: CreateQuoteTemplateData[K]) {
    setFormData((prev) => ({ ...prev, [key]: value }))
  }

  function updateBranding<K extends keyof TemplateBranding>(key: K, value: TemplateBranding[K]) {
    setFormData((prev) => ({
      ...prev,
      branding: { ...prev.branding, [key]: value },
    }))
  }

  function handleBrandSelect(brandId: string | null) {
    setSelectedBrandId(brandId)
    if (!brandId) return

    const brand = brandsData?.brands?.find((b) => b.id === brandId)
    if (brand) {
      setFormData((prev) => ({
        ...prev,
        branding: {
          ...prev.branding,
          primaryColor: brand.colors.primary || prev.branding?.primaryColor,
          accentColor: brand.colors.accent || brand.colors.secondary || prev.branding?.accentColor,
          logo: brand.logos?.primary || prev.branding?.logo,
        },
      }))
    }
  }

  function handleAssetSelect(asset: BrandAsset) {
    updateBranding('logo', asset.fileUrl)
    setShowAssetPicker(false)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!formData.name.trim()) {
      toast.error('Template name is required')
      return
    }

    try {
      if (isEditing) {
        await updateTemplate.mutateAsync({ id: id!, data: { ...formData, isActive } })
        toast.success('Template updated')
      } else {
        await createTemplate.mutateAsync(formData)
        toast.success('Template created')
      }
      navigate('/billing?tab=templates')
    } catch {
      toast.error(isEditing ? 'Failed to update template' : 'Failed to create template')
    }
  }

  const isSubmitting = createTemplate.isPending || updateTemplate.isPending

  // Build preview data for the PDF preview
  const previewLineItems = useMemo(
    () =>
      (formData.defaultLineItems || []).map((item) => ({
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discount: item.discount,
      })),
    [formData.defaultLineItems]
  )

  // Preview panel component
  const previewPanelComponent = (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-medium">Preview</h3>
          <p className="text-xs text-muted-foreground">How your quote PDF will look</p>
        </div>
      </div>
      <QuotePDFPreview
        layout={formData.pdfLayout || 'standard'}
        branding={{
          logo: formData.branding?.logo || undefined,
          primaryColor: formData.branding?.primaryColor || undefined,
          accentColor: formData.branding?.accentColor || undefined,
          fontFamily: (formData.branding?.fontFamily as PDFFont) || DEFAULT_PDF_FONT,
          companyNameOverride: formData.branding?.companyNameOverride || undefined,
          headerText: formData.branding?.headerText || undefined,
          footerText: formData.branding?.footerText || undefined,
          showCompanyAddress: formData.branding?.showCompanyAddress,
          showWebsite: formData.branding?.showWebsite,
        }}
        content={{
          terms: formData.defaultTerms || undefined,
          notes: formData.defaultNotes || undefined,
          validityDays: formData.defaultValidityDays,
          currency: formData.defaultCurrency,
          taxRate: formData.defaultTaxRate,
          discount: formData.defaultDiscount,
          paymentInstructions: formData.paymentInstructions || undefined,
        }}
        lineItems={previewLineItems}
        tenant={{
          companyName: tenant?.companyName || tenant?.name,
          address: tenant?.physicalAddress,
          website: tenant?.website,
          logo: tenant?.branding?.logo,
        }}
      />
      <p className="text-xs text-muted-foreground text-center">
        {PDF_LAYOUTS.find((l) => l.value === formData.pdfLayout)?.label} layout
      </p>
    </div>
  )

  // Action buttons
  const actionButtons = (
    <>
      {isEditing && (
        <div className="flex items-center gap-2 mr-2">
          <Switch id="active" checked={isActive} onCheckedChange={setIsActive} />
          <Label htmlFor="active" className="text-sm">
            Active
          </Label>
        </div>
      )}
      <Button variant="outline" size="sm" onClick={() => navigate('/billing?tab=templates')} disabled={isSubmitting}>
        Cancel
      </Button>
      <Button size="sm" onClick={handleSubmit} disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-2 h-3.5 w-3.5" />}
        {isEditing ? 'Save Changes' : 'Create Template'}
      </Button>
    </>
  )

  if (isEditing && isLoadingTemplate) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <>
      <DocumentBuilderLayout
        documentType="template"
        title={isEditing ? 'Edit Template' : 'Create Template'}
        description={isEditing ? 'Update your quote template settings' : 'Create a reusable template for your quotes'}
        onBack={() => navigate('/billing?tab=templates')}
        actions={actionButtons}
        previewContent={previewPanelComponent}
        showPreview={showPreview}
        onTogglePreview={togglePreview}
        isSaving={isSubmitting}
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Information Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Settings className="h-4 w-4 text-muted-foreground" />
              Basic Information
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-xs">
                  Template Name *
                </Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => updateFormData('name', e.target.value)}
                  placeholder="e.g., Standard Quote, Enterprise Pricing"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="applicableTo" className="text-xs">
                  Applies To
                </Label>
                <Select
                  value={formData.applicableTo || 'BOTH'}
                  onValueChange={(value) => updateFormData('applicableTo', value as 'QUOTE' | 'INVOICE' | 'BOTH')}
                >
                  <SelectTrigger id="applicableTo">
                    <SelectValue placeholder="Select document types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BOTH">Quotes & Invoices</SelectItem>
                    <SelectItem value="QUOTE">Quotes Only</SelectItem>
                    <SelectItem value="INVOICE">Invoices Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description" className="text-xs">
                Description
              </Label>
              <Textarea
                id="description"
                value={formData.description || ''}
                onChange={(e) => updateFormData('description', e.target.value)}
                placeholder="Describe when to use this template"
                rows={2}
              />
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="default"
                checked={formData.isDefault}
                onCheckedChange={(checked) => updateFormData('isDefault', checked)}
              />
              <Label htmlFor="default" className="text-xs font-normal">
                Set as default template
              </Label>
            </div>
          </div>

          <div className="border-t" />

          {/* PDF Layout Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <LayoutTemplate className="h-4 w-4 text-muted-foreground" />
              PDF Layout
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {PDF_LAYOUTS.map((layout) => (
                <div
                  key={layout.value}
                  className={cn(
                    'cursor-pointer rounded-lg border-2 p-4 transition-all',
                    formData.pdfLayout === layout.value
                      ? 'border-primary bg-primary/5'
                      : 'border-muted hover:border-muted-foreground/50'
                  )}
                  onClick={() => updateFormData('pdfLayout', layout.value)}
                >
                  <p className="font-medium">{layout.label}</p>
                  <p className="text-xs text-muted-foreground">{layout.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t" />

          {/* Branding Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Palette className="h-4 w-4 text-muted-foreground" />
              Branding
            </div>

            {/* Brand Import */}
            {hasBrands ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Import from Brand</Label>
                  <BrandSelector
                    value={selectedBrandId}
                    onChange={handleBrandSelect}
                    placeholder="Select a brand to import colors & logo"
                  />
                  <p className="text-xs text-muted-foreground">
                    Selecting a brand will auto-fill colors and logo below
                  </p>
                </div>
                {selectedBrand && (
                  <BrandPreviewCard brand={selectedBrand} onEditBrand={() => navigate('/marketing?tab=brand-hub')} />
                )}
              </div>
            ) : (
              <div className="flex items-start gap-3 p-4 rounded-lg bg-muted/50">
                <AlertCircle className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium">No brands configured</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Create a brand in the Brand Hub to easily import colors and logos.
                  </p>
                  <Button
                    variant="link"
                    size="sm"
                    className="h-auto p-0 mt-2 text-xs"
                    onClick={() => navigate('/marketing?tab=brand-hub')}
                  >
                    Go to Brand Hub
                  </Button>
                </div>
              </div>
            )}

            <Separator />

            {/* Logo */}
            <div className="space-y-1.5">
              <Label className="text-xs">Logo</Label>
              <div className="flex items-center gap-3">
                {formData.branding?.logo ? (
                  <div className="h-12 w-24 rounded border bg-muted flex items-center justify-center overflow-hidden">
                    <img
                      src={formData.branding.logo}
                      alt="Logo preview"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="h-12 w-24 rounded border border-dashed bg-muted/50 flex items-center justify-center">
                    <Image className="h-5 w-5 text-muted-foreground" />
                  </div>
                )}
                <div className="flex flex-col gap-1">
                  <Button type="button" variant="outline" size="sm" onClick={() => setShowAssetPicker(true)}>
                    {formData.branding?.logo ? 'Change Logo' : 'Select Logo'}
                  </Button>
                  {formData.branding?.logo && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => updateBranding('logo', null)}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Logo will appear in the PDF header</p>
            </div>

            <Separator />

            {/* Colors */}
            <ColorPicker
              value={formData.branding?.primaryColor}
              onChange={(color) => updateBranding('primaryColor', color)}
              label="Primary Color"
            />

            <ColorPicker
              value={formData.branding?.accentColor}
              onChange={(color) => updateBranding('accentColor', color)}
              label="Accent Color"
            />

            <Separator />

            {/* Font */}
            <FontSelector
              value={(formData.branding?.fontFamily as PDFFont) || DEFAULT_PDF_FONT}
              onChange={(font) => updateBranding('fontFamily', font)}
              label="PDF Font"
            />
          </div>

          <div className="border-t" />

          {/* Text Customization Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Type className="h-4 w-4 text-muted-foreground" />
              Text Customization
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="companyNameOverride" className="text-xs">
                  Company Name Override
                </Label>
                <Input
                  id="companyNameOverride"
                  value={formData.branding?.companyNameOverride || ''}
                  onChange={(e) => updateBranding('companyNameOverride', e.target.value || null)}
                  placeholder="Leave empty to use organization name"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="headerText" className="text-xs">
                  Custom Header Text
                </Label>
                <Input
                  id="headerText"
                  value={formData.branding?.headerText || ''}
                  onChange={(e) => updateBranding('headerText', e.target.value || null)}
                  placeholder="Optional header text"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="footerText" className="text-xs">
                Custom Footer Text
              </Label>
              <Input
                id="footerText"
                value={formData.branding?.footerText || ''}
                onChange={(e) => updateBranding('footerText', e.target.value || null)}
                placeholder="e.g., Thank you for your business!"
              />
            </div>
          </div>

          <div className="border-t" />

          {/* Display Options Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <ToggleLeft className="h-4 w-4 text-muted-foreground" />
              Display Options
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex items-center gap-2">
                <Switch
                  id="showPageNumbers"
                  checked={formData.branding?.showPageNumbers !== false}
                  onCheckedChange={(checked) => updateBranding('showPageNumbers', checked)}
                />
                <Label htmlFor="showPageNumbers" className="text-xs font-normal">
                  Show page numbers
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="showCompanyAddress"
                  checked={formData.branding?.showCompanyAddress !== false}
                  onCheckedChange={(checked) => updateBranding('showCompanyAddress', checked)}
                />
                <Label htmlFor="showCompanyAddress" className="text-xs font-normal">
                  Show company address
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="showWebsite"
                  checked={formData.branding?.showWebsite !== false}
                  onCheckedChange={(checked) => updateBranding('showWebsite', checked)}
                />
                <Label htmlFor="showWebsite" className="text-xs font-normal">
                  Show website
                </Label>
              </div>
            </div>
          </div>

          <div className="border-t" />

          {/* Default Content Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <FileText className="h-4 w-4 text-muted-foreground" />
              Default Content
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="terms" className="text-xs">
                Default Terms & Conditions
              </Label>
              <Textarea
                id="terms"
                value={formData.defaultTerms || ''}
                onChange={(e) => updateFormData('defaultTerms', e.target.value)}
                placeholder="Enter default terms and conditions"
                rows={4}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="notes" className="text-xs">
                  Default Notes
                </Label>
                <Textarea
                  id="notes"
                  value={formData.defaultNotes || ''}
                  onChange={(e) => updateFormData('defaultNotes', e.target.value)}
                  placeholder="Enter default notes"
                  rows={3}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="paymentInstructions" className="text-xs">
                  Payment Instructions
                </Label>
                <Textarea
                  id="paymentInstructions"
                  value={formData.paymentInstructions || ''}
                  onChange={(e) => updateFormData('paymentInstructions', e.target.value)}
                  placeholder="Bank details, payment methods, etc."
                  rows={3}
                />
              </div>
            </div>

            <Separator />

            <div className="space-y-1.5">
              <Label className="text-xs">Default Line Items</Label>
              <p className="text-xs text-muted-foreground">
                These items will be automatically added to new quotes using this template
              </p>
              <LineItemEditor
                items={formData.defaultLineItems || []}
                onChange={(items) => updateFormData('defaultLineItems', items)}
              />
            </div>
          </div>

          <div className="border-t" />

          {/* Financial Defaults Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <DollarSign className="h-4 w-4 text-muted-foreground" />
              Financial Defaults
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="currency" className="text-xs">
                  Default Currency
                </Label>
                <Select
                  value={formData.defaultCurrency}
                  onValueChange={(value) => updateFormData('defaultCurrency', value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {currencies.map((currency) => (
                      <SelectItem key={currency.value} value={currency.value}>
                        {currency.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="validityDays" className="text-xs">
                  Quote Validity (Days)
                </Label>
                <Input
                  id="validityDays"
                  type="number"
                  min="1"
                  max="365"
                  value={formData.defaultValidityDays}
                  onChange={(e) => updateFormData('defaultValidityDays', parseInt(e.target.value) || 30)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="taxRate" className="text-xs">
                  Default Tax Rate (%)
                </Label>
                <Input
                  id="taxRate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={formData.defaultTaxRate}
                  onChange={(e) => updateFormData('defaultTaxRate', parseFloat(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="discount" className="text-xs">
                  Default Discount (%)
                </Label>
                <Input
                  id="discount"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={formData.defaultDiscount}
                  onChange={(e) => updateFormData('defaultDiscount', parseFloat(e.target.value) || 0)}
                />
              </div>
            </div>
          </div>
        </form>
      </DocumentBuilderLayout>

      <BrandAssetPicker
        open={showAssetPicker}
        onOpenChange={setShowAssetPicker}
        onSelect={handleAssetSelect}
        selectedAssetId={undefined}
        filterTypes={['logo', 'image']}
      />
    </>
  )
}
