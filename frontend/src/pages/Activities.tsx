import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageContainer } from '@/components/layout'
import { Plus, Calendar, Loader2, AlertCircle } from 'lucide-react'
import { useSearch } from '@/hooks/useSearch'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { PageTitle } from '@/components/ui/page-title'
import { Skeleton } from '@/components/ui/skeleton'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import {
  useActivities,
  useCreateActivity,
  useUpdateActivity,
  useDeleteActivity,
  useCompleteTask,
  useUncompleteTask,
} from '@/hooks/api'
import { useTestDrives } from '@/hooks/api/useTestDrives'
import {
  ActivityList,
  ActivityForm,
  ActivityFilters,
  ActivityCalendar,
  ActivityDetailPanel,
  activityIcons,
  activityLabels,
  type ActivityTypeFilter,
  type ActivityStatusFilter,
  type ActivityViewMode,
  type ActivityOwnerFilter,
} from '@/components/activities'
import { useAuthStore } from '@/store/auth'
import type { Activity, ActivityType, CreateActivityData, UpdateActivityData } from '@/types/api'

// Convert empty strings to undefined for API submission
function cleanFormData(data: CreateActivityData): CreateActivityData {
  const result: CreateActivityData = { type: data.type, subject: data.subject }
  for (const key of Object.keys(data) as (keyof CreateActivityData)[]) {
    const value = data[key]
    if (value !== '' && value !== undefined) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;(result as any)[key] = value
    }
  }
  return result
}

export default function Activities() {
  const { query: searchQuery, debouncedQuery: debouncedSearch, setQuery: setSearchQuery } = useSearch()
  const [typeFilter, setTypeFilter] = useState<ActivityTypeFilter>('all')
  const [statusFilter, setStatusFilter] = useState<ActivityStatusFilter>('all')
  const [viewMode, setViewMode] = useState<ActivityViewMode>('list')
  const [ownerFilter, setOwnerFilter] = useState<ActivityOwnerFilter>('my_tasks')
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [createType, setCreateType] = useState<ActivityType>('task')
  const [editActivity, setEditActivity] = useState<Activity | null>(null)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)

  // Detail panel state
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null)
  const [detailPanelOpen, setDetailPanelOpen] = useState(false)

  const user = useAuthStore((state) => state.user)

  // Form state
  const [formData, setFormData] = useState<CreateActivityData>({
    type: 'task',
    subject: '',
    description: '',
    priority: 'medium',
    dueDate: '',
  })

  // Build query params based on filters
  const queryParams = useMemo(() => {
    const params: Record<string, unknown> = {
      type: typeFilter === 'all' ? undefined : typeFilter,
      limit: 100,
    }

    // Status filter
    switch (statusFilter) {
      case 'completed':
        params.completed = 'true'
        break
      case 'pending':
        params.completed = 'false'
        break
      case 'overdue':
        params.overdue = 'true'
        break
    }

    // Owner filter
    if (user) {
      switch (ownerFilter) {
        case 'my_tasks':
          params.assignedToId = user.id
          break
        case 'delegated':
          params.ownerId = user.id
          break
      }
    }

    return params
  }, [typeFilter, statusFilter, ownerFilter, user])

  const navigate = useNavigate()

  const { data: activitiesData, isLoading, error } = useActivities(queryParams)

  // Fetch test drives for calendar view (read-only, does not modify test drives)
  const { data: testDrivesData } = useTestDrives({
    limit: 100,
    ...(ownerFilter === 'my_tasks' && user ? { salesRepId: user.id } : {}),
  })

  const createMutation = useCreateActivity()
  const updateMutation = useUpdateActivity()
  const deleteMutation = useDeleteActivity()
  const completeMutation = useCompleteTask()
  const uncompleteMutation = useUncompleteTask()

  // Memoize to prevent dependency changes on every render
  const activities = useMemo(() => activitiesData?.data || [], [activitiesData?.data])
  const testDrives = testDrivesData?.data || []

  // Client-side search filter (uses debounced value for performance)
  const filteredActivities = useMemo(() => {
    if (!debouncedSearch) return activities
    const query = debouncedSearch.toLowerCase()
    return activities.filter(
      (activity) =>
        activity.subject.toLowerCase().includes(query) ||
        activity.description?.toLowerCase().includes(query) ||
        activity.contact?.firstName.toLowerCase().includes(query) ||
        activity.contact?.lastName.toLowerCase().includes(query) ||
        activity.company?.name.toLowerCase().includes(query)
    )
  }, [activities, debouncedSearch])

  function openCreateModal(type: ActivityType): void {
    setCreateType(type)
    setFormData({
      type,
      subject: '',
      description: '',
      priority: 'medium',
      dueDate: '',
    })
    setCreateModalOpen(true)
  }

  function openEditModal(activity: Activity): void {
    setEditActivity(activity)
    setFormData({
      type: activity.type,
      subject: activity.subject,
      description: activity.description || '',
      priority: activity.priority || 'medium',
      dueDate: activity.dueDate || '',
      callDirection: activity.callDirection ?? undefined,
      callDuration: activity.callDuration ?? undefined,
      callOutcome: activity.callOutcome ?? undefined,
      phoneNumber: activity.phoneNumber ?? undefined,
      meetingStartTime: activity.meetingStartTime ?? undefined,
      meetingEndTime: activity.meetingEndTime ?? undefined,
      meetingLocation: activity.meetingLocation ?? undefined,
      meetingLink: activity.meetingLink ?? undefined,
      assignedToId: activity.assignedTo?.id,
      completionType: activity.completionType ?? undefined,
      requiredDocumentLabel: activity.requiredDocumentLabel ?? undefined,
      completionEmailTo: activity.completionEmailTo ?? undefined,
    })
  }

  async function handleCreate(): Promise<void> {
    try {
      const data = cleanFormData(formData)
      await createMutation.mutateAsync(data)
      setCreateModalOpen(false)
      toast.success(`${activityLabels[formData.type]} created successfully`)
    } catch {
      toast.error('Failed to create activity')
    }
  }

  async function handleUpdate(): Promise<void> {
    if (!editActivity) return
    try {
      const data = cleanFormData(formData)
      await updateMutation.mutateAsync({
        id: editActivity.id,
        data: data as UpdateActivityData,
      })
      setEditActivity(null)
      toast.success('Activity updated successfully')
    } catch {
      toast.error('Failed to update activity')
    }
  }

  async function handleDelete(id?: string): Promise<void> {
    const targetId = id || deleteConfirmId
    if (!targetId) return
    try {
      await deleteMutation.mutateAsync(targetId)
      setDeleteConfirmId(null)
      toast.success('Activity deleted successfully')
    } catch {
      toast.error('Failed to delete activity')
    }
  }

  async function toggleComplete(activity: Activity): Promise<void> {
    try {
      if (activity.completedAt) {
        await uncompleteMutation.mutateAsync(activity.id)
        toast.success('Task marked as incomplete')
      } else {
        await completeMutation.mutateAsync(activity.id)
        toast.success('Task completed!')
      }
    } catch {
      toast.error('Failed to update task status')
    }
  }

  function handleActivityClick(activity: Activity): void {
    setSelectedActivityId(activity.id)
    setDetailPanelOpen(true)
  }

  function handleCloseDetailPanel(): void {
    setDetailPanelOpen(false)
    setSelectedActivityId(null)
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-center">
        <AlertCircle className="h-12 w-12 text-destructive mb-4" />
        <h3 className="text-lg font-medium">Failed to load activities</h3>
        <p className="text-muted-foreground mt-2">Please try refreshing the page</p>
      </div>
    )
  }

  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title="Activities"
        description="Manage your tasks, calls, meetings, and calendar"
        actions={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Add Activity
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {(['task', 'note', 'call', 'meeting', 'email'] as const).map((type) => {
                const Icon = activityIcons[type]
                return (
                  <DropdownMenuItem key={type} onClick={() => openCreateModal(type)}>
                    <Icon className="mr-2 h-4 w-4" />
                    {activityLabels[type]}
                  </DropdownMenuItem>
                )
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />

      {/* Filters & Search */}
      <ActivityFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        typeFilter={typeFilter}
        onTypeFilterChange={setTypeFilter}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        ownerFilter={ownerFilter}
        onOwnerFilterChange={setOwnerFilter}
      />

      {/* Loading State - Activity List Skeleton */}
      {isLoading && viewMode === 'list' && (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="flex items-center gap-4 p-4 rounded-lg border">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-4 w-1/3" />
              </div>
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-8 w-8" />
            </div>
          ))}
        </div>
      )}

      {/* List View */}
      {viewMode === 'list' && !isLoading && filteredActivities.length > 0 && (
        <ActivityList
          activities={filteredActivities}
          onActivityClick={handleActivityClick}
          onEdit={openEditModal}
          onDelete={setDeleteConfirmId}
          onToggleComplete={toggleComplete}
          isCompletePending={completeMutation.isPending || uncompleteMutation.isPending}
        />
      )}

      {/* List View - Empty State */}
      {viewMode === 'list' && !isLoading && filteredActivities.length === 0 && (
        <div className="rounded-lg border border-dashed p-12 text-center">
          <Calendar className="mx-auto h-12 w-12 text-muted-foreground/50" />
          <h3 className="mt-4 text-lg font-medium">No activities found</h3>
          <p className="mt-2 text-sm text-muted-foreground">Get started by creating your first activity</p>
          <Button className="mt-4 gap-2" onClick={() => openCreateModal('task')}>
            <Plus className="h-4 w-4" />
            Add Task
          </Button>
        </div>
      )}

      {/* Calendar View */}
      {viewMode === 'calendar' && (
        <ActivityCalendar
          activities={filteredActivities}
          testDrives={testDrives}
          isLoading={isLoading}
          onActivityClick={handleActivityClick}
          onTestDriveClick={(td) => navigate(`/automotive/test-drives/${td.id}`)}
        />
      )}

      {/* Activity Detail Panel (Calendar view) */}
      <ActivityDetailPanel
        activityId={selectedActivityId}
        open={detailPanelOpen}
        onClose={handleCloseDetailPanel}
        onEdit={openEditModal}
        onDelete={handleDelete}
        onToggleComplete={toggleComplete}
        isCompletePending={completeMutation.isPending || uncompleteMutation.isPending}
        isDeletePending={deleteMutation.isPending}
      />

      {/* Create Activity Modal */}
      <ActivityForm
        open={createModalOpen}
        onOpenChange={setCreateModalOpen}
        mode="create"
        activityType={createType}
        formData={formData}
        onFormDataChange={setFormData}
        onSubmit={handleCreate}
        isSubmitting={createMutation.isPending}
      />

      {/* Edit Activity Modal */}
      <ActivityForm
        open={!!editActivity}
        onOpenChange={(open) => !open && setEditActivity(null)}
        mode="edit"
        activityType={editActivity?.type || 'task'}
        formData={formData}
        onFormDataChange={setFormData}
        onSubmit={handleUpdate}
        isSubmitting={updateMutation.isPending}
      />

      {/* Delete Confirmation Modal (from list view) */}
      <Dialog open={!!deleteConfirmId} onOpenChange={(open) => !open && setDeleteConfirmId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Activity</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground">
            Are you sure you want to delete this activity? This action cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmId(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => handleDelete()} disabled={deleteMutation.isPending}>
              {deleteMutation.isPending ? (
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
