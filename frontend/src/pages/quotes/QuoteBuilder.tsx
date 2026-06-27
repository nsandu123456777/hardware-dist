/**
 * Quote Builder
 *
 * Enhanced quote creation/editing page featuring a split-screen layout
 * with live PDF and web preview. Supports templates, automotive line items,
 * and full client/deal integration.
 *
 * @module pages/quotes/QuoteBuilder
 */

import { useState, useEffect, useMemo, useCallback } from 'react'
import { useNavigate, useParams, useSearchParams, useLocation, Link } from 'react-router-dom'
import { Save, Send, Loader2, AlertCircle, Calendar } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DatePicker } from '@/components/ui/date-picker'
import {
  useQuote,
  useCreateQuote,
  useUpdateQuote,
  useQuoteTemplates,
  useTenantDefaultTemplates,
  useDeal,
  useTenant,
} from '@/hooks/api'
import type { QuoteTemplate } from '@/hooks/api/useQuoteTemplates'
import type { Quote, CreateQuoteLineItem, InvoiceType } from '@/types/api'
import { QuoteClientSection, QuoteNotesTerms, AutomotiveQuoteLineItemsEditor } from '@/components/quotes'
import {
  DocumentBuilderLayout,
  DocumentPreviewPanel,
  TemplateSelector,
  LineItemsWithSummary,
} from '@/components/documents'
import type { DocumentPreviewData, DocumentBranding, PreviewTenantData, PDFLayout } from '@/components/documents'
import { useBranchAccess } from '@/hooks/useBranchAccess'
import { useQuoteCalculations } from '@/hooks/useQuoteCalculations'
import { useQuoteLineItems, type LineItemState } from '@/hooks/useQuoteLineItems'
import { useQuoteClient } from '@/hooks/useQuoteClient'
import { useDocumentPreview } from '@/hooks/useDocumentPreview'

// Convert Quote to form state for editing/duplicating
function quoteToFormState(quote: Quote): {
  contactId: string
  dealId: string
  validUntil: string
  notes: string
  terms: string
  lineItems: LineItemState[]
} {
  return {
    contactId: quote.contact?.id || '',
    dealId: quote.deal?.id || '',
    validUntil: quote.validUntil ? quote.validUntil.split('T')[0] : '',
    notes: quote.notes || '',
    terms: quote.terms || '',
    lineItems: quote.lineItems.map((item, index) => ({
      id: `line-${index}-${Date.now()}`,
      productId: item.productId || undefined,
      productName: item.product?.name || item.description,
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discount: item.discount,
      taxRate: item.taxRate,
      // Automotive extensions
      itemType: item.itemType,
      partId: item.partId || undefined,
      sourceBranchId: item.sourceBranchId || undefined,
      fulfillmentStatus: item.fulfillmentStatus || undefined,
      laborHours: item.laborHours || undefined,
      laborRate: item.laborRate || undefined,
    })),
  }
}

export default function QuoteBuilder() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const isEditing = Boolean(id)
  const { primaryBranchId } = useBranchAccess()

  // Get duplicate data from navigation state (when duplicating from QuoteDetail)
  const duplicateFrom = (location.state as { duplicateFrom?: Quote })?.duplicateFrom

  // Get dealId from URL params (when creating from DealDetail)
  const urlDealId = searchParams.get('dealId')

  // Preview state management
  const { showPreview, togglePreview, activeTab, setActiveTab } = useDocumentPreview({
    storageKey: 'zorah:quote-builder',
    defaultShowPreview: true,
  })

  // Template state
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null)

  // Client selection hook
  const {
    contactId: selectedContact,
    dealId: selectedDeal,
    contactData: selectedContactData,
    handleContactChange,
    handleDealChange,
    setContactId: setSelectedContact,
    setDealId: setSelectedDeal,
  } = useQuoteClient({ initialDealId: urlDealId || '' })

  // Form state
  const [validUntil, setValidUntil] = useState<string>(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  )
  const [notes, setNotes] = useState<string>('')
  const [terms, setTerms] = useState<string>(
    'Payment due within 30 days of invoice date. All prices are in South African Rand (ZAR) and exclude VAT unless otherwise stated.'
  )
  const [defaultTaxRate, setDefaultTaxRate] = useState(15)

  // API hooks for data - filter templates applicable to quotes
  const { data: templatesData, isLoading: templatesLoading } = useQuoteTemplates({
    isActive: true,
    applicableTo: 'QUOTE',
    limit: 50,
  })
  const { data: tenantDefaults } = useTenantDefaultTemplates()
  const { data: tenant } = useTenant()

  // Fetch deal data when creating from a deal (for auto-populating client info)
  const { data: dealFromUrl } = useDeal(urlDealId || '')

  // Extract data arrays from paginated responses
  const templates = useMemo(() => templatesData?.templates || [], [templatesData?.templates])

  // Line items management hook
  const { lineItems, setLineItems, addLineItem, updateLineItem, removeLineItem } = useQuoteLineItems([])

  // Fetch existing quote if editing
  const { data: existingQuote, isLoading: quoteLoading, error: quoteError } = useQuote(id || '')

  // Mutations
  const createQuoteMutation = useCreateQuote()
  const updateQuoteMutation = useUpdateQuote()

  // Get selected template
  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) || null,
    [templates, selectedTemplateId]
  )

  // Apply template handler
  const applyTemplate = useCallback(
    (template: QuoteTemplate) => {
      setSelectedTemplateId(template.id)

      // Apply template defaults
      if (template.defaultTerms) setTerms(template.defaultTerms)
      if (template.defaultNotes) setNotes(template.defaultNotes)
      if (template.defaultValidityDays) {
        const newValidUntil = new Date(Date.now() + template.defaultValidityDays * 24 * 60 * 60 * 1000)
        setValidUntil(newValidUntil.toISOString().split('T')[0])
      }
      if (template.defaultTaxRate !== undefined) {
        setDefaultTaxRate(template.defaultTaxRate)
      }
      if (template.defaultLineItems && template.defaultLineItems.length > 0) {
        const templateLineItems: LineItemState[] = template.defaultLineItems.map((item, index) => ({
          id: `template-${index}-${Date.now()}`,
          productId: item.productId || undefined,
          productName: item.description,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discount: item.discount || 0,
          taxRate: item.taxRate !== undefined ? item.taxRate : template.defaultTaxRate || 15,
        }))
        setLineItems(templateLineItems)
      }

      toast.success(`Template "${template.name}" applied`)
    },
    [setLineItems]
  )

  // Clear template handler
  const clearTemplate = useCallback(() => {
    setSelectedTemplateId(null)
    toast.info('Template cleared')
  }, [])

  // Populate form from existing quote when editing
  useEffect(() => {
    if (isEditing && existingQuote) {
      const formState = quoteToFormState(existingQuote)
      setSelectedContact(formState.contactId)
      setSelectedDeal(formState.dealId)
      setValidUntil(formState.validUntil || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0])
      setNotes(formState.notes)
      setTerms(formState.terms)
      setLineItems(formState.lineItems)
      // Set template if the quote was created from one
      if (existingQuote.templateId) {
        setSelectedTemplateId(existingQuote.templateId)
      }
    }
  }, [isEditing, existingQuote, setSelectedContact, setSelectedDeal, setLineItems])

  // Populate form from duplicate data
  useEffect(() => {
    if (!isEditing && duplicateFrom) {
      const formState = quoteToFormState(duplicateFrom)
      setSelectedContact(formState.contactId)
      setSelectedDeal(formState.dealId)
      setValidUntil(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]) // Reset validity
      setNotes(formState.notes)
      setTerms(formState.terms)
      setLineItems(formState.lineItems)
    }
  }, [isEditing, duplicateFrom, setSelectedContact, setSelectedDeal, setLineItems])

  // Auto-populate client info from deal
  useEffect(() => {
    if (!isEditing && !duplicateFrom && urlDealId && dealFromUrl) {
      if (dealFromUrl.contactId) {
        setSelectedContact(dealFromUrl.contactId)
      }
    }
  }, [isEditing, duplicateFrom, urlDealId, dealFromUrl, setSelectedContact])

  // Auto-apply default template for new quotes
  // Priority: 1) Tenant's quote default, 2) Template with isDefault flag (legacy)
  useEffect(() => {
    if (!isEditing && !duplicateFrom && !selectedTemplateId && templates.length > 0) {
      // First check tenant-level default for quotes
      if (tenantDefaults?.quoteDefault) {
        applyTemplate(tenantDefaults.quoteDefault)
        return
      }
      // Fall back to legacy isDefault flag
      const defaultTemplate = templates.find((t) => t.isDefault)
      if (defaultTemplate) {
        applyTemplate(defaultTemplate)
      }
    }
  }, [isEditing, duplicateFrom, selectedTemplateId, templates, tenantDefaults, applyTemplate])

  // Use centralized calculation hook
  const { subtotal, taxAmount, total, calculateLineTotal } = useQuoteCalculations(lineItems)

  // Calculate total discount amount from line items
  const discountAmount = useMemo(() => {
    return lineItems.reduce((sum, item) => {
      const lineSubtotal = item.quantity * item.unitPrice
      return sum + lineSubtotal * (item.discount / 100)
    }, 0)
  }, [lineItems])

  // Auto-detect quote type based on line items
  const detectedType = useMemo((): InvoiceType | undefined => {
    const hasVehicle = lineItems.some((item) => item.itemType === 'vehicle')
    const hasServiceOrPart = lineItems.some((item) => item.itemType === 'service' || item.itemType === 'part')

    if (hasVehicle) return 'vehicle_sale'
    if (hasServiceOrPart) return 'service'
    if (lineItems.length > 0) return 'general'
    return undefined
  }, [lineItems])

  // Build preview data from form state
  const previewData: DocumentPreviewData = useMemo(() => {
    const previewLineItems = lineItems.map((item) => ({
      description: item.description || item.productName || 'Item',
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discount: item.discount,
      taxRate: item.taxRate,
    }))

    return {
      documentNumber: isEditing ? existingQuote?.quoteNumber : undefined,
      validUntil,
      client: selectedContactData
        ? {
            name: `${selectedContactData.firstName || ''} ${selectedContactData.lastName || ''}`.trim() || undefined,
            email: selectedContactData.email || undefined,
            company: selectedContactData.company?.name || undefined,
          }
        : undefined,
      lineItems: previewLineItems,
      subtotal,
      taxAmount,
      discountAmount,
      total,
      notes,
      terms,
      currency: 'ZAR',
    }
  }, [
    lineItems,
    validUntil,
    selectedContactData,
    subtotal,
    taxAmount,
    discountAmount,
    total,
    notes,
    terms,
    isEditing,
    existingQuote,
  ])

  // Build branding from template or tenant
  const previewBranding: DocumentBranding = useMemo(() => {
    if (selectedTemplate?.branding) {
      return {
        logo: selectedTemplate.branding.logo,
        primaryColor: selectedTemplate.branding.primaryColor,
        accentColor: selectedTemplate.branding.accentColor,
        fontFamily: selectedTemplate.branding.fontFamily,
        headerText: selectedTemplate.branding.headerText,
        footerText: selectedTemplate.branding.footerText,
        companyNameOverride: selectedTemplate.branding.companyNameOverride,
        showPageNumbers: selectedTemplate.branding.showPageNumbers,
        showCompanyAddress: selectedTemplate.branding.showCompanyAddress,
        showWebsite: selectedTemplate.branding.showWebsite,
      }
    }

    // Fall back to tenant branding
    if (tenant?.branding) {
      return {
        logo: tenant.branding.logo,
        primaryColor: tenant.branding.primaryColor,
        accentColor: tenant.branding.accentColor,
      }
    }

    return {}
  }, [selectedTemplate, tenant])

  // Build tenant data for preview
  const previewTenant: PreviewTenantData = useMemo(() => {
    if (!tenant) return {}
    return {
      companyName: tenant.companyName || tenant.name,
      address: tenant.physicalAddress || undefined,
      website: tenant.website || undefined,
      logo: tenant.branding?.logo || undefined,
      phone: tenant.phone || undefined,
      email: tenant.supportEmail || undefined,
    }
  }, [tenant])

  // Get PDF layout from template
  const pdfLayout: PDFLayout = selectedTemplate?.pdfLayout || 'standard'

  const handleSave = async (sendAfterSave: boolean = false) => {
    // Validation
    if (lineItems.length === 0) {
      toast.error('Please add at least one line item')
      return
    }

    // Build payload matching CreateQuoteData/UpdateQuoteData
    const lineItemsPayload: CreateQuoteLineItem[] = lineItems.map((item, index) => ({
      productId: item.productId,
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discount: item.discount,
      taxRate: item.taxRate,
      sortOrder: index,
      variableValues: item.variableValues || null,
      // Automotive extensions
      itemType: item.itemType,
      partId: item.partId,
      sourceBranchId: item.sourceBranchId,
      fulfillmentStatus: item.fulfillmentStatus,
      laborHours: item.laborHours,
      laborRate: item.laborRate,
    }))

    const payload = {
      contactId: selectedContact || undefined,
      dealId: selectedDeal || undefined,
      templateId: selectedTemplateId || undefined,
      validUntil: validUntil ? new Date(validUntil).toISOString() : undefined,
      notes: notes || undefined,
      terms: terms || undefined,
      currency: 'ZAR',
      lineItems: lineItemsPayload,
      // Automotive extensions - auto-populated
      type: detectedType,
      branchId: primaryBranchId || undefined,
    }

    try {
      let savedQuote: Quote

      if (isEditing) {
        savedQuote = await updateQuoteMutation.mutateAsync({ id: id!, data: payload })
        toast.success('Quote updated')
      } else {
        savedQuote = await createQuoteMutation.mutateAsync(payload)
        toast.success('Quote created')
      }

      if (sendAfterSave) {
        // Navigate to detail where they can send
        navigate(`/billing/quotes/${savedQuote.id}`)
      } else {
        navigate(`/billing/quotes/${savedQuote.id}`)
      }
    } catch {
      toast.error(isEditing ? 'Failed to update quote' : 'Failed to create quote')
    }
  }

  const isLoading = templatesLoading
  const isSaving = createQuoteMutation.isPending || updateQuoteMutation.isPending

  // Show loading state when editing and fetching quote
  if (isEditing && quoteLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  // Show error state if quote fetch failed
  if (isEditing && quoteError) {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-center">
        <AlertCircle className="h-12 w-12 text-destructive mb-4" />
        <h3 className="text-lg font-medium">Quote not found</h3>
        <p className="text-muted-foreground mt-2">The quote you&apos;re trying to edit doesn&apos;t exist.</p>
        <Button variant="outline" className="mt-4" asChild>
          <Link to="/billing?tab=quotes">Back to Quotes</Link>
        </Button>
      </div>
    )
  }

  // Action buttons
  const actionButtons = (
    <>
      <Button variant="outline" size="sm" onClick={() => navigate('/billing?tab=quotes')} disabled={isSaving}>
        Cancel
      </Button>
      <Button variant="outline" size="sm" onClick={() => handleSave(false)} disabled={isSaving}>
        {isSaving && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
        <Save className="mr-2 h-3.5 w-3.5" />
        Save Draft
      </Button>
      <Button size="sm" onClick={() => handleSave(true)} disabled={isSaving}>
        {isSaving && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
        <Send className="mr-2 h-3.5 w-3.5" />
        Save & Review
      </Button>
    </>
  )

  // Template selector component
  const templateSelectorComponent =
    !isEditing && templates.length > 0 ? (
      <TemplateSelector
        templates={templates}
        selectedTemplateId={selectedTemplateId}
        isLoading={templatesLoading}
        onSelectTemplate={applyTemplate}
        onClearTemplate={clearTemplate}
        variant="dropdown"
      />
    ) : undefined

  // Preview panel component
  const previewPanelComponent = (
    <DocumentPreviewPanel
      documentType="quote"
      previewData={previewData}
      layout={pdfLayout}
      branding={previewBranding}
      tenant={previewTenant}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onHidePreview={togglePreview}
    />
  )

  return (
    <DocumentBuilderLayout
      documentType="quote"
      title={isEditing ? 'Edit Quote' : duplicateFrom ? 'Duplicate Quote' : 'Create Quote'}
      description={isEditing ? 'Update quote details and line items' : 'Build a new quote for your client'}
      onBack={() => navigate('/billing?tab=quotes')}
      actions={actionButtons}
      templateSelector={templateSelectorComponent}
      previewContent={previewPanelComponent}
      showPreview={showPreview}
      onTogglePreview={togglePreview}
      isSaving={isSaving}
    >
      <div className="space-y-6">
        {/* Client Details */}
        <QuoteClientSection
          selectedContact={selectedContact}
          selectedDeal={selectedDeal}
          selectedContactData={selectedContactData}
          handleContactChange={handleContactChange}
          handleDealChange={handleDealChange}
          isLoading={isLoading}
        />

        <div className="border-t" />

        {/* Quote Settings */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            Settings
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Valid Until</Label>
              <DatePicker value={validUntil} onChange={(date) => setValidUntil(date || '')} placeholder="Select date" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Default Tax Rate (%)</Label>
              <Input
                type="number"
                min="0"
                max="100"
                value={defaultTaxRate}
                onChange={(e) => setDefaultTaxRate(parseFloat(e.target.value) || 0)}
              />
              <p className="text-xs text-muted-foreground">
                Applied to new line items. Each item can have its own rate.
              </p>
            </div>
          </div>
        </div>

        <div className="border-t" />

        {/* Line Items with Summary */}
        <LineItemsWithSummary
          subtotal={subtotal}
          taxAmount={taxAmount}
          discountAmount={discountAmount}
          total={total}
          currency="ZAR"
          taxRate={defaultTaxRate}
          additionalContent={<QuoteNotesTerms notes={notes} setNotes={setNotes} terms={terms} setTerms={setTerms} />}
        >
          <AutomotiveQuoteLineItemsEditor
            lineItems={lineItems}
            updateLineItem={updateLineItem}
            removeLineItem={removeLineItem}
            addLineItem={addLineItem}
            calculateLineTotal={calculateLineTotal}
            defaultTaxRate={defaultTaxRate}
          />
        </LineItemsWithSummary>
      </div>
    </DocumentBuilderLayout>
  )
}
