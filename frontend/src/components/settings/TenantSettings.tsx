/**
 * Tenant Settings Component
 *
 * Manages organization details, contact information, and compliance settings.
 * Connected to the tenant API for real-time updates.
 */

import { useState, useEffect } from 'react'
import { Building2, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useTenant, useUpdateTenant } from '@/hooks/api/useTenant'
import { SettingsSection } from './SettingsSection'

const INDUSTRIES = [
  'Technology',
  'Finance',
  'Healthcare',
  'Education',
  'Retail',
  'Manufacturing',
  'Real Estate',
  'Consulting',
  'Marketing',
  'Legal',
  'Automotive',
  'Other',
]

const COMPANY_SIZES = ['1-10', '11-50', '51-200', '201-500', '501-1000', '1000+']

export function TenantSettings() {
  const { data: tenant, isLoading, error } = useTenant()
  const updateTenant = useUpdateTenant()

  const [formData, setFormData] = useState({
    name: '',
    companyName: '',
    website: '',
    industry: '',
    companySize: '',
    physicalAddress: '',
    phone: '',
    supportEmail: '',
    billingEmail: '',
    privacyPolicyUrl: '',
  })

  const [hasChanges, setHasChanges] = useState(false)

  // Initialize form when tenant loads
  useEffect(() => {
    if (tenant) {
      const initialData = {
        name: tenant.name || '',
        companyName: tenant.companyName || '',
        website: tenant.website || '',
        industry: tenant.industry || '',
        companySize: tenant.companySize || '',
        physicalAddress: tenant.physicalAddress || '',
        phone: tenant.phone || '',
        supportEmail: tenant.supportEmail || '',
        billingEmail: tenant.billingEmail || '',
        privacyPolicyUrl: tenant.privacyPolicyUrl || '',
      }
      setFormData(initialData)
      setHasChanges(false)
    }
  }, [tenant])

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    setHasChanges(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.name.trim()) {
      toast.error('Organization name is required')
      return
    }

    // Only send changed fields
    const updates: Record<string, string | null> = {}
    if (formData.name !== (tenant?.name || '')) updates.name = formData.name
    if (formData.companyName !== (tenant?.companyName || '')) updates.companyName = formData.companyName || null
    if (formData.website !== (tenant?.website || '')) updates.website = formData.website || null
    if (formData.industry !== (tenant?.industry || '')) updates.industry = formData.industry || null
    if (formData.companySize !== (tenant?.companySize || '')) updates.companySize = formData.companySize || null
    if (formData.physicalAddress !== (tenant?.physicalAddress || ''))
      updates.physicalAddress = formData.physicalAddress || null
    if (formData.phone !== (tenant?.phone || '')) updates.phone = formData.phone || null
    if (formData.supportEmail !== (tenant?.supportEmail || '')) updates.supportEmail = formData.supportEmail || null
    if (formData.billingEmail !== (tenant?.billingEmail || '')) updates.billingEmail = formData.billingEmail || null
    if (formData.privacyPolicyUrl !== (tenant?.privacyPolicyUrl || ''))
      updates.privacyPolicyUrl = formData.privacyPolicyUrl || null

    if (Object.keys(updates).length === 0) {
      toast.info('No changes to save')
      return
    }

    try {
      await updateTenant.mutateAsync(updates)
      toast.success('Organization settings updated')
      setHasChanges(false)
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } }
      toast.error(err.response?.data?.message || 'Failed to update settings')
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-6 text-center">
        <p className="text-destructive">Failed to load organization settings</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => window.location.reload()}>
          Retry
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Organization Details */}
      <SettingsSection title="Organization Details" description="Basic information about your organization">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Organization Name *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                placeholder="Your organization name"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="companyName">Legal Company Name</Label>
              <Input
                id="companyName"
                value={formData.companyName}
                onChange={(e) => handleChange('companyName', e.target.value)}
                placeholder="Legal entity name"
              />
              <p className="text-xs text-muted-foreground">Used on invoices, quotes, and compliance footers</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="website">Website</Label>
              <Input
                id="website"
                type="url"
                value={formData.website}
                onChange={(e) => handleChange('website', e.target.value)}
                placeholder="https://example.com"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="industry">Industry</Label>
              <Select value={formData.industry} onValueChange={(value) => handleChange('industry', value)}>
                <SelectTrigger id="industry">
                  <SelectValue placeholder="Select industry" />
                </SelectTrigger>
                <SelectContent>
                  {INDUSTRIES.map((industry) => (
                    <SelectItem key={industry} value={industry}>
                      {industry}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="companySize">Company Size</Label>
              <Select value={formData.companySize} onValueChange={(value) => handleChange('companySize', value)}>
                <SelectTrigger id="companySize">
                  <SelectValue placeholder="Select size" />
                </SelectTrigger>
                <SelectContent>
                  {COMPANY_SIZES.map((size) => (
                    <SelectItem key={size} value={size}>
                      {size} employees
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="privacyPolicyUrl">Privacy Policy URL</Label>
              <Input
                id="privacyPolicyUrl"
                type="url"
                value={formData.privacyPolicyUrl}
                onChange={(e) => handleChange('privacyPolicyUrl', e.target.value)}
                placeholder="https://example.com/privacy"
              />
              <p className="text-xs text-muted-foreground">Shown in email unsubscribe pages</p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="physicalAddress">Physical Address</Label>
            <Textarea
              id="physicalAddress"
              value={formData.physicalAddress}
              onChange={(e) => handleChange('physicalAddress', e.target.value)}
              placeholder="123 Main St, City, State, ZIP, Country"
              rows={2}
            />
            <p className="text-xs text-muted-foreground">Required for CAN-SPAM compliance in marketing emails</p>
          </div>
        </div>
      </SettingsSection>

      {/* Contact Information */}
      <SettingsSection
        title="Contact Information"
        description="Contact details shown on public quotes, invoices, and customer-facing pages"
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                type="tel"
                value={formData.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
                placeholder="+27 11 123 4567"
              />
              <p className="text-xs text-muted-foreground">Main business phone number</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="supportEmail">Support Email</Label>
              <Input
                id="supportEmail"
                type="email"
                value={formData.supportEmail}
                onChange={(e) => handleChange('supportEmail', e.target.value)}
                placeholder="support@example.com"
              />
              <p className="text-xs text-muted-foreground">
                Shown on quotes and invoices as "Questions? Contact us at..."
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="billingEmail">Billing Email</Label>
              <Input
                id="billingEmail"
                type="email"
                value={formData.billingEmail}
                onChange={(e) => handleChange('billingEmail', e.target.value)}
                placeholder="billing@example.com"
              />
              <p className="text-xs text-muted-foreground">For payment and invoice inquiries (optional)</p>
            </div>
          </div>
        </div>
      </SettingsSection>

      {/* White-Label Settings */}
      <SettingsSection title="White-Label Settings" description="Customize branding for your organization">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Logo</Label>
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-lg border bg-muted">
                <Building2 className="h-8 w-8 text-muted-foreground" />
              </div>
              <Button type="button" variant="outline" disabled>
                Upload Logo
              </Button>
              <p className="text-xs text-muted-foreground">Coming soon</p>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="customDomain">Custom Domain</Label>
            <Input
              id="customDomain"
              placeholder="crm.yourcompany.co.za"
              defaultValue={tenant?.customDomain || ''}
              disabled
            />
            <p className="text-xs text-muted-foreground">Available on Enterprise plan</p>
          </div>
        </div>
      </SettingsSection>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button type="submit" disabled={updateTenant.isPending || !hasChanges}>
          {updateTenant.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          Save Changes
        </Button>
      </div>
    </form>
  )
}

export default TenantSettings
