/**
 * SendClaimFormDialog Component
 *
 * Allows user to select a branch and optionally a claim type to generate
 * a claim form link to insert into the message composer.
 *
 * This is for automotive tenants only - generates F&I claim form links.
 *
 * Features:
 * - Branch selection
 * - Optional claim type pre-selection
 * - Contact details auto-filled in message if contact exists
 * - Preview of generated message
 *
 * @module components/inbox/QuickActions/SendClaimFormDialog
 */

import { useState, useMemo, useEffect } from 'react'
import { Check, ShieldAlert, Loader2, Building2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/utils/cn'
import { toast } from 'sonner'
import { getApiErrorMessage, isAxiosError } from '@/lib/api-errors'
import { useBranches } from '@/hooks/api/useBranches'
import { useContact } from '@/hooks/api/useContacts'
import { useCreateFIClaimV2WithLink } from '@/hooks/api/useFI'
import { FI_CLAIM_TYPE_CONFIG, type FIClaimType } from '@/types/fi'
import { getTypeFilterOptions } from '@/components/fi/claim-utils'

// ============================================================================
// Types
// ============================================================================

interface SendClaimFormDialogProps {
  /** Whether the dialog is open */
  open: boolean
  /** Callback when dialog open state changes */
  onOpenChange: (open: boolean) => void
  /** Callback to insert generated text into the message composer */
  onInsert: (text: string) => void
  /** Contact ID for context (optional) - used to personalize message */
  contactId?: string | null
  /** Contact name for personalized message (optional) */
  contactName?: string
}

// Claim types for selection (excluding 'all' option)
const CLAIM_TYPES = getTypeFilterOptions().filter((t) => t.value !== 'all') as Array<{
  value: FIClaimType
  label: string
}>

// ============================================================================
// Component
// ============================================================================

export function SendClaimFormDialog({
  open,
  onOpenChange,
  onInsert,
  contactId,
  contactName,
}: SendClaimFormDialogProps) {
  // --------------------------------------------------------------------------
  // State
  // --------------------------------------------------------------------------

  const [selectedBranchId, setSelectedBranchId] = useState<string>('')
  const [selectedClaimType, setSelectedClaimType] = useState<FIClaimType | ''>('')

  // --------------------------------------------------------------------------
  // Data Fetching
  // --------------------------------------------------------------------------

  // Fetch branches for selection
  const { data: branchesData, isLoading: isLoadingBranches } = useBranches({ limit: 100 }, { enabled: open })
  const branches = useMemo(() => branchesData?.data || [], [branchesData?.data])

  // Fetch contact details if contactId provided (for auto-fill info)
  const { data: contact } = useContact(contactId || '')

  // Generate claim link mutation
  const createClaimWithLink = useCreateFIClaimV2WithLink()

  // --------------------------------------------------------------------------
  // Effects
  // --------------------------------------------------------------------------

  // Auto-select branch if only one available
  useEffect(() => {
    if (branches.length === 1 && !selectedBranchId) {
      setSelectedBranchId(branches[0].id)
    }
  }, [branches, selectedBranchId])

  // Reset state when dialog closes
  useEffect(() => {
    if (!open) {
      setSelectedBranchId('')
      setSelectedClaimType('')
    }
  }, [open])

  // --------------------------------------------------------------------------
  // Computed Values
  // --------------------------------------------------------------------------

  const selectedBranch = branches.find((b) => b.id === selectedBranchId)
  const claimTypeLabel = selectedClaimType
    ? FI_CLAIM_TYPE_CONFIG[selectedClaimType]?.label || selectedClaimType
    : 'insurance claim'

  // Generate preview message
  const previewMessage = useMemo(() => {
    const firstName = contact?.firstName || contactName?.split(' ')[0] || ''
    const greeting = firstName ? `Hi ${firstName},\n\n` : ''
    const branchInfo = selectedBranch ? ` at ${selectedBranch.name}` : ''

    return `${greeting}Please complete the ${claimTypeLabel.toLowerCase()} form using the link below${branchInfo}:\n\n[Claim Form Link]`
  }, [contact, contactName, selectedBranch, claimTypeLabel])

  // --------------------------------------------------------------------------
  // Handlers
  // --------------------------------------------------------------------------

  const handleInsert = async () => {
    if (!selectedBranchId) return

    try {
      // Generate the claim form link via API
      const result = await createClaimWithLink.mutateAsync({
        branchId: selectedBranchId,
        claimType: selectedClaimType || undefined,
      })

      // Build the message with the actual link
      const firstName = contact?.firstName || contactName?.split(' ')[0] || ''
      const greeting = firstName ? `Hi ${firstName},\n\n` : ''
      const branchInfo = selectedBranch ? ` at ${selectedBranch.name}` : ''

      const message = `${greeting}Please complete the ${claimTypeLabel.toLowerCase()} form using the link below${branchInfo}:\n\n${result.publicUrl}`

      onInsert(message)
      onOpenChange(false)

      // Reset state
      setSelectedBranchId('')
      setSelectedClaimType('')
    } catch (error: unknown) {
      console.error('Failed to generate claim form link:', error)

      // Check for 403 specifically for corporate access error
      if (isAxiosError(error) && error.response?.status === 403) {
        toast.error('Corporate access required', {
          description: 'Only corporate users can send claim forms. Contact your administrator for access.',
        })
      } else {
        toast.error('Failed to generate claim form link', {
          description: getApiErrorMessage(error, 'Please try again'),
        })
      }
    }
  }

  const handleClose = () => {
    onOpenChange(false)
    setSelectedBranchId('')
    setSelectedClaimType('')
  }

  // --------------------------------------------------------------------------
  // Render
  // --------------------------------------------------------------------------

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5" />
            Send Claim Form
          </DialogTitle>
          <DialogDescription>Generate a claim form link to send to this contact</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Branch Selection */}
          <div className="space-y-2">
            <Label htmlFor="branch-select">Branch</Label>
            {isLoadingBranches ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : branches.length === 0 ? (
              <div className="text-center py-4">
                <Building2 className="h-8 w-8 mx-auto text-muted-foreground/50" />
                <p className="mt-2 text-sm text-muted-foreground">No branches available.</p>
              </div>
            ) : branches.length === 1 ? (
              <div className="flex items-center gap-2 p-3 rounded-lg border bg-muted/30">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">{branches[0].name}</span>
                <Check className="h-4 w-4 text-primary ml-auto" />
              </div>
            ) : (
              <Select value={selectedBranchId} onValueChange={setSelectedBranchId}>
                <SelectTrigger id="branch-select">
                  <SelectValue placeholder="Select a branch" />
                </SelectTrigger>
                <SelectContent>
                  {branches.map((branch) => (
                    <SelectItem key={branch.id} value={branch.id}>
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-muted-foreground" />
                        {branch.name}
                        {branch.code && <span className="text-xs text-muted-foreground">({branch.code})</span>}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Claim Type Selection (Optional) */}
          <div className="space-y-2">
            <Label htmlFor="claim-type-select">
              Claim Type <span className="text-muted-foreground">(optional)</span>
            </Label>
            <Select
              value={selectedClaimType || '__none__'}
              onValueChange={(v) => setSelectedClaimType(v === '__none__' ? '' : (v as FIClaimType))}
            >
              <SelectTrigger id="claim-type-select">
                <SelectValue placeholder="Select claim type (optional)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">
                  <span className="text-muted-foreground">Not specified</span>
                </SelectItem>
                {CLAIM_TYPES.map((type) => {
                  const config = FI_CLAIM_TYPE_CONFIG[type.value]
                  return (
                    <SelectItem key={type.value} value={type.value}>
                      <div className="flex items-center gap-2">
                        <div className={cn('w-2 h-2 rounded-full', config?.bgColor || 'bg-gray-200')} />
                        {type.label}
                      </div>
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">The customer can change this when filling out the form</p>
          </div>

          {/* Contact Info (if available) */}
          {contact && (
            <div className="p-3 bg-muted/50 rounded-lg border border-dashed">
              <p className="text-xs text-muted-foreground mb-1">Contact details will be pre-filled:</p>
              <p className="text-sm font-medium">
                {contact.firstName} {contact.lastName}
              </p>
              {contact.email && <p className="text-xs text-muted-foreground">{contact.email}</p>}
              {contact.phone && <p className="text-xs text-muted-foreground">{contact.phone}</p>}
            </div>
          )}

          {/* Preview */}
          {selectedBranchId && (
            <div className="p-3 bg-muted rounded-lg">
              <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                <ShieldAlert className="h-3 w-3" />
                Preview:
              </p>
              <p className="text-sm whitespace-pre-line">{previewMessage}</p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button onClick={handleInsert} disabled={!selectedBranchId || createClaimWithLink.isPending}>
            {createClaimWithLink.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              'Insert Link'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
