/**
 * ContactProfilePanel.tsx - Contact Profile Sidebar Panel
 *
 * This component displays a comprehensive profile panel for a contact,
 * typically shown in the right sidebar of the contact detail page.
 * It provides quick access to view and edit all contact information.
 *
 * Features:
 * - Avatar with initials and contact name header
 * - Lifecycle stage selector (subscriber, lead, customer, etc.)
 * - Collapsible sections for different data categories
 * - Inline editing for tags, groups, and lead score
 * - Customer-specific section for automotive dealerships
 * - Social media links and address information
 *
 * Section structure:
 * 1. Header - Avatar, name, title, lifecycle stage
 * 2. Customer (automotive only) - Vehicle info, customer since date
 * 3. Contact Details - Email, phone, mobile
 * 4. Work - Job title, department, company
 * 5. Address - Full address with formatting
 * 6. Social - LinkedIn, Twitter links
 * 7. Tags - Interactive tag management
 * 8. Groups - Contact group memberships
 * 9. Lead Score - Score display and editor
 * 10. Notes - Link to notes tab
 * 11. About - Owner, source, timestamps
 *
 * @module ContactProfilePanel
 */

import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Mail,
  Phone,
  Smartphone,
  Building2,
  MapPin,
  Briefcase,
  Linkedin,
  Twitter,
  Calendar,
  Clock,
  Target,
  Tag,
  Users,
  MessageSquare,
  Plus,
  X,
  Loader2,
  Car,
  User,
  RefreshCw,
} from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { toast } from 'sonner'
import { cn } from '@/utils/cn'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CollapsibleProfileSection, ProfileField } from './CollapsibleProfileSection'
import { LeadScoreBadge, TagInput } from '@/components/contacts'
import {
  useUpdateContact,
  useAddContactTags,
  useRemoveContactTags,
  useContactTags,
  useContactGroups,
  useContactGroupsForContact,
  useAddContactsToGroup,
  useRemoveContactsFromGroup,
  useRefreshLeadScore,
} from '@/hooks/api'
import { ContactGroupDialog } from '@/components/contacts/ContactGroupDialog'
import { LIFECYCLE_STAGES, getLifecycleStageConfig } from '@/lib/constants'
import type { Contact, LifecycleStage } from '@/types/api'

/**
 * Props for the ContactProfilePanel component
 *
 * @property contact - The contact data to display
 * @property onEdit - Callback to open the edit contact dialog
 * @property className - Optional additional CSS classes
 */
interface ContactProfilePanelProps {
  contact: Contact
  onEdit: () => void
  className?: string
}

/**
 * Local type for contact group reference
 * Used for group membership display and management
 */
interface ContactGroup {
  id: string
  name: string
  color: string
}

/**
 * Props for the GroupsContent helper component
 *
 * @property groupsLoading - Whether groups are still loading
 * @property contactGroups - Array of groups the contact belongs to
 * @property onRemove - Callback to remove contact from a group
 * @property isRemoving - Whether a removal is in progress
 */
interface GroupsContentProps {
  groupsLoading: boolean
  contactGroups: ContactGroup[]
  onRemove: (groupId: string) => void
  isRemoving: boolean
}

/**
 * GroupsContent - Displays contact's group memberships
 *
 * Shows a list of colored pills for each group with remove buttons.
 * Handles loading and empty states.
 */
function GroupsContent({ groupsLoading, contactGroups, onRemove, isRemoving }: GroupsContentProps): React.ReactNode {
  if (groupsLoading) {
    return (
      <div className="flex items-center justify-center py-2">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (contactGroups.length === 0) {
    return <p className="text-sm text-muted-foreground">Not in any groups</p>
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {contactGroups.map((group) => (
        <div
          key={group.id}
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium bg-secondary"
          style={{ borderLeft: `3px solid ${group.color}` }}
        >
          <span>{group.name}</span>
          <button
            onClick={() => onRemove(group.id)}
            disabled={isRemoving}
            className="ml-0.5 rounded-full p-0.5 hover:bg-muted-foreground/20 disabled:opacity-50"
            aria-label={`Remove from ${group.name}`}
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ))}
    </div>
  )
}

/**
 * Props for the AddToGroupPopover helper component
 *
 * @property availableGroups - Groups the contact is NOT already in
 * @property onAddToGroup - Callback when a group is selected
 * @property onCreateNew - Callback to open create group dialog
 */
interface AddToGroupPopoverProps {
  availableGroups: ContactGroup[]
  onAddToGroup: (groupId: string) => void
  onCreateNew: () => void
}

/**
 * AddToGroupPopover - Dropdown for adding contact to a group
 *
 * Shows available groups (those the contact isn't in) and
 * an option to create a new group.
 */
function AddToGroupPopover({ availableGroups, onAddToGroup, onCreateNew }: AddToGroupPopoverProps): React.ReactNode {
  return (
    <div className="mt-2 rounded-md border bg-popover p-2 shadow-md">
      <div className="space-y-1">
        <p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Add to group</p>
        {availableGroups.length === 0 ? (
          <p className="px-2 py-1.5 text-sm text-muted-foreground">No groups available</p>
        ) : (
          availableGroups.map((group) => (
            <button
              key={group.id}
              onClick={() => onAddToGroup(group.id)}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent"
            >
              <div className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: group.color }} />
              <span className="truncate">{group.name}</span>
            </button>
          ))
        )}
        <div className="border-t my-1" />
        <button
          onClick={onCreateNew}
          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Create new group</span>
        </button>
      </div>
    </div>
  )
}

/**
 * ContactProfilePanel - Main contact profile sidebar component
 *
 * This is the primary component that orchestrates all the profile sections.
 * It manages state for inline editing and coordinates with various API hooks
 * to update contact data in real-time.
 *
 * Layout:
 * - Fixed header with avatar and lifecycle stage
 * - Scrollable content area with collapsible sections
 * - Each section can be expanded/collapsed independently
 */
export function ContactProfilePanel({ contact, onEdit, className }: ContactProfilePanelProps): React.ReactNode {
  // =========================================================================
  // LOCAL STATE
  // =========================================================================

  // Group management UI state
  const [isGroupDialogOpen, setIsGroupDialogOpen] = useState(false)
  const [addToGroupOpen, setAddToGroupOpen] = useState(false)

  // =========================================================================
  // API HOOKS
  // =========================================================================

  // Mutations for updating contact data
  const updateContactMutation = useUpdateContact()
  const addTagsMutation = useAddContactTags()
  const removeTagsMutation = useRemoveContactTags()

  // Queries for tags and groups data
  const { data: allTags } = useContactTags()
  const { data: allGroups = [] } = useContactGroups()
  const { data: contactGroups = [], isLoading: groupsLoading } = useContactGroupsForContact(contact.id)

  // Mutations for group membership changes
  const addToGroupMutation = useAddContactsToGroup()
  const removeFromGroupMutation = useRemoveContactsFromGroup()

  // Lead score refresh mutation
  const refreshLeadScoreMutation = useRefreshLeadScore()

  // Get color/label config for current lifecycle stage
  const stageConfig = getLifecycleStageConfig(contact.lifecycleStage)

  // =========================================================================
  // DERIVED STATE
  // =========================================================================

  // Determine which optional sections to show based on available data
  const hasAddress = contact.addressLine1 || contact.city || contact.country
  const hasSocial = contact.linkedinUrl || contact.twitterHandle
  const hasWorkInfo = contact.jobTitle || contact.department || contact.company

  // Check if contact is a customer (for automotive customer section)
  const isCustomer =
    contact.lifecycleStage === 'customer' || contact.lifecycleStage === 'evangelist' || !!contact.customerSince

  // Filter to groups the contact is NOT already in (for add-to-group dropdown)
  const availableGroups = useMemo(
    () => allGroups.filter((g) => !contactGroups.some((cg) => cg.id === g.id)),
    [allGroups, contactGroups]
  )

  // =========================================================================
  // EVENT HANDLERS
  // =========================================================================

  /**
   * Handle lifecycle stage change from dropdown
   * Updates the contact's lifecycle stage (subscriber -> lead -> customer, etc.)
   */
  async function handleLifecycleChange(stage: LifecycleStage): Promise<void> {
    try {
      await updateContactMutation.mutateAsync({ id: contact.id, data: { lifecycleStage: stage } })
      toast.success('Lifecycle stage updated')
    } catch {
      toast.error('Failed to update lifecycle stage')
    }
  }

  /**
   * Refresh lead score
   * Triggers backend to recalculate the score based on current data
   */
  async function handleRefreshLeadScore(): Promise<void> {
    try {
      await refreshLeadScoreMutation.mutateAsync(contact.id)
      toast.success('Lead score refreshed')
    } catch {
      toast.error('Failed to refresh lead score')
    }
  }

  /**
   * Handle tag changes from TagInput component
   *
   * Calculates the diff between current and new tags, then calls
   * the appropriate add/remove mutations. This allows for optimized
   * API calls (only changes are sent, not the full list).
   */
  async function handleTagsChange(newTags: string[]): Promise<void> {
    const currentTags = contact.tags || []
    const tagsToAdd = newTags.filter((t) => !currentTags.includes(t))
    const tagsToRemove = currentTags.filter((t) => !newTags.includes(t))

    try {
      if (tagsToAdd.length > 0) {
        await addTagsMutation.mutateAsync({ id: contact.id, tags: tagsToAdd })
      }
      if (tagsToRemove.length > 0) {
        await removeTagsMutation.mutateAsync({ id: contact.id, tags: tagsToRemove })
      }
    } catch {
      toast.error('Failed to update tags')
    }
  }

  /**
   * Add contact to a selected group
   * Closes the popover and shows appropriate feedback based on result
   */
  async function handleAddToGroup(groupId: string): Promise<void> {
    try {
      const result = await addToGroupMutation.mutateAsync({ groupId, contactIds: [contact.id] })
      setAddToGroupOpen(false)
      if (result.added > 0) {
        toast.success('Added to group')
      } else if (result.alreadyInGroup > 0) {
        toast.info('Contact is already in this group')
      }
    } catch {
      toast.error('Failed to add to group')
    }
  }

  /**
   * Remove contact from a group
   * Called when user clicks the X button on a group pill
   */
  async function handleRemoveFromGroup(groupId: string): Promise<void> {
    try {
      await removeFromGroupMutation.mutateAsync({ groupId, contactIds: [contact.id] })
      toast.success('Removed from group')
    } catch {
      toast.error('Failed to remove from group')
    }
  }

  return (
    <div className={cn('flex flex-col', className)}>
      {/* Header: Avatar + Name + Stage */}
      <div className="flex flex-col items-center text-center pb-4 border-b">
        <Avatar className="h-20 w-20 mb-3">
          <AvatarImage src="" />
          <AvatarFallback className="bg-primary/10 text-primary text-2xl font-medium">
            {contact.firstName[0]}
            {contact.lastName[0]}
          </AvatarFallback>
        </Avatar>
        <h2 className="text-lg font-semibold">
          {contact.firstName} {contact.lastName}
        </h2>
        {(contact.jobTitle || contact.company) && (
          <p className="text-sm text-muted-foreground mt-0.5">
            {contact.jobTitle}
            {contact.jobTitle && contact.company && ' at '}
            {contact.company?.name}
          </p>
        )}
        {/* Lifecycle Stage — hidden for NSA (Phase 8.6 terminology sweep).
            Lead/MQL/SQL/Customer/Evangelist is a marketing-funnel model that
            doesn't apply to a security firm. Underlying column stays so the
            generic-CRM upstream isn't disturbed; we just don't surface it. */}
        {false && (
        <div className="mt-3">
          <Select
            value={contact.lifecycleStage}
            onValueChange={(value) => handleLifecycleChange(value as LifecycleStage)}
            disabled={updateContactMutation.isPending}
          >
            <SelectTrigger className="w-[140px] h-7 text-xs">
              <SelectValue>
                <span className={cn('inline-flex rounded-full px-2 py-0.5 text-xs font-medium', stageConfig.bgClass)}>
                  {stageConfig.label}
                </span>
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {LIFECYCLE_STAGES.map((stage) => (
                <SelectItem key={stage.value} value={stage.value}>
                  <span className={cn('inline-flex rounded-full px-2 py-0.5 text-xs font-medium', stage.bgClass)}>
                    {stage.label}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        )}
        {/* placeholder to keep the surrounding JSX structure stable */}
        <div className="hidden">
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto py-2">
        {/* Customer Profile */}
        {isCustomer && (
          <>
            <CollapsibleProfileSection title="Customer" icon={User} defaultOpen={true}>
              <div className="space-y-3 pl-6">
                {contact.customerSince && (
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Customer since</span>
                    <span className="font-medium">{format(parseISO(contact.customerSince), 'MMM d, yyyy')}</span>
                  </div>
                )}
                {contact.currentVehicle && (
                  <Link
                    to={`/vehicles/${contact.currentVehicle.id}`}
                    className="flex items-start gap-3 p-2 -mx-2 rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <div className="rounded-lg bg-primary/10 p-2">
                      <Car className="h-4 w-4 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {contact.currentVehicle.year} {contact.currentVehicle.make} {contact.currentVehicle.model}
                      </p>
                      {contact.currentVehicle.registrationNo && (
                        <p className="text-xs text-muted-foreground">{contact.currentVehicle.registrationNo}</p>
                      )}
                    </div>
                  </Link>
                )}
                {!contact.currentVehicle && <p className="text-sm text-muted-foreground">No current vehicle</p>}
              </div>
            </CollapsibleProfileSection>
            <Separator />
          </>
        )}

        {/* Contact Details - Always Visible */}
        <CollapsibleProfileSection title="Contact Details" onEdit={onEdit} defaultOpen={true}>
          <div className="space-y-3 pl-6">
            {contact.email && (
              <ProfileField label="Email" value={contact.email} icon={Mail} href={`mailto:${contact.email}`} />
            )}
            {contact.phone && (
              <ProfileField label="Phone" value={contact.phone} icon={Phone} href={`tel:${contact.phone}`} />
            )}
            {contact.mobile && (
              <ProfileField label="Mobile" value={contact.mobile} icon={Smartphone} href={`tel:${contact.mobile}`} />
            )}
            {!contact.email && !contact.phone && !contact.mobile && (
              <p className="text-sm text-muted-foreground">No contact information</p>
            )}
          </div>
        </CollapsibleProfileSection>

        <Separator />

        {/* Work Info */}
        {hasWorkInfo && (
          <>
            <CollapsibleProfileSection title="Work" defaultOpen={false}>
              <div className="space-y-3 pl-6">
                {contact.jobTitle && <ProfileField label="Job Title" value={contact.jobTitle} icon={Briefcase} />}
                {contact.department && <ProfileField label="Department" value={contact.department} icon={Building2} />}
                {contact.company && (
                  <ProfileField
                    label="Company"
                    value={
                      <Link to={`/companies/${contact.company.id}`} className="hover:text-primary transition-colors">
                        {contact.company.name}
                      </Link>
                    }
                    icon={Building2}
                  />
                )}
              </div>
            </CollapsibleProfileSection>
            <Separator />
          </>
        )}

        {/* Address */}
        {hasAddress && (
          <>
            <CollapsibleProfileSection title="Address" defaultOpen={false}>
              <div className="pl-6">
                <div className="flex items-start gap-3">
                  <MapPin className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                  <div className="text-sm">
                    {contact.addressLine1 && <p>{contact.addressLine1}</p>}
                    {contact.addressLine2 && <p>{contact.addressLine2}</p>}
                    {(contact.city || contact.state || contact.postalCode) && (
                      <p>{[contact.city, contact.state, contact.postalCode].filter(Boolean).join(', ')}</p>
                    )}
                    {contact.country && <p>{contact.country}</p>}
                  </div>
                </div>
              </div>
            </CollapsibleProfileSection>
            <Separator />
          </>
        )}

        {/* Social */}
        {hasSocial && (
          <>
            <CollapsibleProfileSection title="Social" defaultOpen={false}>
              <div className="space-y-3 pl-6">
                {contact.linkedinUrl && (
                  <ProfileField
                    label="LinkedIn"
                    value={contact.linkedinUrl.replace(/^https?:\/\/(www\.)?linkedin\.com\/in\//, '')}
                    icon={Linkedin}
                    href={contact.linkedinUrl}
                  />
                )}
                {contact.twitterHandle && (
                  <ProfileField
                    label="Twitter"
                    value={contact.twitterHandle.startsWith('@') ? contact.twitterHandle : `@${contact.twitterHandle}`}
                    icon={Twitter}
                    href={`https://twitter.com/${contact.twitterHandle.replace(/^@/, '')}`}
                  />
                )}
              </div>
            </CollapsibleProfileSection>
            <Separator />
          </>
        )}

        {/* Tags */}
        <CollapsibleProfileSection title="Tags" icon={Tag} defaultOpen={true}>
          <div className="pl-6">
            <TagInput
              value={contact.tags || []}
              onChange={handleTagsChange}
              suggestions={allTags || []}
              placeholder="Add tag..."
              disabled={addTagsMutation.isPending || removeTagsMutation.isPending}
            />
          </div>
        </CollapsibleProfileSection>

        <Separator />

        {/* Groups */}
        <CollapsibleProfileSection title="Groups" icon={Users} defaultOpen={true} onAdd={() => setAddToGroupOpen(true)}>
          <div className="pl-6">
            <GroupsContent
              groupsLoading={groupsLoading}
              contactGroups={contactGroups}
              onRemove={handleRemoveFromGroup}
              isRemoving={removeFromGroupMutation.isPending}
            />

            {addToGroupOpen && (
              <AddToGroupPopover
                availableGroups={availableGroups}
                onAddToGroup={handleAddToGroup}
                onCreateNew={() => {
                  setAddToGroupOpen(false)
                  setIsGroupDialogOpen(true)
                }}
              />
            )}
          </div>
        </CollapsibleProfileSection>

        <Separator />

        {/* Lead Score (Automated) */}
        <CollapsibleProfileSection title="Lead Score" icon={Target} defaultOpen={true}>
          <div className="pl-6 space-y-2">
            <LeadScoreBadge
              score={contact.leadScore}
              breakdown={contact.leadScoreBreakdown}
              updatedAt={contact.leadScoreUpdatedAt}
            />
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-muted-foreground"
              onClick={handleRefreshLeadScore}
              disabled={refreshLeadScoreMutation.isPending}
            >
              {refreshLeadScoreMutation.isPending ? (
                <Loader2 className="h-3 w-3 mr-1.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3 w-3 mr-1.5" />
              )}
              Recalculate
            </Button>
          </div>
        </CollapsibleProfileSection>

        <Separator />

        {/* Notes Section - Just a preview, full notes in tab */}
        <CollapsibleProfileSection title="Notes" icon={MessageSquare} defaultOpen={false}>
          <div className="pl-6">
            <p className="text-sm text-muted-foreground">View and manage notes in the Notes tab.</p>
          </div>
        </CollapsibleProfileSection>

        <Separator />

        {/* About */}
        <CollapsibleProfileSection title="About" defaultOpen={false}>
          <div className="space-y-3 pl-6">
            <div>
              <p className="text-xs text-muted-foreground">Owner</p>
              <p className="text-sm">
                {contact.owner.firstName} {contact.owner.lastName}
              </p>
            </div>
            {contact.source && (
              <div>
                <p className="text-xs text-muted-foreground">Source</p>
                <p className="text-sm">{contact.source}</p>
              </div>
            )}
            <div className="flex items-center gap-3">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Created</p>
                <p className="text-sm">{format(parseISO(contact.createdAt), 'MMM d, yyyy')}</p>
              </div>
            </div>
            {contact.lastActivityAt && (
              <div className="flex items-center gap-3">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Last Activity</p>
                  <p className="text-sm">{format(parseISO(contact.lastActivityAt), 'MMM d, yyyy')}</p>
                </div>
              </div>
            )}
          </div>
        </CollapsibleProfileSection>
      </div>

      {/* Create Group Dialog */}
      <ContactGroupDialog open={isGroupDialogOpen} onOpenChange={setIsGroupDialogOpen} />
    </div>
  )
}
