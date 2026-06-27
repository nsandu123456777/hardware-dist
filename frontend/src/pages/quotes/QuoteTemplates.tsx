import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  FileText,
  Plus,
  Search,
  MoreHorizontal,
  Edit,
  Trash2,
  Copy,
  Star,
  Loader2,
  CheckCircle,
  LayoutTemplate,
} from 'lucide-react'
import { QuotePDFPreview } from '@/components/quotes/QuotePDFPreview'
import { PDF_LAYOUT_CONFIG } from '@/components/quotes/types'
import { useSearch } from '@/hooks/useSearch'
import { cn } from '@/utils/cn'
import { formatDate } from '@/utils/format'
import { Button } from '@/components/ui/button'
import { PageTitle } from '@/components/ui/page-title'
import { Input } from '@/components/ui/input'
import { PageContainer } from '@/components/layout'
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
  useSetDefaultQuoteTemplate,
  type QuoteTemplate,
} from '@/hooks/api/useQuoteTemplates'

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

export default function QuoteTemplates() {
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
  const deleteTemplate = useDeleteQuoteTemplate()
  const duplicateTemplate = useDuplicateQuoteTemplate()
  const setDefaultTemplate = useSetDefaultQuoteTemplate()

  const templates = data?.templates || []

  // Calculate stats
  const stats = {
    total: templates.length,
    active: templates.filter((t) => t.isActive).length,
    default: templates.find((t) => t.isDefault),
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

  async function handleSetDefault(id: string, name: string) {
    try {
      await setDefaultTemplate.mutateAsync(id)
      toast.success(`"${name}" is now the default template`)
    } catch {
      toast.error('Failed to set default template')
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
    <PageContainer className="space-y-6">
      <PageTitle
        title="Quote Templates"
        description="Create reusable templates for your quotes"
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('/quotes')}>
              <FileText className="mr-2 h-4 w-4" />
              Quotes
            </Button>
            <Button onClick={() => navigate('/quotes/templates/new')}>
              <Plus className="mr-2 h-4 w-4" />
              Create Template
            </Button>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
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
            <div className="rounded-full bg-yellow-100 p-2 dark:bg-yellow-900/30">
              <Star className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Default Template</p>
              <p className="text-lg font-bold truncate">{stats.default?.name || 'None set'}</p>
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
          <Button className="mt-6" onClick={() => navigate('/quotes/templates/new')}>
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
              onClick={() => navigate(`/quotes/templates/${template.id}`)}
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
                          navigate(`/quotes/templates/${template.id}`)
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
                      {!template.isDefault && (
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            handleSetDefault(template.id, template.name)
                          }}
                        >
                          <Star className="mr-2 h-4 w-4" />
                          Set as Default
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
                {template.isDefault && (
                  <div className="absolute left-2 top-2 z-10">
                    <Badge className="bg-yellow-500/90 text-white shadow-sm">
                      <Star className="mr-1 h-3 w-3" fill="currentColor" />
                      Default
                    </Badge>
                  </div>
                )}
                {!template.isActive && (
                  <div className="absolute left-2 top-2 z-10">
                    <Badge variant="secondary" className="shadow-sm">
                      Inactive
                    </Badge>
                  </div>
                )}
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
                  <div className="flex items-center gap-2 pt-1 text-xs text-muted-foreground">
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
    </PageContainer>
  )
}
