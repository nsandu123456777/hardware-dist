/**
 * Invoice Builder
 *
 * Enhanced invoice creation/editing page featuring a split-screen layout
 * with live PDF and web preview. Supports automotive line items and
 * full client/billing integration.
 *
 * @module pages/invoices/InvoiceBuilder
 */

import { useState, useEffect, useMemo, useCallback } from 'react'
import { useNavigate, useParams, useSearchParams, useLocation } from 'react-router-dom'
import { Save, Loader2, Calendar } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { DatePicker } from '@/components/ui/date-picker'
import {
  useInvoice,
  useCreateInvoice,
  useUpdateInvoice,
  useContacts,
  useTenantBillingSettings,
  useTenant,
  useQuoteTemplates,
  useTenantDefaultTemplates,
} from '@/hooks/api'
import type { QuoteTemplate } from '@/hooks/api/useQuoteTemplates'
import type { CreateInvoiceLineItem, Invoice, InvoiceType } from '@/types/api'
import { useQuoteLineItems } from '@/hooks/useQuoteLineItems'
import { useQuoteCalculations } from '@/hooks/useQuoteCalculations'
import { useBranchAccess } from '@/hooks/useBranchAccess'
import { useDocumentPreview } from '@/hooks/useDocumentPreview'
import { InvoiceClientSection, AutomotiveLineItemsEditor, InvoiceNotesFields } from '@/components/invoices'
import {
  DocumentBuilderLayout,
  DocumentPreviewPanel,
  LineItemsWithSummary,
  TemplateSelector,
} from '@/components/documents'
import type { DocumentPreviewData, DocumentBranding, PreviewTenantData, PDFLayout } from '@/components/documents'

export default function InvoiceBuilder() {
  const navigate = useNavigate()
  const location = useLocation()
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const isEditing = Boolean(id)
  const duplicateFrom = location.state?.duplicateFrom as Invoice | undefined
  const { primaryBranchId } = useBranchAccess()

  // URL params (quoteId can be used for future quote-to-invoice conversion flow)
  const urlContactId = searchParams.get('contactId')

  // Preview state management
  const { showPreview, togglePreview, activeTab, setActiveTab } = useDocumentPreview({
    storageKey: 'zorah:invoice-builder',
    defaultShowPreview: true,
  })

  // Form state
  const [selectedContactId, setSelectedContactId] = useState(urlContactId || '')
  const [billingName, setBillingName] = useState('')
  const [billingEmail, setBillingEmail] = useState('')
  const [billingAddress, setBillingAddress] = useState('')
  const [dueDate, setDueDate] = useState<string>(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  )
  const [notes, setNotes] = useState('')
  const [terms, setTerms] = useState('')
  const [paymentInstructions, setPaymentInstructions] = useState('')

  // Contact search
  const [contactSearchOpen, setContactSearchOpen] = useState(false)

  // Template state
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null)

  // API hooks
  const { data: billingSettings } = useTenantBillingSettings()
  const { data: existingInvoice, isLoading: invoiceLoading } = useInvoice(id || '')
  const { data: contactsData } = useContacts({ limit: 100 })
  const { data: tenant } = useTenant()
  // Fetch templates applicable to invoices
  const { data: templatesData, isLoading: templatesLoading } = useQuoteTemplates({
    isActive: true,
    applicableTo: 'INVOICE',
    limit: 50,
  })
  const { data: tenantDefaults } = useTenantDefaultTemplates()

  const contacts = useMemo(() => contactsData?.data || [], [contactsData?.data])
  const templates = useMemo(() => templatesData?.templates || [], [templatesData?.templates])

  // Line items management hook
  const { lineItems, setLineItems, addLineItem, updateLineItem, removeLineItem } = useQuoteLineItems([])

  // All contacts available
  const filteredContacts = useMemo(() => {
    return contacts
  }, [contacts])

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
      if (template.paymentInstructions) setPaymentInstructions(template.paymentInstructions)
      if (template.defaultValidityDays) {
        const newDueDate = new Date(Date.now() + template.defaultValidityDays * 24 * 60 * 60 * 1000)
        setDueDate(newDueDate.toISOString().split('T')[0])
      }
      if (template.defaultLineItems && template.defaultLineItems.length > 0) {
        setLineItems(
          template.defaultLineItems.map((item, index) => ({
            id: `template-${index}-${Date.now()}`,
            productId: item.productId || undefined,
            productName: item.description,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discount: item.discount || 0,
            taxRate: item.taxRate !== undefined ? item.taxRate : template.defaultTaxRate || 15,
          }))
        )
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

  const createInvoiceMutation = useCreateInvoice()
  const updateInvoiceMutation = useUpdateInvoice()

  // Default tax rate from settings
  const defaultTaxRate = 15

  // Use centralized calculation hook
  const { subtotal, taxAmount, total, calculateLineTotal } = useQuoteCalculations(lineItems)

  // Calculate total discount amount from line items
  const discountAmount = useMemo(() => {
    return lineItems.reduce((sum, item) => {
      const lineSubtotal = item.quantity * item.unitPrice
      return sum + lineSubtotal * (item.discount / 100)
    }, 0)
  }, [lineItems])

  // Auto-detect invoice type based on line items
  const detectedType = useMemo((): InvoiceType | undefined => {
    const hasVehicle = lineItems.some((item) => item.itemType === 'vehicle')
    const hasServiceOrPart = lineItems.some((item) => item.itemType === 'service' || item.itemType === 'part')

    if (hasVehicle) return 'vehicle_sale'
    if (hasServiceOrPart) return 'service'
    if (lineItems.length > 0) return 'general'
    return undefined
  }, [lineItems])

  // Populate form from existing invoice when editing
  useEffect(() => {
    if (isEditing && existingInvoice) {
      setSelectedContactId(existingInvoice.contactId || '')
      setBillingName(existingInvoice.billingName)
      setBillingEmail(existingInvoice.billingEmail)
      setBillingAddress(existingInvoice.billingAddress || '')
      setDueDate(existingInvoice.dueDate.split('T')[0])
      setNotes(existingInvoice.notes || '')
      setTerms(existingInvoice.terms || '')
      setPaymentInstructions(existingInvoice.paymentInstructions || '')
      setLineItems(
        existingInvoice.lineItems.map((item) => ({
          id: crypto.randomUUID(),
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
        }))
      )
    }
  }, [isEditing, existingInvoice, setLineItems])

  // Populate form from duplicate invoice (excluding id, invoiceNumber, dates)
  useEffect(() => {
    if (duplicateFrom && !isEditing) {
      setSelectedContactId(duplicateFrom.contactId || '')
      setBillingName(duplicateFrom.billingName)
      setBillingEmail(duplicateFrom.billingEmail)
      setBillingAddress(duplicateFrom.billingAddress || '')
      // Set new due date (30 days from now)
      setDueDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0])
      setNotes(duplicateFrom.notes || '')
      setTerms(duplicateFrom.terms || '')
      setPaymentInstructions(duplicateFrom.paymentInstructions || '')
      setLineItems(
        duplicateFrom.lineItems.map((item) => ({
          id: crypto.randomUUID(),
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
        }))
      )
    }
  }, [duplicateFrom, isEditing, setLineItems])

  // Apply defaults from billing settings (lower priority than templates)
  useEffect(() => {
    if (billingSettings && !isEditing && !selectedTemplateId) {
      if (billingSettings.defaultPaymentInstructions) {
        setPaymentInstructions(billingSettings.defaultPaymentInstructions)
      }
      if (billingSettings.defaultInvoiceNotes) {
        setNotes(billingSettings.defaultInvoiceNotes)
      }
      if (billingSettings.defaultPaymentTermsDays) {
        const due = new Date()
        due.setDate(due.getDate() + billingSettings.defaultPaymentTermsDays)
        setDueDate(due.toISOString().split('T')[0])
      }
    }
  }, [billingSettings, isEditing, selectedTemplateId])

  // Auto-apply default template for new invoices
  // Priority: 1) Tenant's invoice default, 2) Template with isDefault flag (legacy)
  useEffect(() => {
    if (!isEditing && !duplicateFrom && !selectedTemplateId && templates.length > 0) {
      // First check tenant-level default for invoices
      if (tenantDefaults?.invoiceDefault) {
        applyTemplate(tenantDefaults.invoiceDefault)
        return
      }
      // Fall back to legacy isDefault flag
      const defaultTemplate = templates.find((t) => t.isDefault)
      if (defaultTemplate) {
        applyTemplate(defaultTemplate)
      }
    }
  }, [isEditing, duplicateFrom, selectedTemplateId, templates, tenantDefaults, applyTemplate])

  // Auto-populate billing info when contact changes
  useEffect(() => {
    if (!isEditing) {
      const contact = contacts.find((c) => c.id === selectedContactId)

      if (contact) {
        setBillingName(`${contact.firstName} ${contact.lastName}`)
        setBillingEmail(contact.email || '')
        const address = [
          contact.addressLine1,
          contact.addressLine2,
          contact.city,
          contact.state,
          contact.postalCode,
          contact.country,
        ]
          .filter(Boolean)
          .join(', ')
        setBillingAddress(address)
      }
    }
  }, [selectedContactId, contacts, isEditing])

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
      documentNumber: isEditing ? existingInvoice?.invoiceNumber : undefined,
      dueDate,
      client: billingName
        ? {
            name: billingName || undefined,
            email: billingEmail || undefined,
            address: billingAddress || undefined,
          }
        : undefined,
      lineItems: previewLineItems,
      subtotal,
      taxAmount,
      discountAmount,
      total,
      notes,
      terms,
      paymentInstructions,
      currency: 'ZAR',
    }
  }, [
    lineItems,
    dueDate,
    billingName,
    billingEmail,
    billingAddress,
    subtotal,
    taxAmount,
    discountAmount,
    total,
    notes,
    terms,
    paymentInstructions,
    isEditing,
    existingInvoice,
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

  const handleSave = useCallback(async () => {
    if (lineItems.length === 0) {
      toast.error('Please add at least one line item')
      return
    }

    if (!billingName || !billingEmail) {
      toast.error('Please fill in billing name and email')
      return
    }

    const lineItemsData: CreateInvoiceLineItem[] = lineItems.map((item, index) => ({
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

    const data = {
      contactId: selectedContactId || undefined,
      billingName,
      billingEmail,
      billingAddress: billingAddress || undefined,
      dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
      notes: notes || undefined,
      terms: terms || undefined,
      paymentInstructions: paymentInstructions || undefined,
      lineItems: lineItemsData,
      // Automotive extensions - auto-populated
      type: detectedType,
      branchId: primaryBranchId || undefined,
    }

    try {
      if (isEditing && id) {
        await updateInvoiceMutation.mutateAsync({ id, data })
        toast.success('Invoice updated')
        navigate(`/billing/invoices/${id}`)
      } else {
        const created = await createInvoiceMutation.mutateAsync(data)
        toast.success('Invoice created')
        navigate(`/billing/invoices/${created.id}`)
      }
    } catch {
      // Error handled by mutation
    }
  }, [
    lineItems,
    billingName,
    billingEmail,
    billingAddress,
    dueDate,
    notes,
    terms,
    paymentInstructions,
    selectedContactId,
    detectedType,
    primaryBranchId,
    isEditing,
    id,
    createInvoiceMutation,
    updateInvoiceMutation,
    navigate,
  ])

  const isSaving = createInvoiceMutation.isPending || updateInvoiceMutation.isPending

  // Get PDF layout from template
  const pdfLayout: PDFLayout = selectedTemplate?.pdfLayout || 'standard'

  if (invoiceLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  // Only allow editing draft invoices
  if (isEditing && existingInvoice && existingInvoice.status !== 'draft') {
    return (
      <div className="flex h-96 flex-col items-center justify-center">
        <p className="text-lg font-medium">Cannot edit finalized invoice</p>
        <p className="mt-2 text-muted-foreground">Only draft invoices can be edited</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate(`/billing/invoices/${id}`)}>
          View Invoice
        </Button>
      </div>
    )
  }

  // Action buttons
  const actionButtons = (
    <>
      <Button variant="outline" size="sm" onClick={() => navigate('/billing?tab=invoices')} disabled={isSaving}>
        Cancel
      </Button>
      <Button size="sm" onClick={handleSave} disabled={isSaving}>
        {isSaving && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
        <Save className="mr-2 h-3.5 w-3.5" />
        {isEditing ? 'Save Changes' : 'Create Invoice'}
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
      documentType="invoice"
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
      documentType="invoice"
      title={isEditing ? 'Edit Invoice' : duplicateFrom ? 'Duplicate Invoice' : 'Create Invoice'}
      description={isEditing ? 'Update invoice details and line items' : 'Build a new invoice for your client'}
      onBack={() => navigate('/billing?tab=invoices')}
      actions={actionButtons}
      templateSelector={templateSelectorComponent}
      previewContent={previewPanelComponent}
      showPreview={showPreview}
      onTogglePreview={togglePreview}
      isSaving={isSaving}
    >
      <div className="space-y-6">
        {/* Client Selection */}
        <InvoiceClientSection
          selectedContactId={selectedContactId}
          billingName={billingName}
          billingEmail={billingEmail}
          billingAddress={billingAddress}
          contacts={contacts}
          filteredContacts={filteredContacts}
          contactSearchOpen={contactSearchOpen}
          setSelectedContactId={setSelectedContactId}
          setBillingName={setBillingName}
          setBillingEmail={setBillingEmail}
          setBillingAddress={setBillingAddress}
          setContactSearchOpen={setContactSearchOpen}
        />

        <div className="border-t" />

        {/* Invoice Settings */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            Settings
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dueDate" className="text-xs">
              Due Date
            </Label>
            <DatePicker
              id="dueDate"
              value={dueDate}
              onChange={(date) => setDueDate(date || '')}
              placeholder="Select due date"
            />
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
          additionalContent={
            <InvoiceNotesFields
              notes={notes}
              paymentInstructions={paymentInstructions}
              terms={terms}
              setNotes={setNotes}
              setPaymentInstructions={setPaymentInstructions}
              setTerms={setTerms}
            />
          }
        >
          <AutomotiveLineItemsEditor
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
