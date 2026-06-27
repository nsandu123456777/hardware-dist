/**
 * ContactGroupDetail.tsx - Contact Group Detail Page with Member Management
 *
 * This page displays a single contact group with its members and provides
 * management functionality including:
 * - View and paginate through group members
 * - Bulk select and remove members (static groups only)
 * - Export members to CSV
 * - Email all members
 * - Edit or delete the group
 * - View and manage automations linked to this group
 *
 * The page handles two types of groups:
 * - Static groups: Members are manually added/removed
 * - Smart groups: Members are automatically determined by filter criteria
 *
 * For smart groups, manual member management is disabled and an info banner
 * explains that membership is determined by filter criteria.
 *
 * URL state:
 * - Pagination (page, limit) is stored in URL query params
 * - This allows bookmarking and sharing specific pages of members
 *
 * @module ContactGroupDetailPage
 */

import { useState } from 'react'
import { Link, useParams, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Users,
  Mail,
  Download,
  MoreHorizontal,
  Pencil,
  Trash2,
  Loader2,
  AlertCircle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Building2,
  UserMinus,
  Sparkles,
  Check,
  X,
  Minus,
  Phone,
} from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/currency'
import { PageContainer } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import {
  useContactGroup,
  useDeleteContactGroup,
  useRemoveContactsFromGroup,
  useExportContactGroupMembers,
} from '@/hooks/api'
import { useColumnVisibility, type ColumnConfig } from '@/hooks/useColumnVisibility'
import { ContactGroupDialog } from '@/components/contacts'
import { LifecycleStageBadge, LeadScoreBadge } from '@/components/contacts'
import { Badge } from '@/components/ui/badge'
import { ColumnVisibilityMenu } from '@/components/ui/column-visibility-menu'
import GroupAutomationsList from '@/components/contacts/GroupAutomationsList'
import type { ContactGroupMember } from '@/types/api'

/**
 * Available options for items per page in pagination
 */
const ITEMS_PER_PAGE_OPTIONS = [10, 20, 50, 100]

/**
 * Column configuration for the contact group members table
 *
 * Similar to the contacts list page but includes group-specific columns
 * like "Added" date (when the contact was added to the group).
 *
 * Each group has its own column visibility preferences stored with
 * a unique key: `contact_group_${groupId}`
 */
const CONTACT_GROUP_COLUMNS: ColumnConfig[] = [
  { id: 'name', label: 'Name', defaultVisible: true, alwaysVisible: true },
  { id: 'company', label: 'Company', defaultVisible: true, alwaysVisible: true },
  { id: 'contact', label: 'Contact', defaultVisible: true },
  { id: 'totalRevenue', label: 'Revenue', defaultVisible: true },
  { id: 'outstandingBalance', label: 'Outstanding', defaultVisible: true },
  { id: 'emailConsent', label: 'Consent', defaultVisible: true },
  { id: 'stage', label: 'Stage', defaultVisible: false },
  { id: 'score', label: 'Score', defaultVisible: false },
  { id: 'tags', label: 'Tags', defaultVisible: false },
  { id: 'jobTitle', label: 'Job Title', defaultVisible: false },
  { id: 'owner', label: 'Owner', defaultVisible: false },
  { id: 'quoteValue', label: 'Quote Value', defaultVisible: false },
  { id: 'dealValue', label: 'Deal Value', defaultVisible: false },
  { id: 'activeSequences', label: 'Sequences', defaultVisible: false },
  { id: 'added', label: 'Added', defaultVisible: false },
]

/**
 * ContactGroupDetail - Main contact group detail page component
 *
 * This component orchestrates the entire group detail view including:
 * - Data fetching with pagination
 * - Member selection for bulk operations
 * - Export, email, and management functionality
 * - Confirmation dialogs for destructive actions
 *
 * Route: /contacts/groups/:id
 */
export default function ContactGroupDetail() {
  // Get group ID from URL params
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  // Parse pagination parameters from URL
  // Defaults: page 1, 20 items per page
  const page = parseInt(searchParams.get('page') || '1', 10)
  const limit = parseInt(searchParams.get('limit') || '20', 10)

  // Local state for UI interactions
  const [selectedMembers, setSelectedMembers] = useState<Set<string>>(new Set()) // Set of selected contact IDs
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false) // Delete group confirmation dialog
  const [editDialogOpen, setEditDialogOpen] = useState(false) // Edit group modal
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false) // Remove members confirmation dialog

  // Column visibility hook - unique storage key per group
  // This allows different column preferences for different groups
  const { isColumnVisible, toggleColumn, resetToDefaults } = useColumnVisibility(
    `contact_group_${id}`,
    CONTACT_GROUP_COLUMNS
  )

  // API hooks for data fetching and mutations
  const { data: group, isLoading, error } = useContactGroup(id || '', { page, limit })
  const deleteGroupMutation = useDeleteContactGroup()
  const removeContactsMutation = useRemoveContactsFromGroup()
  const exportMembersMutation = useExportContactGroupMembers()

  // Pagination helpers extracted from API response
  const totalPages = group?.pagination?.totalPages || 1
  const totalMembers = group?.pagination?.total || 0

  /**
   * Handle page change in pagination
   * Updates URL param and clears selection (since we're on a new page)
   */
  const handlePageChange = (newPage: number) => {
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      newParams.set('page', String(newPage))
      return newParams
    })
    setSelectedMembers(new Set())
  }

  /**
   * Handle changing the number of items per page
   * Resets to page 1 when changing limit to avoid invalid page numbers
   */
  const handleLimitChange = (newLimit: string) => {
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      newParams.set('limit', newLimit)
      newParams.set('page', '1')
      return newParams
    })
    setSelectedMembers(new Set())
  }

  /**
   * Handle select all checkbox
   * When checked: select all members on current page
   * When unchecked: clear all selections
   */
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedMembers(new Set(group?.members.map((m) => m.contactId) || []))
    } else {
      setSelectedMembers(new Set())
    }
  }

  /**
   * Handle individual member selection toggle
   * Uses Set for efficient add/delete operations
   */
  const handleSelectMember = (contactId: string, checked: boolean) => {
    const newSelected = new Set(selectedMembers)
    if (checked) {
      newSelected.add(contactId)
    } else {
      newSelected.delete(contactId)
    }
    setSelectedMembers(newSelected)
  }

  /**
   * Handle deleting the entire group
   * Shows success/error toast and navigates to contacts list on success
   * Note: This only deletes the group, not the contacts in it
   */
  const handleDeleteGroup = async () => {
    if (!id) return
    try {
      await deleteGroupMutation.mutateAsync(id)
      toast.success('Group deleted successfully')
      navigate('/contacts')
    } catch {
      toast.error('Failed to delete group')
    }
  }

  /**
   * Handle removing selected members from the group
   * Only available for static groups (not smart groups)
   * Note: This removes the association, not the contacts themselves
   */
  const handleRemoveSelected = async () => {
    if (!id || selectedMembers.size === 0) return
    try {
      const result = await removeContactsMutation.mutateAsync({
        groupId: id,
        contactIds: Array.from(selectedMembers),
      })
      toast.success(`Removed ${result.removed} contact${result.removed !== 1 ? 's' : ''} from group`)
      setSelectedMembers(new Set())
      setRemoveConfirmOpen(false)
    } catch {
      toast.error('Failed to remove contacts from group')
    }
  }

  /**
   * Handle exporting group members to CSV
   * Creates a downloadable file with member data
   */
  const handleExport = async () => {
    if (!id) return
    try {
      const response = await exportMembersMutation.mutateAsync(id)
      // Create a blob from the CSV data
      const blob = new Blob([response.data], { type: 'text/csv' })
      const url = window.URL.createObjectURL(blob)

      // Create a temporary link element to trigger download
      const link = document.createElement('a')
      link.href = url

      // Extract filename from Content-Disposition header or use default
      const contentDisposition = response.headers['content-disposition']
      const filenameMatch = contentDisposition?.match(/filename="(.+)"/)
      link.download = filenameMatch ? filenameMatch[1] : `${group?.name || 'group'}_members.csv`

      // Trigger download and clean up
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)

      toast.success('Export started')
    } catch {
      toast.error('Failed to export members')
    }
  }

  /**
   * Handle emailing all group members
   * Opens the user's email client with all member emails in BCC
   * BCC is used for privacy - recipients can't see each other's addresses
   */
  const handleEmailAll = () => {
    if (!group?.members.length) return
    // Filter members who have email addresses and join them with commas
    const emails = group.members
      .filter((m) => m.contact.email)
      .map((m) => m.contact.email)
      .join(',')
    if (emails) {
      // Open default email client with BCC recipients
      window.location.href = `mailto:?bcc=${emails}`
    } else {
      toast.error('No members have email addresses')
    }
  }

  // Loading state - show spinner while group data is loading
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  // Error state - show message if group not found or fetch failed
  if (error || !group) {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-center">
        <AlertCircle className="h-12 w-12 text-destructive mb-4" />
        <h3 className="text-lg font-medium">Group not found</h3>
        <p className="text-muted-foreground mt-2">The contact group you&apos;re looking for doesn&apos;t exist.</p>
        <Button variant="outline" className="mt-4" asChild>
          <Link to="/contacts">Back to Contacts</Link>
        </Button>
      </div>
    )
  }

  // Selection state helpers for checkbox styling
  const allSelected = group.members.length > 0 && selectedMembers.size === group.members.length
  const someSelected = selectedMembers.size > 0 && selectedMembers.size < group.members.length

  return (
    <PageContainer className="space-y-6">
      {/* Back Link */}
      {/* Simple text link to return to contacts list */}
      <Link
        to="/contacts"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Contacts
      </Link>

      {/* Header Section */}
      {/* Contains group icon, name, description, stats, and action buttons */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        {/* Left side: Group icon and info */}
        <div className="flex items-start gap-4">
          {/* Group icon - color matches group color with light background */}
          {/* Smart groups show sparkles icon, static groups show users icon */}
          <div
            className="flex h-14 w-14 items-center justify-center rounded-lg"
            style={{ backgroundColor: group.color + '20' }}
          >
            {group.type === 'smart' ? (
              <Sparkles className="h-7 w-7" style={{ color: group.color }} />
            ) : (
              <Users className="h-7 w-7" style={{ color: group.color }} />
            )}
          </div>
          <div>
            {/* Group name with color indicator and smart badge */}
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold">{group.name}</h1>
              {/* Small colored dot matching the group's color */}
              <div className="h-3 w-3 rounded-full" style={{ backgroundColor: group.color }} />
              {/* Badge for smart groups */}
              {group.type === 'smart' && (
                <span className="inline-flex items-center gap-1 text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full dark:bg-amber-900 dark:text-amber-200">
                  <Sparkles className="h-3 w-3" />
                  Smart Group
                </span>
              )}
            </div>

            {/* Group description with tooltip for long text */}
            {group.description ? (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <p className="text-sm text-muted-foreground max-w-md truncate cursor-help">{group.description}</p>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="max-w-sm">
                    <p>{group.description}</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            ) : (
              <p className="text-sm text-muted-foreground">No description</p>
            )}

            {/* Stats row: member count and creation date */}
            <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Users className="h-4 w-4" />
                {totalMembers} member{totalMembers !== 1 ? 's' : ''}
              </span>
              <span className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                Created {format(parseISO(group.createdAt), 'MMM d, yyyy')}
              </span>
            </div>
          </div>
        </div>

        {/* Right side: Action buttons */}
        <div className="flex gap-2">
          {/* Email all button - opens email client with BCC */}
          <Button variant="outline" size="sm" onClick={handleEmailAll} disabled={totalMembers === 0}>
            <Mail className="mr-2 h-4 w-4" />
            Email All
          </Button>

          {/* Export button - downloads CSV file */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            disabled={totalMembers === 0 || exportMembersMutation.isPending}
          >
            {exportMembersMutation.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            Export
          </Button>

          {/* Column visibility menu */}
          <ColumnVisibilityMenu
            columns={CONTACT_GROUP_COLUMNS}
            isColumnVisible={isColumnVisible}
            toggleColumn={toggleColumn}
            resetToDefaults={resetToDefaults}
          />

          {/* More actions dropdown (edit, delete) */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setEditDialogOpen(true)}>
                <Pencil className="mr-2 h-4 w-4" />
                Edit Group
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive" onClick={() => setDeleteConfirmOpen(true)}>
                <Trash2 className="mr-2 h-4 w-4" />
                Delete Group
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Bulk Actions Bar */}
      {/* Only visible when members are selected AND group is not smart */}
      {/* Smart groups don't allow manual member management */}
      {selectedMembers.size > 0 && group.type !== 'smart' && (
        <div className="flex items-center gap-4 rounded-lg border bg-muted/50 p-3">
          <span className="text-sm font-medium">{selectedMembers.size} selected</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRemoveConfirmOpen(true)}
            disabled={removeContactsMutation.isPending}
          >
            <UserMinus className="mr-2 h-4 w-4" />
            Remove from Group
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setSelectedMembers(new Set())}>
            Clear selection
          </Button>
        </div>
      )}

      {/* Smart Group Info Banner */}
      {/* Explains that smart groups have automatic membership */}
      {group.type === 'smart' && (
        <div className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950">
          <Sparkles className="h-5 w-5 text-amber-600 shrink-0" />
          <div className="text-sm">
            <span className="font-medium text-amber-800 dark:text-amber-200">This is a Smart Group.</span>{' '}
            <span className="text-amber-700 dark:text-amber-300">
              Members are automatically determined by filter criteria. You cannot manually add or remove contacts.
            </span>
          </div>
        </div>
      )}

      {/* Members Table */}
      {/* Displays all group members with configurable columns */}
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              {/* Selection checkbox - only for static groups */}
              {group.type !== 'smart' && (
                <TableHead className="w-12">
                  <Checkbox
                    checked={allSelected}
                    onCheckedChange={handleSelectAll}
                    aria-label="Select all"
                    {...(someSelected ? { 'data-state': 'indeterminate' } : {})}
                  />
                </TableHead>
              )}
              <TableHead>Name</TableHead>
              {isColumnVisible('company') && <TableHead>Company</TableHead>}
              {isColumnVisible('contact') && <TableHead className="hidden md:table-cell">Contact</TableHead>}
              {isColumnVisible('totalRevenue') && (
                <TableHead className="text-right hidden md:table-cell">Revenue</TableHead>
              )}
              {isColumnVisible('outstandingBalance') && (
                <TableHead className="text-right hidden md:table-cell">Outstanding</TableHead>
              )}
              {isColumnVisible('emailConsent') && <TableHead className="hidden md:table-cell">Consent</TableHead>}
              {isColumnVisible('stage') && <TableHead className="hidden lg:table-cell">Stage</TableHead>}
              {isColumnVisible('score') && <TableHead className="hidden lg:table-cell">Score</TableHead>}
              {isColumnVisible('tags') && <TableHead className="hidden xl:table-cell">Tags</TableHead>}
              {isColumnVisible('jobTitle') && <TableHead className="hidden md:table-cell">Job Title</TableHead>}
              {isColumnVisible('owner') && <TableHead className="hidden xl:table-cell">Owner</TableHead>}
              {isColumnVisible('quoteValue') && (
                <TableHead className="text-right hidden xl:table-cell">Quote Value</TableHead>
              )}
              {isColumnVisible('dealValue') && (
                <TableHead className="text-right hidden xl:table-cell">Deal Value</TableHead>
              )}
              {isColumnVisible('activeSequences') && (
                <TableHead className="text-right hidden xl:table-cell">Sequences</TableHead>
              )}
              {/* For smart groups, "Added" shows when contact was created (matched criteria) */}
              {/* For static groups, "Added" shows when contact was added to the group */}
              {isColumnVisible('added') && <TableHead>{group.type === 'smart' ? 'Created' : 'Added'}</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {/* Empty state - different messages for smart vs static groups */}
            {group.members.length === 0 ? (
              <TableRow>
                <TableCell colSpan={15} className="h-32 text-center">
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    {group.type === 'smart' ? (
                      <>
                        <Sparkles className="h-8 w-8" />
                        <p>No contacts match the filter criteria</p>
                        <p className="text-sm">Try adjusting the filter conditions in group settings</p>
                      </>
                    ) : (
                      <>
                        <Users className="h-8 w-8" />
                        <p>No members in this group yet</p>
                        <Button variant="link" size="sm" asChild>
                          <Link to="/contacts">Add contacts from the Contacts page</Link>
                        </Button>
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              // Render a row for each group member
              group.members.map((member: ContactGroupMember) => (
                <TableRow key={member.id}>
                  {/* Checkbox - only for non-smart groups */}
                  {group.type !== 'smart' && (
                    <TableCell>
                      <Checkbox
                        checked={selectedMembers.has(member.contactId)}
                        onCheckedChange={(checked) => handleSelectMember(member.contactId, checked as boolean)}
                        aria-label={`Select ${member.contact.firstName} ${member.contact.lastName}`}
                      />
                    </TableCell>
                  )}

                  {/* Name with Avatar - always visible */}
                  <TableCell>
                    <Link to={`/contacts/${member.contactId}`} className="flex items-center gap-3 hover:text-primary">
                      <Avatar className="h-9 w-9">
                        <AvatarFallback className="bg-primary/10 text-primary text-sm">
                          {member.contact.firstName?.[0] || ''}
                          {member.contact.lastName?.[0] || ''}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium">
                          {member.contact.firstName} {member.contact.lastName}
                        </p>
                        {/* Show email on mobile where contact column is hidden */}
                        <p className="text-sm text-muted-foreground md:hidden">{member.contact.email || 'No email'}</p>
                      </div>
                    </Link>
                  </TableCell>

                  {/* Company - with link to company detail */}
                  {isColumnVisible('company') && (
                    <TableCell>
                      {member.contact.company ? (
                        <Link
                          to={`/companies/${member.contact.company.id}`}
                          className="flex items-center gap-2 text-muted-foreground hover:text-primary"
                        >
                          <Building2 className="h-4 w-4" />
                          <span>{member.contact.company.name}</span>
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  )}

                  {/* Contact info (email and phone) */}
                  {isColumnVisible('contact') && (
                    <TableCell className="hidden md:table-cell">
                      <div className="space-y-1">
                        {member.contact.email && (
                          <div className="flex items-center gap-2 text-sm">
                            <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                            <a
                              href={`mailto:${member.contact.email}`}
                              className="text-muted-foreground hover:text-primary"
                            >
                              {member.contact.email}
                            </a>
                          </div>
                        )}
                        {member.contact.phone && (
                          <div className="flex items-center gap-2 text-sm">
                            <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="text-muted-foreground">{member.contact.phone}</span>
                          </div>
                        )}
                      </div>
                    </TableCell>
                  )}

                  {/* Total Revenue */}
                  {isColumnVisible('totalRevenue') && (
                    <TableCell className="text-right font-medium hidden md:table-cell">
                      {formatCurrency(member.contact.totalRevenue)}
                    </TableCell>
                  )}

                  {/* Outstanding Balance - orange when > 0 */}
                  {isColumnVisible('outstandingBalance') && (
                    <TableCell
                      className={cn(
                        'text-right font-medium hidden md:table-cell',
                        member.contact.outstandingBalance && member.contact.outstandingBalance > 0
                          ? 'text-orange-600'
                          : 'text-muted-foreground'
                      )}
                    >
                      {formatCurrency(member.contact.outstandingBalance)}
                    </TableCell>
                  )}

                  {/* Email Consent - colored badges */}
                  {isColumnVisible('emailConsent') && (
                    <TableCell className="hidden md:table-cell">
                      {member.contact.emailConsent ? (
                        <Badge
                          variant="secondary"
                          className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                        >
                          <Check className="h-3 w-3 mr-1" />
                          Yes
                        </Badge>
                      ) : member.contact.doNotEmail ? (
                        <Badge variant="destructive">
                          <X className="h-3 w-3 mr-1" />
                          DNE
                        </Badge>
                      ) : (
                        <Badge variant="secondary">
                          <Minus className="h-3 w-3 mr-1" />
                          No
                        </Badge>
                      )}
                    </TableCell>
                  )}

                  {/* Lifecycle Stage */}
                  {isColumnVisible('stage') && (
                    <TableCell className="hidden lg:table-cell">
                      <LifecycleStageBadge stage={member.contact.lifecycleStage} />
                    </TableCell>
                  )}

                  {/* Lead Score */}
                  {isColumnVisible('score') && (
                    <TableCell className="hidden lg:table-cell">
                      <LeadScoreBadge score={member.contact.leadScore ?? 0} showLabel={false} />
                    </TableCell>
                  )}

                  {/* Tags - shows first 3 with overflow indicator */}
                  {isColumnVisible('tags') && (
                    <TableCell className="hidden xl:table-cell">
                      {member.contact.tags && member.contact.tags.length > 0 ? (
                        <div className="flex flex-wrap gap-1 max-w-[200px]">
                          {member.contact.tags.slice(0, 3).map((tag) => (
                            <Badge key={tag} variant="secondary" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                          {member.contact.tags.length > 3 && (
                            <Badge variant="outline" className="text-xs">
                              +{member.contact.tags.length - 3}
                            </Badge>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-sm">—</span>
                      )}
                    </TableCell>
                  )}

                  {/* Job Title */}
                  {isColumnVisible('jobTitle') && (
                    <TableCell className="hidden md:table-cell">
                      <span className="text-muted-foreground">{member.contact.jobTitle || '—'}</span>
                    </TableCell>
                  )}

                  {/* Owner */}
                  {isColumnVisible('owner') && (
                    <TableCell className="hidden xl:table-cell">
                      <span className="text-sm text-muted-foreground">
                        {member.contact.owner?.firstName} {member.contact.owner?.lastName}
                      </span>
                    </TableCell>
                  )}

                  {/* Quote Value */}
                  {isColumnVisible('quoteValue') && (
                    <TableCell className="text-right font-medium hidden xl:table-cell">
                      {formatCurrency(member.contact.quoteValuePending)}
                    </TableCell>
                  )}

                  {/* Deal Value */}
                  {isColumnVisible('dealValue') && (
                    <TableCell className="text-right font-medium hidden xl:table-cell">
                      {formatCurrency(member.contact.dealPipelineValue)}
                    </TableCell>
                  )}

                  {/* Active Sequences */}
                  {isColumnVisible('activeSequences') && (
                    <TableCell className="text-right hidden xl:table-cell">
                      <span
                        className={cn(
                          'tabular-nums',
                          member.contact.activeSequencesCount && member.contact.activeSequencesCount > 0
                            ? 'text-foreground'
                            : 'text-muted-foreground'
                        )}
                      >
                        {member.contact.activeSequencesCount ?? 0}
                      </span>
                    </TableCell>
                  )}

                  {/* Added date - when contact was added to group */}
                  {isColumnVisible('added') && (
                    <TableCell>
                      <span className="text-muted-foreground text-sm">
                        {format(parseISO(member.addedAt), 'MMM d, yyyy')}
                      </span>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {/* Pagination Controls */}
        {totalMembers > 0 && (
          <div className="flex items-center justify-between border-t px-4 py-3">
            {/* Rows per page selector */}
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>Rows per page:</span>
              <Select value={String(limit)} onValueChange={handleLimitChange}>
                <SelectTrigger className="w-16 h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ITEMS_PER_PAGE_OPTIONS.map((opt) => (
                    <SelectItem key={opt} value={String(opt)}>
                      {opt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Page navigation */}
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => handlePageChange(page - 1)}
                  disabled={page <= 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => handlePageChange(page + 1)}
                  disabled={page >= totalPages}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Automations Section */}
      {/* Shows and manages automations linked to this group */}
      <GroupAutomationsList groupId={id || ''} groupName={group.name} />

      {/* Delete Group Confirmation Dialog */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Group</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &quot;{group.name}&quot;? This will remove the group but will not delete
              the {totalMembers} contact{totalMembers !== 1 ? 's' : ''} in it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteGroup}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteGroupMutation.isPending}
            >
              {deleteGroupMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete Group'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Remove Members Confirmation Dialog */}
      <AlertDialog open={removeConfirmOpen} onOpenChange={setRemoveConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove from Group</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove {selectedMembers.size} contact{selectedMembers.size !== 1 ? 's' : ''} from
              &quot;{group.name}&quot;? The contacts will not be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleRemoveSelected} disabled={removeContactsMutation.isPending}>
              {removeContactsMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Removing...
                </>
              ) : (
                'Remove'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Edit Group Dialog */}
      {/* Reuses ContactGroupDialog component in edit mode */}
      <ContactGroupDialog open={editDialogOpen} onOpenChange={setEditDialogOpen} group={group} />
    </PageContainer>
  )
}
