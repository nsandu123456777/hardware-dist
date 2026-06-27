/**
 * Contacts.tsx - Stripe-Style Customer List with Smart Segments
 *
 * This is the main contacts/customers page featuring:
 * - Segment tabs for quick filtering (All, Hot Leads, Customers, etc.)
 * - Filter pills with dotted borders for attribute filtering
 * - Action toolbar (Copy, Export, Columns)
 * - Searchable, paginated contact table
 * - Multi-select for bulk operations
 *
 * Design inspired by Stripe's Customers page.
 *
 * @module ContactsPage
 */

import { useState, useMemo, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { PageContainer } from '@/components/layout'
import {
  Plus,
  MoreHorizontal,
  Building2,
  ChevronLeft,
  ChevronRight,
  Users,
  X,
  Check,
  Minus,
  SlidersHorizontal,
} from 'lucide-react'
import { useSearch } from '@/hooks/useSearch'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { PageTitle } from '@/components/ui/page-title'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, ClickableTableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '@/components/ui/dropdown-menu'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ColumnVisibilityMenu } from '@/components/ui/column-visibility-menu'
import { SegmentTabs } from '@/components/ui/segment-tabs'
import { FilterPill, FilterPillGroup } from '@/components/ui/filter-pill'
import {
  useContacts,
  useCreateContact,
  useDeleteContact,
  useContactGroups,
  useAddContactsToGroup,
  prefetchContacts,
} from '@/hooks/api'
import { useQueryClient } from '@tanstack/react-query'
import { TableSkeleton } from '@/components/ui/table-skeleton'
import { useBranches } from '@/hooks/api/useBranches'
import { useBranchFilter } from '@/hooks/useBranchFilter'
import {
  LifecycleStageBadge,
  LeadScoreBadge,
  ContactFormDialog,
  ContactGroupDialog,
  GroupDots,
  ActionToolbar,
} from '@/components/contacts'
import { useColumnVisibility, type ColumnConfig } from '@/hooks/useColumnVisibility'
import { LIFECYCLE_STAGES } from '@/lib/constants'
import { formatCurrency } from '@/lib/currency'
import { cn } from '@/lib/utils'
import { CONTACT_SEGMENTS, matchesSegmentFilter, getSegment } from '@/lib/contact-segments'
import { exportContactsToCsv, copyToClipboard } from '@/lib/export'
import type { ContactType, LifecycleStage, CreateContactData, ContactGroup } from '@/types/api'
import { useTenantLabels } from '@/hooks/useTenantLabels'

// Pagination options
const ITEMS_PER_PAGE_OPTIONS = [10, 20, 50, 100]

/**
 * Column configuration - automotive-focused defaults
 */
const CONTACTS_COLUMNS: ColumnConfig[] = [
  { id: 'name', label: 'Name', defaultVisible: true, alwaysVisible: true },
  { id: 'contact', label: 'Contact', defaultVisible: true },
  { id: 'lastActivity', label: 'Last Activity', defaultVisible: true },
  { id: 'totalRevenue', label: 'Revenue', defaultVisible: true },
  { id: 'stage', label: 'Stage', defaultVisible: true },
  // Secondary columns
  { id: 'company', label: 'Company', defaultVisible: false },
  { id: 'outstandingBalance', label: 'Outstanding', defaultVisible: false },
  { id: 'emailConsent', label: 'Consent', defaultVisible: false },
  { id: 'score', label: 'Score', defaultVisible: false },
  { id: 'tags', label: 'Tags', defaultVisible: false },
  { id: 'groups', label: 'Groups', defaultVisible: false },
  { id: 'owner', label: 'Owner', defaultVisible: false },
  { id: 'quoteValue', label: 'Quote Value', defaultVisible: false },
  { id: 'dealValue', label: 'Deal Value', defaultVisible: false },
]

export default function Contacts() {
  useDocumentTitle('Contacts')
  // URL search params for pagination and filtering
  const [searchParams, setSearchParams] = useSearchParams()

  // Debounced search
  const {
    query: _searchQuery,
    debouncedQuery: debouncedSearch,
    setQuery: setSearchQuery,
  } = useSearch({ syncToUrl: true })

  // Local state
  const [selectedContacts, setSelectedContacts] = useState<string[]>([])
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isGroupDialogOpen, setIsGroupDialogOpen] = useState(false)
  const [editingGroup, setEditingGroup] = useState<ContactGroup | null>(null)

  // Filter states
  const [emailFilter, setEmailFilter] = useState<string>('')
  const [nameFilter, setNameFilter] = useState<string>('')
  const [lifecycleFilter, setLifecycleFilter] = useState<LifecycleStage | undefined>()

  // NSA: contactType filter — defaults to 'client' for the demo (the most
  // common operational view). URL-synced so the chip selection survives
  // navigation. Pass `all` to show every contact regardless of type.
  const contactTypeParam = searchParams.get('contactType') ?? 'client'
  const contactTypeFilter: ContactType | undefined =
    contactTypeParam === 'all' ? undefined : (contactTypeParam as ContactType)
  const setContactTypeFilter = (next: ContactType | 'all') => {
    const params = new URLSearchParams(searchParams)
    params.set('contactType', next)
    params.delete('page')
    setSearchParams(params)
  }

  // Popover states
  const [emailPopoverOpen, setEmailPopoverOpen] = useState(false)
  const [namePopoverOpen, setNamePopoverOpen] = useState(false)
  const [stagePopoverOpen, setStagePopoverOpen] = useState(false)

  // Branch filter
  const {
    branchId: branchFilter,
    selectValue: branchSelectValue,
    handleSelectChange: handleBranchChange,
  } = useBranchFilter({
    onBranchChange: () => handlePageChange(1),
  })

  const queryClient = useQueryClient()

  // Branches for filter
  const { data: branchesData } = useBranches({ limit: 100 })
  const branches = branchesData?.data || []

  // Pagination from URL
  const page = parseInt(searchParams.get('page') || '1', 10)
  const limit = parseInt(searchParams.get('limit') || '20', 10)

  // Segment from URL
  const segment = searchParams.get('segment') || 'all'
  const currentSegment = getSegment(segment) || CONTACT_SEGMENTS[0]

  // Column visibility
  const { isColumnVisible, toggleColumn, resetToDefaults } = useColumnVisibility('contacts', CONTACTS_COLUMNS)

  // Group filter from URL
  const groupId = searchParams.get('groupId') || undefined

  // Fetch contacts
  const { data, isLoading, error } = useContacts({
    page,
    limit,
    search: debouncedSearch || undefined,
    lifecycleStage:
      lifecycleFilter ||
      (currentSegment.filter.lifecycleStage
        ? Array.isArray(currentSegment.filter.lifecycleStage)
          ? currentSegment.filter.lifecycleStage[0]
          : currentSegment.filter.lifecycleStage
        : undefined),
    contactType: contactTypeFilter,
    groupId,
    includeGroups: true,
    branchId: branchFilter,
  })

  // Fetch contact groups
  const { data: groups = [] } = useContactGroups()

  // Mutations
  const addToGroup = useAddContactsToGroup()
  const createMutation = useCreateContact()
  const deleteMutation = useDeleteContact()

  // Current group being filtered
  const currentGroup = groupId ? groups.find((g) => g.id === groupId) : null

  // Get contacts and apply client-side segment filtering
  const contacts = useMemo(() => {
    const allContacts = data?.data || []
    // Apply segment filter (client-side for now)
    if (segment === 'all' || !currentSegment.filter || Object.keys(currentSegment.filter).length === 0) {
      return allContacts
    }

    return allContacts.filter((contact) => matchesSegmentFilter(contact, currentSegment.filter))
  }, [data?.data, segment, currentSegment.filter])

  const pagination = data?.pagination

  // Build segment tabs with counts (counts are approximate for now)
  const segmentTabs = useMemo(() => {
    return CONTACT_SEGMENTS.map((seg) => ({
      value: seg.value,
      label: seg.label,
    }))
  }, [])

  // Selection handlers
  const toggleContact = (id: string) => {
    setSelectedContacts((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]))
  }

  const toggleAll = () => {
    if (selectedContacts.length === contacts.length) {
      setSelectedContacts([])
    } else {
      setSelectedContacts(contacts.map((c) => c.id))
    }
  }

  // CRUD handlers
  const handleCreateContact = async (data: CreateContactData) => {
    await createMutation.mutateAsync(data)
  }

  const handleDeleteContact = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id)
      toast.success('Contact deleted')
      setSelectedContacts((prev) => prev.filter((c) => c !== id))
    } catch {
      toast.error('Failed to delete contact')
    }
  }

  const handleBulkDelete = async () => {
    for (const id of selectedContacts) {
      try {
        await deleteMutation.mutateAsync(id)
      } catch {
        // Continue with others
      }
    }
    setSelectedContacts([])
    toast.success(`Deleted ${selectedContacts.length} contacts`)
  }

  // Group handlers
  const handleAddToGroup = async (groupIdToAdd: string) => {
    const group = groups.find((g) => g.id === groupIdToAdd)
    const groupName = group?.name || 'group'
    try {
      const result = await addToGroup.mutateAsync({
        groupId: groupIdToAdd,
        contactIds: selectedContacts,
      })
      if (result.added > 0 && result.alreadyInGroup > 0) {
        toast.success(
          `Added ${result.added} contact${result.added > 1 ? 's' : ''} to ${groupName} (${result.alreadyInGroup} already in group)`
        )
      } else if (result.added > 0) {
        toast.success(`Added ${result.added} contact${result.added > 1 ? 's' : ''} to ${groupName}`)
      } else if (result.alreadyInGroup > 0) {
        toast.info(`All selected contacts are already in ${groupName}`)
      }
      setSelectedContacts([])
    } catch {
      toast.error('Failed to add contacts to group')
    }
  }

  const handleSingleContactAddToGroup = async (contactId: string, groupIdToAdd: string) => {
    const group = groups.find((g) => g.id === groupIdToAdd)
    const groupName = group?.name || 'group'
    try {
      const result = await addToGroup.mutateAsync({
        groupId: groupIdToAdd,
        contactIds: [contactId],
      })
      if (result.added > 0) {
        toast.success(`Added to ${groupName}`)
      } else if (result.alreadyInGroup > 0) {
        toast.info(`Contact is already in ${groupName}`)
      }
    } catch {
      toast.error('Failed to add contact to group')
    }
  }

  // Navigation handlers
  const handleSegmentChange = (value: string) => {
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      newParams.set('segment', value)
      newParams.set('page', '1')
      return newParams
    })
    setSelectedContacts([])
  }

  const clearGroupFilter = () => {
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      newParams.delete('groupId')
      return newParams
    })
  }

  const handlePageChange = (newPage: number) => {
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      newParams.set('page', String(newPage))
      return newParams
    })
    setSelectedContacts([])
  }

  const handleLimitChange = (newLimit: string) => {
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      newParams.set('limit', newLimit)
      newParams.set('page', '1')
      return newParams
    })
    setSelectedContacts([])
  }

  // Pagination helpers
  const totalPages = pagination?.totalPages || 1
  const totalContacts = pagination?.total || 0

  const handlePrefetchPage = (targetPage: number) => {
    if (targetPage < 1 || targetPage > totalPages) return
    prefetchContacts(queryClient, {
      page: targetPage,
      limit,
      search: debouncedSearch || undefined,
      lifecycleStage: lifecycleFilter,
      groupId,
      includeGroups: true,
      branchId: branchFilter,
    })
  }

  // Selection state
  const allSelected = contacts.length > 0 && selectedContacts.length === contacts.length
  const someSelected = selectedContacts.length > 0 && selectedContacts.length < contacts.length

  // Action toolbar handlers
  const handleCopyEmails = useCallback(async () => {
    const emails = selectedContacts
      .map((id) => contacts.find((c) => c.id === id)?.email)
      .filter((e): e is string => Boolean(e))

    if (emails.length === 0) {
      toast.error('No emails to copy')
      return
    }

    const success = await copyToClipboard(emails.join(', '))
    if (success) {
      toast.success(`Copied ${emails.length} email${emails.length > 1 ? 's' : ''}`)
    } else {
      toast.error('Failed to copy emails')
    }
  }, [selectedContacts, contacts])

  const handleExport = useCallback(() => {
    const contactsToExport =
      selectedContacts.length > 0 ? contacts.filter((c) => selectedContacts.includes(c.id)) : contacts

    if (contactsToExport.length === 0) {
      toast.error('No contacts to export')
      return
    }

    exportContactsToCsv(contactsToExport, `contacts-${segment}-${new Date().toISOString().split('T')[0]}.csv`)
    toast.success(`Exported ${contactsToExport.length} contacts`)
  }, [contacts, selectedContacts, segment])

  // Format last activity
  const formatLastActivity = (date: string | Date | null | undefined) => {
    if (!date) return '—'
    const d = new Date(date)
    const now = new Date()
    const diffMs = now.getTime() - d.getTime()
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

    if (diffDays === 0) return 'Today'
    if (diffDays === 1) return 'Yesterday'
    if (diffDays < 7) return `${diffDays} days ago`
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`
    return `${Math.floor(diffDays / 365)} years ago`
  }

  // Error state
  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-destructive">Failed to load contacts. Please try again.</p>
      </div>
    )
  }

  return (
    <PageContainer className="space-y-4">
      {/* Page Header */}
      <PageTitle
        title={currentGroup ? currentGroup.name : 'Customers'}
        description={
          currentGroup ? `${currentGroup.memberCount ?? 0} contacts in this group` : 'Manage your customers and leads'
        }
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setIsGroupDialogOpen(true)}>
              <Users className="h-4 w-4 mr-2" />
              New Group
            </Button>
            <Button className="gap-2" onClick={() => setIsCreateDialogOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Customer
            </Button>
          </div>
        }
      />

      {/* Group Filter Indicator */}
      {currentGroup && (
        <div className="flex items-center gap-2">
          <Badge
            variant="secondary"
            className="flex items-center gap-1 py-1"
            style={{ borderLeft: `3px solid ${currentGroup.color}` }}
          >
            <Users className="h-3 w-3" />
            {currentGroup.name}
            <button onClick={clearGroupFilter} className="ml-1 hover:text-destructive">
              <X className="h-3 w-3" />
            </button>
          </Badge>
        </div>
      )}

      {/* R.8: Operational filter chips, tenant-aware labels. NSA sees
          All | Clients | Manpower | Inquiries | Vendors. Other tenants
          see All | Clients | Contractors | Leads | Vendors. The deprecated
          "Other" segment is omitted — operators should pick a real
          operational lens. Counts come from per-type list queries (limit=1)
          using the existing /contacts endpoint. */}
      <ContactTypeChips
        active={contactTypeParam || 'client'}
        onChange={setContactTypeFilter}
        branchId={branchFilter}
      />

      {/* Segment Tabs — hidden for NSA. The Hot Leads / VIP / At Risk
          segments are marketing-funnel concepts (lifecycleStage MQL/SQL/
          customer) that don't map onto a security operations business.
          NSA filters by contactType (chips above) — client / contractor /
          vendor — which is the operationally meaningful split. Re-enable
          per-tenant via feature flag if a generic-CRM tenant lands. */}
      {false && <SegmentTabs tabs={segmentTabs} value={segment} onValueChange={handleSegmentChange} />}

      {/* Filters & Actions Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: Filter Pills */}
        <FilterPillGroup className="flex-1">
          {/* Email Filter */}
          <Popover open={emailPopoverOpen} onOpenChange={setEmailPopoverOpen}>
            <PopoverTrigger asChild>
              <div>
                <FilterPill
                  label="Email"
                  value={emailFilter || undefined}
                  onClick={() => setEmailPopoverOpen(true)}
                  onClear={() => {
                    setEmailFilter('')
                    setSearchQuery('')
                  }}
                />
              </div>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-3" align="start">
              <div className="space-y-2">
                <label className="text-sm font-medium">Email contains</label>
                <Input
                  placeholder="Search by email..."
                  value={emailFilter}
                  onChange={(e) => setEmailFilter(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setSearchQuery(emailFilter)
                      setEmailPopoverOpen(false)
                    }
                  }}
                />
                <div className="flex justify-end gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEmailFilter('')
                      setEmailPopoverOpen(false)
                    }}
                  >
                    Clear
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setSearchQuery(emailFilter)
                      setEmailPopoverOpen(false)
                    }}
                  >
                    Apply
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>

          {/* Name Filter */}
          <Popover open={namePopoverOpen} onOpenChange={setNamePopoverOpen}>
            <PopoverTrigger asChild>
              <div>
                <FilterPill
                  label="Name"
                  value={nameFilter || undefined}
                  onClick={() => setNamePopoverOpen(true)}
                  onClear={() => {
                    setNameFilter('')
                    setSearchQuery('')
                  }}
                />
              </div>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-3" align="start">
              <div className="space-y-2">
                <label className="text-sm font-medium">Name contains</label>
                <Input
                  placeholder="Search by name..."
                  value={nameFilter}
                  onChange={(e) => setNameFilter(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setSearchQuery(nameFilter)
                      setNamePopoverOpen(false)
                    }
                  }}
                />
                <div className="flex justify-end gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setNameFilter('')
                      setNamePopoverOpen(false)
                    }}
                  >
                    Clear
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setSearchQuery(nameFilter)
                      setNamePopoverOpen(false)
                    }}
                  >
                    Apply
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>

          {/* Stage Filter */}
          <Popover open={stagePopoverOpen} onOpenChange={setStagePopoverOpen}>
            <PopoverTrigger asChild>
              <div>
                <FilterPill
                  label="Stage"
                  value={lifecycleFilter ? LIFECYCLE_STAGES.find((s) => s.value === lifecycleFilter)?.label : undefined}
                  onClick={() => setStagePopoverOpen(true)}
                  onClear={() => setLifecycleFilter(undefined)}
                />
              </div>
            </PopoverTrigger>
            <PopoverContent className="w-48 p-2" align="start">
              <div className="space-y-1">
                {LIFECYCLE_STAGES.map((stage) => (
                  <button
                    key={stage.value}
                    onClick={() => {
                      setLifecycleFilter(stage.value)
                      setStagePopoverOpen(false)
                      handlePageChange(1)
                    }}
                    className={cn(
                      'w-full text-left px-2 py-1.5 text-sm rounded-md transition-colors',
                      lifecycleFilter === stage.value ? 'bg-primary/10 text-primary' : 'hover:bg-muted'
                    )}
                  >
                    {stage.label}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>

          {/* Branch Filter */}
          {branches.length > 0 && (
            <Popover>
              <PopoverTrigger asChild>
                <div>
                  <FilterPill
                    label="Branch"
                    value={
                      branchSelectValue !== 'all' ? branches.find((b) => b.id === branchSelectValue)?.name : undefined
                    }
                    onClick={() => {}}
                    onClear={() => handleBranchChange('all')}
                  />
                </div>
              </PopoverTrigger>
              <PopoverContent className="w-48 p-2" align="start">
                <div className="space-y-1">
                  <button
                    onClick={() => handleBranchChange('all')}
                    className={cn(
                      'w-full text-left px-2 py-1.5 text-sm rounded-md transition-colors',
                      branchSelectValue === 'all' ? 'bg-primary/10 text-primary' : 'hover:bg-muted'
                    )}
                  >
                    All branches
                  </button>
                  {branches.map((branch) => (
                    <button
                      key={branch.id}
                      onClick={() => handleBranchChange(branch.id)}
                      className={cn(
                        'w-full text-left px-2 py-1.5 text-sm rounded-md transition-colors',
                        branchSelectValue === branch.id ? 'bg-primary/10 text-primary' : 'hover:bg-muted'
                      )}
                    >
                      {branch.name}
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          )}

          {/* More Filters */}
          <FilterPill label="More filters" icon={<SlidersHorizontal className="h-3.5 w-3.5" />} onClick={() => {}} />
        </FilterPillGroup>

        {/* Right: Action Toolbar */}
        <ActionToolbar
          selectedCount={selectedContacts.length}
          onCopy={handleCopyEmails}
          onExport={handleExport}
          columnMenu={
            <ColumnVisibilityMenu
              columns={CONTACTS_COLUMNS}
              isColumnVisible={isColumnVisible}
              toggleColumn={toggleColumn}
              resetToDefaults={resetToDefaults}
            />
          }
        />
      </div>

      {/* Bulk Actions Bar */}
      {selectedContacts.length > 0 && (
        <div className="flex items-center gap-4 rounded-lg border bg-muted/50 p-4">
          <span className="text-sm font-medium">{selectedContacts.length} selected</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm">
              Send Email
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <Users className="h-4 w-4 mr-1" />
                  Add to Group
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-48">
                {groups.length === 0 ? (
                  <DropdownMenuItem onClick={() => setIsGroupDialogOpen(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create a group first
                  </DropdownMenuItem>
                ) : (
                  <>
                    {groups.map((group) => (
                      <DropdownMenuItem key={group.id} onClick={() => handleAddToGroup(group.id)}>
                        <div className="h-3 w-3 rounded-full mr-2" style={{ backgroundColor: group.color }} />
                        {group.name}
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => setIsGroupDialogOpen(true)}>
                      <Plus className="h-4 w-4 mr-2" />
                      New Group
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button variant="outline" size="sm" className="text-destructive" onClick={handleBulkDelete}>
              Delete
            </Button>
          </div>
        </div>
      )}

      {/* Loading State */}
      {isLoading && <TableSkeleton rows={limit} columns={6} showHeader={true} showCheckbox={true} showActions={true} />}

      {/* Empty State */}
      {!isLoading && contacts.length === 0 && (
        <div className="flex flex-col items-center justify-center h-64 text-center">
          <p className="text-muted-foreground mb-4">No customers found</p>
          <Button onClick={() => setIsCreateDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add your first customer
          </Button>
        </div>
      )}

      {/* Contacts Table */}
      {!isLoading && contacts.length > 0 && (
        <div className="rounded-lg border overflow-x-auto">
          <Table className="relative">
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">
                  <Checkbox
                    checked={allSelected}
                    onCheckedChange={toggleAll}
                    aria-label="Select all"
                    {...(someSelected ? { 'data-state': 'indeterminate' } : {})}
                  />
                </TableHead>

                <TableHead>Customer</TableHead>

                {isColumnVisible('contact') && <TableHead className="hidden md:table-cell">Contact</TableHead>}

                {isColumnVisible('lastActivity') && (
                  <TableHead className="hidden md:table-cell">Last Activity</TableHead>
                )}

                {isColumnVisible('totalRevenue') && (
                  <TableHead className="text-right hidden md:table-cell">Revenue</TableHead>
                )}

                {isColumnVisible('stage') && <TableHead className="hidden lg:table-cell">Stage</TableHead>}

                {isColumnVisible('company') && <TableHead className="hidden lg:table-cell">Company</TableHead>}

                {isColumnVisible('outstandingBalance') && (
                  <TableHead className="text-right hidden lg:table-cell">Outstanding</TableHead>
                )}

                {isColumnVisible('emailConsent') && <TableHead className="hidden xl:table-cell">Consent</TableHead>}

                {isColumnVisible('score') && <TableHead className="hidden xl:table-cell">Score</TableHead>}

                {isColumnVisible('tags') && <TableHead className="hidden xl:table-cell">Tags</TableHead>}

                {isColumnVisible('groups') && <TableHead className="hidden xl:table-cell">Groups</TableHead>}

                {isColumnVisible('owner') && <TableHead className="hidden xl:table-cell">Owner</TableHead>}

                {isColumnVisible('quoteValue') && (
                  <TableHead className="text-right hidden xl:table-cell whitespace-nowrap">Quote Value</TableHead>
                )}

                {isColumnVisible('dealValue') && (
                  <TableHead className="text-right hidden xl:table-cell whitespace-nowrap">Deal Value</TableHead>
                )}

                <TableHead className="w-12 sticky right-0 bg-white relative before:absolute before:content-[''] before:right-full before:top-0 before:h-full before:w-6 before:bg-gradient-to-r before:from-transparent before:to-black/5 before:pointer-events-none"></TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {contacts.map((contact) => (
                <ClickableTableRow key={contact.id} to={`/contacts/${contact.id}`} className="group">
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selectedContacts.includes(contact.id)}
                      onCheckedChange={() => toggleContact(contact.id)}
                      aria-label={`Select ${contact.firstName} ${contact.lastName}`}
                    />
                  </TableCell>

                  {/* Customer (Name) */}
                  <TableCell className="whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <div>
                        <p className="flex items-center gap-1.5 font-medium whitespace-nowrap">
                          {contact.firstName} {contact.lastName}
                          {contact.contactType && (
                            <Badge
                              variant="outline"
                              className="text-[10px] font-normal capitalize text-muted-foreground"
                            >
                              {contact.contactType}
                            </Badge>
                          )}
                        </p>
                        <p className="text-sm text-muted-foreground whitespace-nowrap">{contact.email || 'No email'}</p>
                      </div>
                      {contact.primaryBranch && (
                        <Badge variant="outline" className="ml-2 shrink-0">
                          {contact.primaryBranch.code}
                        </Badge>
                      )}
                    </div>
                  </TableCell>

                  {/* Contact Info */}
                  {isColumnVisible('contact') && (
                    <TableCell className="hidden md:table-cell whitespace-nowrap">
                      {contact.phone ? (
                        <span className="text-sm text-muted-foreground">{contact.phone}</span>
                      ) : contact.email ? (
                        <span className="text-sm text-muted-foreground">{contact.email}</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  )}

                  {/* Last Activity */}
                  {isColumnVisible('lastActivity') && (
                    <TableCell className="hidden md:table-cell text-muted-foreground whitespace-nowrap">
                      {formatLastActivity(contact.lastActivityAt)}
                    </TableCell>
                  )}

                  {/* Total Revenue */}
                  {isColumnVisible('totalRevenue') && (
                    <TableCell className="text-right font-medium hidden md:table-cell whitespace-nowrap">
                      {formatCurrency(contact.totalRevenue)}
                    </TableCell>
                  )}

                  {/* Stage */}
                  {isColumnVisible('stage') && (
                    <TableCell className="hidden lg:table-cell whitespace-nowrap">
                      <LifecycleStageBadge stage={contact.lifecycleStage} />
                    </TableCell>
                  )}

                  {/* Company */}
                  {isColumnVisible('company') && (
                    <TableCell className="hidden lg:table-cell whitespace-nowrap">
                      {contact.company ? (
                        <div className="flex items-center gap-2">
                          <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
                          <span>{contact.company.name}</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  )}

                  {/* Outstanding Balance */}
                  {isColumnVisible('outstandingBalance') && (
                    <TableCell
                      className={cn(
                        'text-right font-medium hidden lg:table-cell whitespace-nowrap',
                        contact.outstandingBalance && Number(contact.outstandingBalance) > 0
                          ? 'text-orange-600'
                          : 'text-muted-foreground'
                      )}
                    >
                      {formatCurrency(contact.outstandingBalance)}
                    </TableCell>
                  )}

                  {/* Email Consent */}
                  {isColumnVisible('emailConsent') && (
                    <TableCell className="hidden xl:table-cell whitespace-nowrap">
                      {contact.emailConsent ? (
                        <Badge
                          variant="secondary"
                          className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                        >
                          <Check className="h-3 w-3 mr-1" />
                          Yes
                        </Badge>
                      ) : contact.doNotEmail ? (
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

                  {/* Lead Score */}
                  {isColumnVisible('score') && (
                    <TableCell className="hidden xl:table-cell whitespace-nowrap">
                      <LeadScoreBadge score={contact.leadScore ?? 0} showLabel={false} />
                    </TableCell>
                  )}

                  {/* Tags */}
                  {isColumnVisible('tags') && (
                    <TableCell className="hidden xl:table-cell whitespace-nowrap">
                      {contact.tags && contact.tags.length > 0 ? (
                        <div className="flex flex-nowrap gap-1">
                          {contact.tags.slice(0, 3).map((tag) => (
                            <Badge key={tag} variant="secondary" className="text-xs shrink-0">
                              {tag}
                            </Badge>
                          ))}
                          {contact.tags.length > 3 && (
                            <Badge variant="outline" className="text-xs shrink-0">
                              +{contact.tags.length - 3}
                            </Badge>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-sm">—</span>
                      )}
                    </TableCell>
                  )}

                  {/* Groups */}
                  {isColumnVisible('groups') && (
                    <TableCell className="hidden xl:table-cell whitespace-nowrap">
                      <GroupDots groups={contact.groups || []} />
                    </TableCell>
                  )}

                  {/* Owner */}
                  {isColumnVisible('owner') && (
                    <TableCell className="hidden xl:table-cell whitespace-nowrap">
                      <span className="text-sm text-muted-foreground">
                        {contact.owner?.firstName} {contact.owner?.lastName}
                      </span>
                    </TableCell>
                  )}

                  {/* Quote Value */}
                  {isColumnVisible('quoteValue') && (
                    <TableCell className="text-right font-medium hidden xl:table-cell whitespace-nowrap">
                      {formatCurrency(contact.quoteValuePending)}
                    </TableCell>
                  )}

                  {/* Deal Value */}
                  {isColumnVisible('dealValue') && (
                    <TableCell className="text-right font-medium hidden xl:table-cell whitespace-nowrap">
                      {formatCurrency(contact.dealPipelineValue)}
                    </TableCell>
                  )}

                  {/* Row Actions - sticky to right */}
                  <TableCell
                    onClick={(e) => e.stopPropagation()}
                    className="relative sticky right-0 bg-background group-hover:bg-muted/40 transition-colors before:absolute before:content-[''] before:right-full before:top-0 before:h-full before:w-6 before:bg-gradient-to-r before:from-transparent before:to-foreground/5 before:pointer-events-none"
                  >
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link to={`/contacts/${contact.id}`}>View Details</Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem>Edit</DropdownMenuItem>
                        <DropdownMenuItem>Send Email</DropdownMenuItem>
                        <DropdownMenuItem>Add Note</DropdownMenuItem>

                        <DropdownMenuSub>
                          <DropdownMenuSubTrigger>
                            <Users className="h-4 w-4 mr-2" />
                            Add to Group
                          </DropdownMenuSubTrigger>
                          <DropdownMenuSubContent className="w-48">
                            {groups.length === 0 ? (
                              <DropdownMenuItem onClick={() => setIsGroupDialogOpen(true)}>
                                <Plus className="h-4 w-4 mr-2" />
                                Create a group first
                              </DropdownMenuItem>
                            ) : (
                              <>
                                {groups.map((group) => (
                                  <DropdownMenuItem
                                    key={group.id}
                                    onClick={() => handleSingleContactAddToGroup(contact.id, group.id)}
                                  >
                                    <div
                                      className="h-3 w-3 rounded-full mr-2 shrink-0"
                                      style={{ backgroundColor: group.color }}
                                    />
                                    <span className="truncate">{group.name}</span>
                                  </DropdownMenuItem>
                                ))}
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => setIsGroupDialogOpen(true)}>
                                  <Plus className="h-4 w-4 mr-2" />
                                  New Group
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuSubContent>
                        </DropdownMenuSub>

                        <DropdownMenuSeparator />

                        <DropdownMenuItem className="text-destructive" onClick={() => handleDeleteContact(contact.id)}>
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </ClickableTableRow>
              ))}
            </TableBody>
          </Table>

          {/* Pagination */}
          {totalContacts > 0 && (
            <div className="flex items-center justify-between border-t px-4 py-3">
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
                    onMouseEnter={() => handlePrefetchPage(page - 1)}
                    onFocus={() => handlePrefetchPage(page - 1)}
                    disabled={page <= 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => handlePageChange(page + 1)}
                    onMouseEnter={() => handlePrefetchPage(page + 1)}
                    onFocus={() => handlePrefetchPage(page + 1)}
                    disabled={page >= totalPages}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Dialogs */}
      <ContactFormDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        mode="create"
        onSubmit={handleCreateContact}
        isSubmitting={createMutation.isPending}
      />

      <ContactGroupDialog
        open={isGroupDialogOpen}
        onOpenChange={(open) => {
          setIsGroupDialogOpen(open)
          if (!open) setEditingGroup(null)
        }}
        group={editingGroup}
      />
    </PageContainer>
  )
}

// R.8: Tenant-aware contact-type chips with live counts. Labels come from
// useTenantLabels — NSA sees Manpower/Inquiries; other tenants see
// Contractors/Leads. Counts are read from /contacts pagination meta.
function ContactTypeChips({
  active,
  onChange,
  branchId,
}: {
  active: string
  onChange: (next: ContactType | 'all') => void
  branchId?: string
}) {
  const labels = useTenantLabels()
  const baseParams = { page: 1, limit: 1, branchId }
  const allQ = useContacts(baseParams)
  const clientQ = useContacts({ ...baseParams, contactType: 'client' })
  const contractorQ = useContacts({ ...baseParams, contactType: 'contractor' })
  const leadQ = useContacts({ ...baseParams, contactType: 'lead' })
  const vendorQ = useContacts({ ...baseParams, contactType: 'vendor' })

  const options: { value: ContactType | 'all'; label: string; count: number | undefined }[] = [
    { value: 'all', label: 'All', count: allQ.data?.pagination?.total },
    { value: 'client', label: 'Clients', count: clientQ.data?.pagination?.total },
    { value: 'contractor', label: labels.contractorLabelPlural, count: contractorQ.data?.pagination?.total },
    { value: 'lead', label: labels.leadLabelPlural, count: leadQ.data?.pagination?.total },
    { value: 'vendor', label: 'Vendors', count: vendorQ.data?.pagination?.total },
  ]

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {options.map((opt) => {
        const isActive = active === opt.value
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
              isActive
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-input bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
            )}
          >
            <span>{opt.label}</span>
            {typeof opt.count === 'number' && (
              <span
                className={cn(
                  'inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1.5 text-[10px] font-semibold leading-none',
                  isActive ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground'
                )}
              >
                {opt.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
