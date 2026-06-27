import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Plus, Search, MoreHorizontal, Edit, Trash2, Copy, Loader2, CheckCircle, LayoutTemplate } from 'lucide-react'
import { QuotePDFPreview } from '@/components/quotes/QuotePDFPreview'
import { PDF_LAYOUT_CONFIG } from '@/components/quotes/types'
import { useSearch } from '@/hooks/useSearch'
import { cn } from '@/utils/cn'
import { formatDate } from '@/utils/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Badge } from '@/components/ui/badge'
import type { QuoteBranding, QuoteContent, PreviewLineItem } from '@/components/quotes/types'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  useQuoteTemplates,
  useDeleteQuoteTemplate,
  useDuplicateQuoteTemplate,
  useTenantDefaultTemplates,
  useSetTenantQuoteDefault,
  useSetTenantInvoiceDefault,
  type QuoteTemplate,
} from '@/hooks/api/useQuoteTemplates'
import { FileText, Receipt } from 'lucide-react'

const DEFAULT_PREVIEW_ITEMS: PreviewLineItem[] = [
  { description: 'Vehicle Price', quantity: 1, unitPrice: 450000 },
  { description: 'Registration', quantity: 1, unitPrice: 2500 },
]

function getPreviewBranding(template: QuoteTemplate): QuoteBranding {
  const { branding } = template
  return {
    logo: branding.logo || undefined,
    primaryColor: branding.primaryColor || '#1e40af',
    accentColor: branding.accentColor || '#3b82f6',
    companyNameOverride: branding.companyNameOverride || undefined,
    headerText: branding.headerText || undefined,
    footerText: branding.footerText || undefined,
    showCompanyAddress: branding.showCompanyAddress,
    showWebsite: branding.showWebsite,
    showPageNumbers: branding.showPageNumbers,
  }
}

function getPreviewContent(template: QuoteTemplate): QuoteContent {
  return {
    terms: template.defaultTerms || undefined,
    notes: template.defaultNotes || undefined,
    validityDays: template.defaultValidityDays,
    currency: template.defaultCurrency,
    taxRate: template.defaultTaxRate,
    discount: template.defaultDiscount,
    paymentInstructions: template.paymentInstructions || undefined,
  }
}

function getPreviewLineItems(template: QuoteTemplate): PreviewLineItem[] {
  if (template.defaultLineItems.length === 0) {
    return DEFAULT_PREVIEW_ITEMS
  }
  return template.defaultLineItems.map((item) => ({
    description: item.description,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    discount: item.discount,
    taxRate: item.taxRate,
  }))
}

export function TemplatesContent() {
  const navigate = useNavigate()
  const { query: searchQuery, debouncedQuery: debouncedSearch, setQuery: setSearchQuery } = useSearch()
  const [duplicateDialog, setDuplicateDialog] = useState<{ open: boolean; template: QuoteTemplate | null }>({
    open: false,
    template: null,
  })
  const [duplicateName, setDuplicateName] = useState('')

  // API queries
  const { data, isLoading, error } = useQuoteTemplates({
    search: debouncedSearch || undefined,
    limit: 100,
  })
  const { data: tenantDefaults } = useTenantDefaultTemplates()
  const deleteTemplate = useDeleteQuoteTemplate()
  const duplicateTemplate = useDuplicateQuoteTemplate()
  const setTenantQuoteDefault = useSetTenantQuoteDefault()
  const setTenantInvoiceDefault = useSetTenantInvoiceDefault()

  const templates = data?.templates || []

  // Determine if a template is the quote/invoice default
  const isQuoteDefault = (id: string) => tenantDefaults?.quoteDefault?.id === id
  const isInvoiceDefault = (id: string) => tenantDefaults?.invoiceDefault?.id === id

  // Check if template can be set as quote/invoice default
  const canBeQuoteDefault = (template: QuoteTemplate) =>
    template.applicableTo === 'QUOTE' || template.applicableTo === 'BOTH'
  const canBeInvoiceDefault = (template: QuoteTemplate) =>
    template.applicableTo === 'INVOICE' || template.applicableTo === 'BOTH'

  // Calculate stats
  const stats = {
    total: templates.length,
    active: templates.filter((t) => t.isActive).length,
    quoteDefault: tenantDefaults?.quoteDefault,
    invoiceDefault: tenantDefaults?.invoiceDefault,
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return
    try {
      await deleteTemplate.mutateAsync(id)
      toast.success('Template deleted')
    } catch {
      toast.error('Failed to delete template')
    }
  }

  async function handleDuplicate() {
    if (!duplicateDialog.template || !duplicateName.trim()) return
    try {
      await duplicateTemplate.mutateAsync({
        id: duplicateDialog.template.id,
        name: duplicateName.trim(),
      })
      toast.success('Template duplicated')
      setDuplicateDialog({ open: false, template: null })
      setDuplicateName('')
    } catch {
      toast.error('Failed to duplicate template')
    }
  }

  async function handleSetQuoteDefault(id: string, name: string) {
    try {
      await setTenantQuoteDefault.mutateAsync(id)
      toast.success(`"${name}" is now the default quote template`)
    } catch {
      toast.error('Failed to set default quote template')
    }
  }

  async function handleSetInvoiceDefault(id: string, name: string) {
    try {
      await setTenantInvoiceDefault.mutateAsync(id)
      toast.success(`"${name}" is now the default invoice template`)
    } catch {
      toast.error('Failed to set default invoice template')
    }
  }

  function openDuplicateDialog(template: QuoteTemplate) {
    setDuplicateName(`${template.name} (Copy)`)
    setDuplicateDialog({ open: true, template })
  }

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
        <LayoutTemplate className="h-12 w-12 text-muted-foreground/50" />
        <p className="mt-4 text-lg font-medium">Failed to load templates</p>
        <p className="text-sm text-muted-foreground">{error instanceof Error ? error.message : 'An error occurred'}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-lg border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-primary/10 p-2">
              <LayoutTemplate className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Templates</p>
              <p className="text-xl font-bold">{stats.total}</p>
            </div>
          </div>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-green-100 p-2 dark:bg-green-900/30">
              <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Active</p>
              <p className="text-xl font-bold">{stats.active}</p>
            </div>
          </div>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-blue-100 p-2 dark:bg-blue-900/30">
              <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Quote Default</p>
              <p className="text-sm font-semibold truncate max-w-[140px]">{stats.quoteDefault?.name || 'None set'}</p>
            </div>
          </div>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-purple-100 p-2 dark:bg-purple-900/30">
              <Receipt className="h-5 w-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Invoice Default</p>
              <p className="text-sm font-semibold truncate max-w-[140px]">{stats.invoiceDefault?.name || 'None set'}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search templates..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {templates.length === 0 ? (
        <Card className="flex flex-col items-center justify-center py-16">
          <LayoutTemplate className="h-12 w-12 text-muted-foreground/50" />
          <h3 className="mt-4 text-lg font-medium">No templates yet</h3>
          <p className="mt-1 text-sm text-muted-foreground">Create your first template to get started</p>
          <Button className="mt-6" onClick={() => navigate('/billing/templates/new')}>
            <Plus className="mr-2 h-4 w-4" />
            Create Template
          </Button>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {templates.map((template) => (
            <Card
              key={template.id}
              className={cn(
                'group cursor-pointer overflow-hidden transition-shadow hover:shadow-lg',
                !template.isActive && 'opacity-60'
              )}
              onClick={() => navigate(`/billing/templates/${template.id}`)}
            >
              <div className="relative h-44 overflow-hidden bg-muted/50">
                <div className="absolute inset-x-3 top-3 h-[280px] transition-transform group-hover:scale-[1.02]">
                  <QuotePDFPreview
                    layout={template.pdfLayout}
                    branding={getPreviewBranding(template)}
                    content={getPreviewContent(template)}
                    lineItems={getPreviewLineItems(template)}
                    className="h-full w-full"
                  />
                </div>
                <div className="absolute right-2 top-2 z-10">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="secondary"
                        size="icon"
                        className="h-8 w-8 opacity-0 shadow-sm transition-opacity group-hover:opacity-100"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation()
                          navigate(`/billing/templates/${template.id}`)
                        }}
                      >
                        <Edit className="mr-2 h-4 w-4" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation()
                          openDuplicateDialog(template)
                        }}
                      >
                        <Copy className="mr-2 h-4 w-4" />
                        Duplicate
                      </DropdownMenuItem>
                      {canBeQuoteDefault(template) && !isQuoteDefault(template.id) && (
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            handleSetQuoteDefault(template.id, template.name)
                          }}
                        >
                          <FileText className="mr-2 h-4 w-4" />
                          Set as Quote Default
                        </DropdownMenuItem>
                      )}
                      {canBeInvoiceDefault(template) && !isInvoiceDefault(template.id) && (
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            handleSetInvoiceDefault(template.id, template.name)
                          }}
                        >
                          <Receipt className="mr-2 h-4 w-4" />
                          Set as Invoice Default
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDelete(template.id, template.name)
                        }}
                        className="text-destructive focus:text-destructive"
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <div className="absolute left-2 top-2 z-10 flex flex-col gap-1">
                  {isQuoteDefault(template.id) && (
                    <Badge className="bg-blue-500/90 text-white shadow-sm">
                      <FileText className="mr-1 h-3 w-3" />
                      Quote Default
                    </Badge>
                  )}
                  {isInvoiceDefault(template.id) && (
                    <Badge className="bg-purple-500/90 text-white shadow-sm">
                      <Receipt className="mr-1 h-3 w-3" />
                      Invoice Default
                    </Badge>
                  )}
                  {!template.isActive && (
                    <Badge variant="secondary" className="shadow-sm">
                      Inactive
                    </Badge>
                  )}
                </div>
              </div>

              <CardContent className="bg-background p-4">
                <div className="space-y-1.5">
                  <CardTitle className="text-base font-semibold leading-tight line-clamp-1">{template.name}</CardTitle>
                  {template.description ? (
                    <CardDescription className="text-sm line-clamp-1">{template.description}</CardDescription>
                  ) : (
                    <CardDescription className="text-sm text-muted-foreground/60">
                      {PDF_LAYOUT_CONFIG[template.pdfLayout].description}
                    </CardDescription>
                  )}
                  <div className="flex items-center gap-2 pt-1">
                    <Badge variant="outline" className="text-xs font-normal">
                      {template.applicableTo === 'BOTH'
                        ? 'Quotes & Invoices'
                        : template.applicableTo === 'QUOTE'
                          ? 'Quotes Only'
                          : 'Invoices Only'}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 pt-0.5 text-xs text-muted-foreground">
                    <span>{template.usageCount} uses</span>
                    <span>·</span>
                    <span>{formatDate(template.updatedAt)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={duplicateDialog.open}
        onOpenChange={(open) => {
          if (!open) {
            setDuplicateDialog({ open: false, template: null })
            setDuplicateName('')
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Duplicate Template</DialogTitle>
            <DialogDescription>Create a copy of "{duplicateDialog.template?.name}"</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">New Template Name</Label>
              <Input
                id="name"
                value={duplicateName}
                onChange={(e) => setDuplicateName(e.target.value)}
                placeholder="Enter template name"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDuplicateDialog({ open: false, template: null })}>
              Cancel
            </Button>
            <Button onClick={handleDuplicate} disabled={!duplicateName.trim() || duplicateTemplate.isPending}>
              {duplicateTemplate.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Copy className="mr-2 h-4 w-4" />
              )}
              Duplicate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
