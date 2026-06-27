/**
 * ContactFormDialog.tsx - Modal Form for Creating and Editing Contacts
 *
 * This component provides a comprehensive form dialog for contact management.
 * It handles both creating new contacts and editing existing ones using the
 * same form with conditional behavior based on the `mode` prop.
 *
 * Form sections:
 * 1. Basic Info: Name, email, phone, mobile, source
 * 2. Job Info: Title, department, company association
 * 3. Branch Assignment: (Automotive only) Primary dealership branch
 * 4. Address: Full address fields
 * 5. Custom Fields: Tenant-defined custom fields
 *
 * Key features:
 * - Automatic form reset when dialog opens/closes
 * - Validation for required fields (first/last name)
 * - Company selection via searchable combobox
 * - Dynamic custom fields based on tenant configuration
 * - Branch assignment for automotive tenants
 *
 * @module ContactFormDialog
 */

import { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { CustomFieldsSection } from '@/components/custom-fields'
import { useBranches } from '@/hooks/api/useBranches'
import type { Contact, CreateContactData } from '@/types/api'

/**
 * Internal form data structure
 * Matches the contact fields but with simplified types for form handling
 * All optional fields are strings to work with controlled inputs
 */
interface ContactFormData {
  firstName: string
  lastName: string
  email: string
  phone: string
  mobile: string
  jobTitle: string
  department: string
  companyId: string | null
  addressLine1: string
  addressLine2: string
  city: string
  state: string
  postalCode: string
  country: string
  source: string
  primaryBranchId: string | null
}

/**
 * Default empty form state
 * Used when creating a new contact or resetting the form
 */
const emptyFormData: ContactFormData = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  mobile: '',
  jobTitle: '',
  department: '',
  companyId: null,
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  postalCode: '',
  country: '',
  source: '',
  primaryBranchId: null,
}

/**
 * Props for the ContactFormDialog component
 *
 * @property open - Whether the dialog is visible
 * @property onOpenChange - Callback when dialog visibility changes
 * @property mode - 'create' for new contacts, 'edit' for existing
 * @property contact - The contact to edit (only used in edit mode)
 * @property onSubmit - Async callback to handle form submission
 * @property isSubmitting - Whether submission is in progress (shows loading state)
 */
interface ContactFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: 'create' | 'edit'
  contact?: Contact | null
  onSubmit: (data: CreateContactData) => Promise<unknown>
  isSubmitting: boolean
}

/**
 * ContactFormDialog - Modal form for creating and editing contacts
 *
 * This component manages its own form state internally and resets
 * appropriately when the dialog opens/closes or when switching
 * between create and edit modes.
 *
 * The form is divided into logical sections with separators:
 * - Basic contact information (name, contact methods)
 * - Professional information (job title, company)
 * - Branch assignment (automotive tenants only)
 * - Address information
 * - Custom fields (tenant-configurable)
 */
export function ContactFormDialog({
  open,
  onOpenChange,
  mode,
  contact,
  onSubmit,
  isSubmitting,
}: ContactFormDialogProps) {
  // Form state for standard contact fields
  const [formData, setFormData] = useState<ContactFormData>(emptyFormData)

  // Custom fields state - stored separately as key-value pairs
  const [customFields, setCustomFields] = useState<Record<string, unknown>>({})

  // Fetch branches (used in branch selector)
  const { data: branchesData } = useBranches({ limit: 100 })
  const branches = branchesData?.data || []

  /**
   * Effect: Reset form when dialog opens/closes or contact changes
   *
   * In edit mode: Populate form with existing contact data
   * In create mode: Reset to empty form data
   *
   * This ensures the form always shows the correct data when opened
   * and clears any previous state when closed.
   */
  useEffect(() => {
    if (open) {
      if (mode === 'edit' && contact) {
        // Populate form with existing contact data
        setFormData({
          firstName: contact.firstName,
          lastName: contact.lastName,
          email: contact.email || '',
          phone: contact.phone || '',
          mobile: contact.mobile || '',
          jobTitle: contact.jobTitle || '',
          department: contact.department || '',
          companyId: contact.company?.id || null,
          addressLine1: contact.addressLine1 || '',
          addressLine2: contact.addressLine2 || '',
          city: contact.city || '',
          state: contact.state || '',
          postalCode: contact.postalCode || '',
          country: contact.country || '',
          source: contact.source || '',
          primaryBranchId: contact.primaryBranchId || null,
        })
        setCustomFields((contact.customFields as Record<string, unknown>) || {})
      } else {
        // Reset to empty form for create mode
        setFormData(emptyFormData)
        setCustomFields({})
      }
    }
  }, [open, mode, contact])

  /**
   * Handle form submission
   * Validates required fields, transforms data for API, and handles success/error
   */
  const handleSubmit = async () => {
    // Validation: first and last name are required
    if (!formData.firstName.trim() || !formData.lastName.trim()) {
      toast.error('First name and last name are required')
      return
    }

    try {
      // Transform form data to API format
      // Empty strings become undefined to avoid storing empty values
      const submitData: CreateContactData = {
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim() || undefined,
        phone: formData.phone.trim() || undefined,
        mobile: formData.mobile.trim() || undefined,
        jobTitle: formData.jobTitle.trim() || undefined,
        department: formData.department.trim() || undefined,
        companyId: formData.companyId || undefined,
        addressLine1: formData.addressLine1.trim() || undefined,
        addressLine2: formData.addressLine2.trim() || undefined,
        city: formData.city.trim() || undefined,
        state: formData.state.trim() || undefined,
        postalCode: formData.postalCode.trim() || undefined,
        country: formData.country.trim() || undefined,
        source: formData.source.trim() || undefined,
        customFields: Object.keys(customFields).length > 0 ? customFields : undefined,
        primaryBranchId: formData.primaryBranchId || undefined,
      }

      await onSubmit(submitData)
      toast.success(mode === 'create' ? 'Contact created successfully' : 'Contact updated successfully')
      onOpenChange(false)
    } catch {
      toast.error(mode === 'create' ? 'Failed to create contact' : 'Failed to update contact')
    }
  }

  // Dynamic labels based on mode (create vs edit)
  const title = mode === 'create' ? 'Add New Contact' : 'Edit Contact'
  const submitLabel = mode === 'create' ? 'Create Contact' : 'Save Changes'
  const submittingLabel = mode === 'create' ? 'Creating...' : 'Saving...'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Dialog content with max width and scrolling for long forms */}
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {/* Basic Info Section */}
          {/* Name fields - both required */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="firstName">First Name *</Label>
              <Input
                id="firstName"
                value={formData.firstName}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                placeholder="John"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">Last Name *</Label>
              <Input
                id="lastName"
                value={formData.lastName}
                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                placeholder="Doe"
              />
            </div>
          </div>

          {/* Email and phone - primary contact methods */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="john@example.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+1 (555) 123-4567"
              />
            </div>
          </div>

          {/* Mobile and source - additional contact info */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="mobile">Mobile</Label>
              <Input
                id="mobile"
                value={formData.mobile}
                onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                placeholder="+1 (555) 987-6543"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="source">Source</Label>
              <Input
                id="source"
                value={formData.source}
                onChange={(e) => setFormData({ ...formData, source: e.target.value })}
                placeholder="e.g., Website, Referral, LinkedIn"
              />
            </div>
          </div>

          {/* Job Info Section */}
          <Separator />
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="jobTitle">Job Title</Label>
              <Input
                id="jobTitle"
                value={formData.jobTitle}
                onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                placeholder="CEO"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="department">Department</Label>
              <Input
                id="department"
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                placeholder="Sales"
              />
            </div>
          </div>

          {/* Branch Selector */}
          <div className="space-y-2">
            <Label htmlFor="primaryBranchId">Primary Branch</Label>
            <Select
              value={formData.primaryBranchId || '_none'}
              onValueChange={(value) => setFormData({ ...formData, primaryBranchId: value === '_none' ? null : value })}
            >
              <SelectTrigger id="primaryBranchId">
                <SelectValue placeholder="Select branch (optional)" />
              </SelectTrigger>
              <SelectContent>
                {/* Special "none" option for unassigned contacts */}
                <SelectItem value="_none">No branch assigned</SelectItem>
                {branches.map((branch) => (
                  <SelectItem key={branch.id} value={branch.id}>
                    {branch.name} ({branch.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">Assign this contact to a dealership branch</p>
          </div>

          {/* Address Section */}
          <Separator />
          <div className="space-y-2">
            <Label htmlFor="addressLine1">Address Line 1</Label>
            <Input
              id="addressLine1"
              value={formData.addressLine1}
              onChange={(e) => setFormData({ ...formData, addressLine1: e.target.value })}
              placeholder="123 Main St"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="addressLine2">Address Line 2</Label>
            <Input
              id="addressLine2"
              value={formData.addressLine2}
              onChange={(e) => setFormData({ ...formData, addressLine2: e.target.value })}
              placeholder="Suite 100"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="city">City</Label>
              <Input
                id="city"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                placeholder="New York"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="state">State/Province</Label>
              <Input
                id="state"
                value={formData.state}
                onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                placeholder="NY"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="postalCode">Postal Code</Label>
              <Input
                id="postalCode"
                value={formData.postalCode}
                onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
                placeholder="10001"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="country">Country</Label>
              <Input
                id="country"
                value={formData.country}
                onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                placeholder="United States"
              />
            </div>
          </div>

          {/* Custom Fields Section */}
          {/* Renders tenant-defined custom fields based on entity type */}
          <Separator />
          <div>
            <h3 className="text-sm font-medium mb-4">Custom Fields</h3>
            <CustomFieldsSection entityType="contact" values={customFields} onChange={setCustomFields} />
          </div>
        </div>

        {/* Dialog Footer with Cancel and Submit buttons */}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!formData.firstName.trim() || !formData.lastName.trim() || isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {submittingLabel}
              </>
            ) : (
              submitLabel
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
