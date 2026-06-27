/**
 * ContactDetail.tsx - Contact Detail Page with Tabbed Interface
 *
 * This page provides a comprehensive view of a single contact with:
 * - Two-column layout (profile panel + tabbed content)
 * - Multiple tabs for different data views (overview, deals, test drives, service, etc.)
 * - Floating action button for quick actions
 * - Modal dialogs for editing contact and creating activities
 *
 * Layout structure:
 * - Header: Back button, contact name, action buttons
 * - Left sidebar: Contact profile panel (hidden on mobile)
 * - Main content: Tabbed interface with automotive-focused data views
 * - FAB: Floating action button with quick actions
 *
 * URL state:
 * - Tab selection is stored in URL query param (?tab=overview)
 * - This allows bookmarking specific tabs and using browser back/forward
 *
 * @module ContactDetailPage
 */

import { useState, useEffect, useMemo, useCallback } from 'react'
import { Link, useParams, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Mail,
  Loader2,
  AlertCircle,
  Trash2,
  Pencil,
  Plus,
  MessageSquare,
  CheckSquare,
  PhoneCall,
  Video,
  Briefcase,
  Upload,
  FileText,
  Calendar,
} from 'lucide-react'
import { toast } from 'sonner'
import { PageContainer } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { AnimatedTabs } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { DateTimePicker } from '@/components/ui/date-picker'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { FloatingActionButton, type FABAction } from '@/components/ui/floating-action-button'
import {
  ContactProfilePanel,
  CustomerOverviewTab,
  SecurityContactOverview,
  DealsTab,
  ActivityTab,
  InvoicesQuotesTab,
  ConversationsTab,
  ServiceHistoryTab,
  TestDrivesTab,
} from '@/components/contact-detail'
import { ContactFormDialog } from '@/components/contacts'
import { useContact, useUpdateContact, useDeleteContact, useActivities, useCreateActivity, useDeals } from '@/hooks/api'
import { useTenantLabels } from '@/hooks/useTenantLabels'
import { useRecentlyVisited } from '@/hooks/useRecentlyVisited'
import type { ActivityType, Priority, CreateActivityData, Contact, Activity, Deal } from '@/types/api'

/**
 * Helper function to capitalize the first letter of a string
 * Used for displaying activity types in UI (e.g., "note" → "Note")
 */
function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1)
}

/**
 * Tab configuration for contact detail page.
 * Test Drives + Service are automotive-only and are filtered out for
 * security/manpower tenants (see TABS useMemo in the component).
 */
const ALL_TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'deals', label: 'Deals' },
  { value: 'test-drives', label: 'Test Drives' },
  { value: 'service', label: 'Service' },
  { value: 'invoices', label: 'Invoices' },
  { value: 'conversations', label: 'Messages' },
  { value: 'activity', label: 'Activity' },
]

/** Tabs that only make sense for automotive dealerships. */
const AUTOMOTIVE_ONLY_TABS = ['test-drives', 'service']

/**
 * Props for the TabContent component
 *
 * @property activeTab - Currently selected tab value
 * @property contact - The contact data object
 * @property activities - Array of activities for this contact
 * @property activitiesLoading - Whether activities are still loading
 * @property deals - Array of deals for this contact
 * @property dealsLoading - Whether deals are still loading
 * @property onAddActivity - Callback to open activity creation modal
 * @property onNavigate - Callback for programmatic navigation
 */
interface TabContentProps {
  activeTab: string
  contact: Contact
  activities: Activity[]
  activitiesLoading: boolean
  deals: Deal[]
  dealsLoading: boolean
  isManpowerTenant: boolean
  onAddActivity: (type: ActivityType) => void
  onNavigate: (path: string) => void
}

/**
 * TabContent - Renders the appropriate content based on active tab
 *
 * This component acts as a switch/router for tab content. It receives
 * the active tab value and renders the corresponding component.
 */
function TabContent({
  activeTab,
  contact,
  activities,
  activitiesLoading,
  deals,
  dealsLoading,
  isManpowerTenant,
  onAddActivity,
  onNavigate,
}: TabContentProps): React.ReactNode {
  switch (activeTab) {
    case 'overview':
      // Security/manpower tenants get a job & commercial snapshot; automotive
      // tenants keep the vehicle / F&I / claims customer overview.
      return isManpowerTenant ? (
        <SecurityContactOverview contact={contact} deals={deals} dealsLoading={dealsLoading} />
      ) : (
        <CustomerOverviewTab
          contact={contact}
          onNewClaim={() => onNavigate(`/fi/claims-v2/new?contactId=${contact.id}`)}
        />
      )
    case 'deals':
      return <DealsTab contactId={contact.id} deals={deals} isLoading={dealsLoading} />
    case 'activity':
      return <ActivityTab activities={activities} isLoading={activitiesLoading} onAddActivity={onAddActivity} />
    case 'test-drives':
      return (
        <TestDrivesTab
          contactId={contact.id}
          onScheduleTestDrive={() => toast.info('Select a vehicle first to schedule a test drive')}
        />
      )
    case 'service':
      return <ServiceHistoryTab contactId={contact.id} />
    case 'invoices':
      return <InvoicesQuotesTab contactId={contact.id} />
    case 'conversations':
      return <ConversationsTab contactId={contact.id} />
    default:
      return null
  }
}

/**
 * ContactDetail - Main contact detail page component
 *
 * This component orchestrates the entire contact detail view including:
 * - Data fetching for contact, activities, and deals
 * - Tab navigation with URL synchronization
 * - Modal dialogs for editing and activity creation
 * - Floating action button configuration
 * - Recently visited tracking
 *
 * Route: /contacts/:id
 */
export default function ContactDetail(): React.ReactNode {
  // Get contact ID from URL params
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  // Tab state is stored in URL for bookmarkability
  const [searchParams, setSearchParams] = useSearchParams()

  // Get active tab from URL, default to 'overview'
  const activeTab = searchParams.get('tab') || 'overview'

  // Dialog visibility states
  const [editDialogOpen, setEditDialogOpen] = useState(false) // Edit contact modal
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false) // Delete confirmation modal
  const [createActivityOpen, setCreateActivityOpen] = useState(false) // Create activity modal

  // Track which activity type is being created (note, task, call, etc.)
  const [createActivityType, setCreateActivityType] = useState<ActivityType>('note')

  // Form data for creating activities
  // Initialized with defaults, updated when opening the modal
  const [formData, setFormData] = useState<CreateActivityData>({
    type: 'note',
    subject: '',
    description: '',
    priority: 'medium',
    contactId: id,
  })

  // API hooks for data fetching
  const { data: contact, isLoading: contactLoading, error: contactError } = useContact(id || '')
  const { data: activitiesData, isLoading: activitiesLoading } = useActivities({ contactId: id, limit: 50 })
  const { data: dealsData, isLoading: dealsLoading } = useDeals({ contactId: id, limit: 50 })

  // Mutation hooks for data modifications
  const updateContactMutation = useUpdateContact()
  const deleteContactMutation = useDeleteContact()
  const createActivityMutation = useCreateActivity()

  // Hook for tracking recently visited items (shown in navigation)
  const { addItem: addRecentlyVisited } = useRecentlyVisited()

  // Tenant-aware labels/flags. Security (manpower) tenants hide automotive UI.
  const { isManpowerTenant } = useTenantLabels()

  // Drop automotive-only tabs (Test Drives, Service) for manpower tenants.
  const tabs = useMemo(
    () => (isManpowerTenant ? ALL_TABS.filter((t) => !AUTOMOTIVE_ONLY_TABS.includes(t.value)) : ALL_TABS),
    [isManpowerTenant]
  )

  // Coerce a bookmarked automotive tab (e.g. ?tab=test-drives) back to overview
  // when that tab isn't available for this tenant.
  const effectiveTab = tabs.some((t) => t.value === activeTab) ? activeTab : 'overview'

  // Extract arrays from paginated responses
  const activities = activitiesData?.data || []
  const deals = dealsData?.data || []

  /**
   * Effect: Track this contact in recently visited
   *
   * When the contact data loads, add it to the recently visited list.
   * This enables quick navigation back to this contact from other pages.
   *
   * Dependencies are carefully listed to avoid unnecessary re-runs
   * while still updating when relevant contact data changes.
   */
  useEffect(() => {
    if (contact) {
      addRecentlyVisited({
        id: contact.id,
        type: 'contact',
        title: `${contact.firstName} ${contact.lastName}`,
        subtitle: contact.company?.name || contact.jobTitle || undefined,
        href: `/contacts/${contact.id}`,
      })
    }
  }, [contact, addRecentlyVisited])

  /**
   * Handle tab change - updates URL search params
   * This keeps the tab selection in the URL for bookmarking
   */
  function handleTabChange(value: string): void {
    setSearchParams({ tab: value })
  }

  /**
   * Open the create activity modal with a specific type
   * Resets form data to defaults for the selected type
   */
  const openCreateActivity = useCallback(
    (type: ActivityType): void => {
      setCreateActivityType(type)
      setFormData({ type, subject: '', description: '', priority: 'medium', contactId: id })
      setCreateActivityOpen(true)
    },
    [id]
  )

  /**
   * Handle activity creation form submission
   * Shows success/error toast and closes modal on success
   */
  async function handleCreateActivity(): Promise<void> {
    try {
      await createActivityMutation.mutateAsync(formData)
      setCreateActivityOpen(false)
      toast.success(`${capitalize(formData.type)} created successfully`)
    } catch {
      toast.error('Failed to create activity')
    }
  }

  /**
   * Handle contact deletion
   * Shows success/error toast and navigates back to contacts list on success
   */
  async function handleDeleteContact(): Promise<void> {
    try {
      await deleteContactMutation.mutateAsync(id!)
      toast.success('Contact deleted successfully')
      navigate('/contacts')
    } catch {
      toast.error('Failed to delete contact')
    }
  }

  /**
   * Configure floating action button actions
   *
   * The FAB provides quick access to common actions from anywhere on the page.
   * Actions are memoized to prevent unnecessary re-renders.
   */
  const fabActions: FABAction[] = useMemo(() => {
    return [
      {
        icon: Upload,
        label: 'Upload File',
        description: 'Upload ID, insurance or other documents',
        onClick: () => toast.info('File upload coming soon'),
      },
      {
        icon: FileText,
        label: 'Attach Document',
        description: 'Link an existing document',
        onClick: () => toast.info('Document attachment coming soon'),
      },
      {
        icon: MessageSquare,
        label: 'Add Note',
        description: 'Record a note about this contact',
        onClick: () => openCreateActivity('note'),
      },
      {
        icon: CheckSquare,
        label: 'Create Task',
        description: 'Add a task for follow-up',
        onClick: () => openCreateActivity('task'),
      },
      {
        icon: PhoneCall,
        label: 'Log Call',
        description: 'Record a phone call',
        onClick: () => openCreateActivity('call'),
      },
      {
        icon: Mail,
        label: 'Log Email',
        description: 'Record an email interaction',
        onClick: () => openCreateActivity('email'),
      },
      {
        icon: Video,
        label: 'Schedule Meeting',
        description: 'Log a meeting',
        onClick: () => openCreateActivity('meeting'),
      },
      // Test drives are automotive-only — omit for manpower tenants.
      ...(isManpowerTenant
        ? []
        : [
            {
              icon: Calendar,
              label: 'Schedule Test Drive',
              description: 'Book a test drive for this contact',
              onClick: () => setSearchParams({ tab: 'test-drives' }),
            },
          ]),
      {
        icon: Briefcase,
        label: isManpowerTenant ? 'Create Job' : 'Create Deal',
        description: isManpowerTenant ? 'Start a new job' : 'Start a new deal',
        onClick: () => navigate(`/deals/new?contactId=${id}`),
      },
    ]
  }, [id, navigate, setSearchParams, openCreateActivity, isManpowerTenant])

  // Loading state - show spinner while contact data is loading
  if (contactLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  // Error state - show message if contact not found or fetch failed
  if (contactError || !contact) {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-center">
        <AlertCircle className="h-12 w-12 text-destructive mb-4" />
        <h3 className="text-lg font-medium">Contact not found</h3>
        <p className="text-muted-foreground mt-2">The contact you're looking for doesn't exist.</p>
        <Button variant="outline" className="mt-4" asChild>
          <Link to="/contacts">Back to Contacts</Link>
        </Button>
      </div>
    )
  }

  return (
    <PageContainer variant="full" className="flex flex-col">
      {/* Header Section */}
      {/* Contains back button, contact name, and action buttons */}
      <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
        {/* Left side: Back button and contact info */}
        <div className="flex items-center gap-3">
          {/* Back button - returns to contacts list */}
          <Button variant="ghost" size="icon" asChild className="h-8 w-8">
            <Link to="/contacts">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-sm font-semibold">
              {contact.firstName} {contact.lastName}
            </h1>
            <p className="text-xs text-muted-foreground">{contact.email || contact.phone || 'No contact info'}</p>
          </div>
        </div>

        {/* Right side: Action buttons */}
        <div className="flex items-center gap-2">
          {/* Edit button - opens edit contact modal */}
          <Button variant="outline" size="sm" onClick={() => setEditDialogOpen(true)}>
            <Pencil className="h-3.5 w-3.5 mr-1.5" />
            Edit
          </Button>

          {/* Add dropdown - quick actions for creating activities */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Add
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => openCreateActivity('note')}>
                <MessageSquare className="mr-2 h-3.5 w-3.5" />
                Note
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => openCreateActivity('task')}>
                <CheckSquare className="mr-2 h-3.5 w-3.5" />
                Task
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => openCreateActivity('call')}>
                <PhoneCall className="mr-2 h-3.5 w-3.5" />
                Call
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => openCreateActivity('email')}>
                <Mail className="mr-2 h-3.5 w-3.5" />
                Email
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => openCreateActivity('meeting')}>
                <Video className="mr-2 h-3.5 w-3.5" />
                Meeting
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {/* Deal creation navigates to deal page with contact pre-selected */}
              <DropdownMenuItem asChild>
                <Link to={`/deals/new?contactId=${id}`}>
                  <Briefcase className="mr-2 h-3.5 w-3.5" />
                  Deal
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Delete dropdown - separate to prevent accidental clicks */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => setDeleteConfirmOpen(true)}
              >
                <Trash2 className="mr-2 h-3.5 w-3.5" />
                Delete Contact
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Two-Column Layout */}
      {/* Sidebar + Main content, uses flex to fill remaining height */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Profile Panel */}
        {/* Fixed width sidebar with contact details, hidden on small screens */}
        <aside className="w-80 border-r overflow-y-auto shrink-0 hidden lg:block">
          <div className="p-4 space-y-4">
            <ContactProfilePanel contact={contact} onEdit={() => setEditDialogOpen(true)} />
          </div>
        </aside>

        {/* Right: Tabbed Content */}
        {/* Main content area with tabs and scrollable content */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Tabs Header - Fixed at top of content area */}
          <div className="px-4 py-3 border-b shrink-0">
            <AnimatedTabs tabs={tabs} value={effectiveTab} onValueChange={handleTabChange} />
          </div>

          {/* Tab Content - Scrollable area */}
          <div className="flex-1 overflow-y-auto">
            <TabContent
              activeTab={effectiveTab}
              contact={contact}
              activities={activities}
              activitiesLoading={activitiesLoading}
              deals={deals}
              dealsLoading={dealsLoading}
              isManpowerTenant={isManpowerTenant}
              onAddActivity={openCreateActivity}
              onNavigate={navigate}
            />
          </div>
        </main>
      </div>

      {/* Mobile Profile Panel */}
      {/* On smaller screens, profile is hidden - this provides a way to access it */}
      <div className="lg:hidden border-t p-4">
        <Button variant="outline" className="w-full" onClick={() => setEditDialogOpen(true)}>
          View Full Profile
        </Button>
      </div>

      {/* Floating Action Button */}
      {/* Provides quick access to common actions from any scroll position */}
      <FloatingActionButton actions={fabActions} />

      {/* Create Activity Modal */}
      {/* Dynamic form for creating notes, tasks, calls, emails, meetings */}
      <Dialog open={createActivityOpen} onOpenChange={setCreateActivityOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            {/* Title shows the activity type being created */}
            <DialogTitle className="text-sm">Add {capitalize(createActivityType)}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* Subject field - required for all activity types */}
            <div className="space-y-2">
              <Label htmlFor="subject" className="text-xs">
                Subject *
              </Label>
              <Input
                id="subject"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                placeholder={`Enter ${createActivityType} subject`}
              />
            </div>

            {/* Description field - optional for all types */}
            <div className="space-y-2">
              <Label htmlFor="description" className="text-xs">
                Description
              </Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Add description..."
                rows={3}
              />
            </div>

            {/* Task-specific fields: Due date and priority */}
            {/* Only shown when creating a task */}
            {createActivityType === 'task' && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="dueDate" className="text-xs">
                    Due Date
                  </Label>
                  <DateTimePicker
                    id="dueDate"
                    value={formData.dueDate || ''}
                    onChange={(datetime) =>
                      setFormData({
                        ...formData,
                        dueDate: datetime || '',
                      })
                    }
                    placeholder="Select due date"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="priority" className="text-xs">
                    Priority
                  </Label>
                  <Select
                    value={formData.priority}
                    onValueChange={(value: Priority) => setFormData({ ...formData, priority: value })}
                  >
                    <SelectTrigger id="priority">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="urgent">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </div>

          {/* Dialog footer with cancel/submit buttons */}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateActivityOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateActivity} disabled={!formData.subject || createActivityMutation.isPending}>
              {createActivityMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                'Create'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Contact Dialog */}
      {/* Reuses ContactFormDialog component in "edit" mode */}
      <ContactFormDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        mode="edit"
        contact={contact}
        onSubmit={async (data) => {
          await updateContactMutation.mutateAsync({ id: contact.id, data })
        }}
        isSubmitting={updateContactMutation.isPending}
      />

      {/* Delete Confirmation Modal */}
      {/* Requires explicit confirmation before deleting a contact */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Contact</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground">
            Are you sure you want to delete {contact.firstName} {contact.lastName}? This action cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteContact} disabled={deleteContactMutation.isPending}>
              {deleteContactMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  )
}
