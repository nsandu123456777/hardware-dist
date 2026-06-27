import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Save, ArrowLeft, Eye, Loader2, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  useEmailTemplate,
  useCreateEmailTemplate,
  useUpdateEmailTemplate,
  type CreateEmailTemplateData,
} from '@/hooks/api/useEmailTemplates'
import { useBrandIdentity, useBrandIdentities } from '@/hooks/api/useBrands'
import {
  EmailPreview,
  EmailRichTextEditor,
  BrandSelector,
  BrandPreviewCard,
  SubjectTokenInput,
} from '@/components/email-templates'

const TEMPLATE_TYPES = [
  { value: 'service_reminder', label: 'Service Reminder' },
  { value: 'inventory_alert', label: 'Inventory Alert' },
  { value: 'promotional', label: 'Promotional' },
  { value: 'lease_maturity', label: 'Lease Maturity' },
  { value: 'deal_followup', label: 'Deal Follow-up' },
  { value: 'recall_notification', label: 'Recall Notification' },
  { value: 'seasonal', label: 'Seasonal' },
]

const DEFAULT_BRAND_OPTIONS = {
  includeLogo: true,
  includeHeader: true,
  includeFooter: true,
  useColoredLinks: true,
}

export default function EmailTemplateBuilder() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEditMode = !!id

  // API hooks
  const { data: existingTemplate, isLoading: loadingTemplate } = useEmailTemplate(id || '')
  const createTemplate = useCreateEmailTemplate()
  const updateTemplate = useUpdateEmailTemplate()
  const { data: brandsData } = useBrandIdentities()
  const hasBrands = (brandsData?.brands?.length || 0) > 0

  // Form state
  const [formData, setFormData] = useState<CreateEmailTemplateData>({
    name: '',
    subject: '',
    description: '',
    html: '',
    type: 'promotional',
    brandId: null,
    brandOptions: DEFAULT_BRAND_OPTIONS,
    isActive: true,
    isDefault: false,
  })

  // Fetch selected brand details
  const { data: selectedBrand } = useBrandIdentity(formData.brandId || '')

  // Load existing template
  useEffect(() => {
    if (existingTemplate) {
      setFormData({
        name: existingTemplate.name,
        subject: existingTemplate.subject,
        description: existingTemplate.description || '',
        html: existingTemplate.html,
        type: existingTemplate.type || 'promotional',
        brandId: existingTemplate.brandId || null,
        brandOptions: existingTemplate.brandOptions || DEFAULT_BRAND_OPTIONS,
        isActive: existingTemplate.isActive,
        isDefault: existingTemplate.isDefault,
      })
    }
  }, [existingTemplate])

  const handleInputChange = (field: keyof CreateEmailTemplateData, value: unknown) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleBrandOptionChange = (option: string, checked: boolean) => {
    setFormData((prev) => ({
      ...prev,
      brandOptions: {
        ...prev.brandOptions,
        [option]: checked,
      },
    }))
  }

  const handleEditorChange = (html: string) => {
    setFormData((prev) => ({ ...prev, html }))
  }

  const handleSave = async () => {
    if (!formData.name || !formData.subject) {
      toast.error('Please fill in template name and subject')
      return
    }

    // Check if there's any content (strip HTML tags to check)
    const textContent = formData.html.replace(/<[^>]*>/g, '').trim()
    if (!textContent) {
      toast.error('Please add some content to your email')
      return
    }

    try {
      if (isEditMode && id) {
        await updateTemplate.mutateAsync({ id, data: formData })
        toast.success('Template updated successfully')
      } else {
        await createTemplate.mutateAsync(formData)
        toast.success('Template created successfully')
      }
      navigate('/campaigns/templates')
    } catch {
      toast.error(isEditMode ? 'Failed to update template' : 'Failed to create template')
    }
  }

  const handleCancel = () => {
    navigate('/campaigns/templates')
  }

  const isSaving = createTemplate.isPending || updateTemplate.isPending

  if (loadingTemplate && isEditMode) {
    return (
      <PageContainer className="space-y-6">
        <PageTitle title="Email Template" description="Loading template..." />
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </PageContainer>
    )
  }

  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title={isEditMode ? 'Edit Email Template' : 'Create Email Template'}
        description="Create and customize your email template"
      />
      <div className="space-y-6">
        {/* Actions */}
        <div className="flex items-center justify-between">
          <Button variant="outline" onClick={handleCancel}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {isEditMode ? 'Update Template' : 'Create Template'}
          </Button>
        </div>

        {/* Two Column Layout */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Left: Editor */}
          <div className="space-y-4">
            {/* Template Settings */}
            <div className="rounded-lg border bg-card p-6">
              <h3 className="text-sm font-semibold mb-4">Template Settings</h3>
              <div className="space-y-4">
                {/* Name */}
                <div className="space-y-2">
                  <Label htmlFor="name">
                    Template Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    placeholder="e.g., Service Reminder - Oil Change"
                  />
                </div>

                {/* Subject with Token Inserter */}
                <div className="space-y-2">
                  <Label htmlFor="subject">
                    Email Subject <span className="text-destructive">*</span>
                  </Label>
                  <SubjectTokenInput
                    id="subject"
                    value={formData.subject}
                    onChange={(value) => handleInputChange('subject', value)}
                    placeholder="e.g., Time for your {{vehicleMake}} service"
                  />
                </div>

                {/* Type */}
                <div className="space-y-2">
                  <Label htmlFor="type">Type</Label>
                  <Select value={formData.type || ''} onValueChange={(value) => handleInputChange('type', value)}>
                    <SelectTrigger id="type">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {TEMPLATE_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Description */}
                <div className="space-y-2">
                  <Label htmlFor="description">Description (optional)</Label>
                  <Input
                    id="description"
                    value={formData.description}
                    onChange={(e) => handleInputChange('description', e.target.value)}
                    placeholder="Brief description of this template"
                  />
                </div>

                {/* Active/Default switches */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="isActive" className="text-sm">
                      Active
                    </Label>
                    <Switch
                      id="isActive"
                      checked={formData.isActive}
                      onCheckedChange={(checked) => handleInputChange('isActive', checked)}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="isDefault" className="text-sm">
                      Set as Default
                    </Label>
                    <Switch
                      id="isDefault"
                      checked={formData.isDefault}
                      onCheckedChange={(checked) => handleInputChange('isDefault', checked)}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Brand Settings */}
            <div className="rounded-lg border bg-card p-6">
              <h3 className="text-sm font-semibold mb-4">Brand Settings</h3>

              {hasBrands ? (
                <div className="space-y-4">
                  {/* Brand Selector */}
                  <div className="space-y-2">
                    <Label>Brand Identity</Label>
                    <BrandSelector
                      value={formData.brandId || null}
                      onChange={(brandId) => handleInputChange('brandId', brandId)}
                    />
                  </div>

                  {/* Brand Preview */}
                  {selectedBrand && (
                    <>
                      <BrandPreviewCard
                        brand={selectedBrand}
                        onEditBrand={() => navigate('/marketing?tab=brand-hub')}
                      />

                      {/* Brand Options */}
                      <div className="space-y-3 pt-2">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                          Include in Email
                        </p>
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <Checkbox
                              id="includeLogo"
                              checked={formData.brandOptions?.includeLogo ?? true}
                              onCheckedChange={(checked) => handleBrandOptionChange('includeLogo', checked === true)}
                            />
                            <Label htmlFor="includeLogo" className="text-sm font-normal">
                              Logo in header
                            </Label>
                          </div>
                          <div className="flex items-center gap-2">
                            <Checkbox
                              id="includeHeader"
                              checked={formData.brandOptions?.includeHeader ?? true}
                              onCheckedChange={(checked) => handleBrandOptionChange('includeHeader', checked === true)}
                            />
                            <Label htmlFor="includeHeader" className="text-sm font-normal">
                              Header tagline
                            </Label>
                          </div>
                          <div className="flex items-center gap-2">
                            <Checkbox
                              id="includeFooter"
                              checked={formData.brandOptions?.includeFooter ?? true}
                              onCheckedChange={(checked) => handleBrandOptionChange('includeFooter', checked === true)}
                            />
                            <Label htmlFor="includeFooter" className="text-sm font-normal">
                              Footer with contact info
                            </Label>
                          </div>
                          <div className="flex items-center gap-2">
                            <Checkbox
                              id="useColoredLinks"
                              checked={formData.brandOptions?.useColoredLinks ?? true}
                              onCheckedChange={(checked) =>
                                handleBrandOptionChange('useColoredLinks', checked === true)
                              }
                            />
                            <Label htmlFor="useColoredLinks" className="text-sm font-normal">
                              Use brand colors for links
                            </Label>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="flex items-start gap-3 p-4 rounded-lg bg-muted/50">
                  <AlertCircle className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">No brand identities configured</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Create a brand identity in the Brand Hub to add your logo, colors, and footer to email templates.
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
            </div>

            {/* Rich Text Editor */}
            <div className="rounded-lg border bg-card p-6">
              <div className="mb-4">
                <h3 className="text-sm font-semibold">Email Content</h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Use the toolbar to format text and insert personalization fields
                </p>
              </div>
              <EmailRichTextEditor
                content={formData.html}
                onChange={handleEditorChange}
                placeholder="Start typing your email content..."
                minHeight="300px"
              />
            </div>
          </div>

          {/* Right: Live Preview */}
          <div className="lg:sticky lg:top-6 lg:h-[calc(100vh-12rem)]">
            <div className="rounded-lg border bg-card overflow-hidden h-full flex flex-col">
              <div className="px-6 py-4 border-b bg-muted/50">
                <div className="flex items-center gap-2">
                  <Eye className="h-4 w-4 text-muted-foreground" />
                  <h3 className="text-sm font-semibold">Live Preview</h3>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Preview with sample data
                  {selectedBrand && ` • ${selectedBrand.name} branding`}
                </p>
              </div>
              <div className="flex-1 overflow-auto p-4">
                <EmailPreview
                  html={formData.html}
                  subject={formData.subject}
                  branding={
                    selectedBrand
                      ? {
                          primaryColor: selectedBrand.colors.primary,
                          accentColor: selectedBrand.colors.accent || selectedBrand.colors.secondary,
                          logoUrl: formData.brandOptions?.includeLogo ? selectedBrand.logos?.primary : undefined,
                          headerText: formData.brandOptions?.includeHeader
                            ? selectedBrand.voice?.taglines?.[0]
                            : undefined,
                          footerText: formData.brandOptions?.includeFooter
                            ? selectedBrand.emailSignature || selectedBrand.legalDisclaimer || undefined
                            : undefined,
                        }
                      : undefined
                  }
                  showSubjectHeader
                  className="h-full"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  )
}
