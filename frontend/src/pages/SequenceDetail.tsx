import { useState, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  ArrowLeft,
  Plus,
  Mail,
  Clock,
  Play,
  Pause,
  Save,
  Trash2,
  GripVertical,
  Users,
  Eye,
  Send,
  UserPlus,
  BarChart3,
  Settings,
  MoreHorizontal,
  Loader2,
  AlertCircle,
  X,
  Check,
} from 'lucide-react'
import { cn } from '@/utils/cn'
import { PageContainer } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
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
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { Checkbox } from '@/components/ui/checkbox'
import { ScrollArea } from '@/components/ui/scroll-area'
import { toast } from 'sonner'
import {
  useSequence,
  useSequenceEnrollments,
  useUpdateSequence,
  useDeleteSequence,
  useAddStep,
  useUpdateStep,
  useDeleteStep,
  useReorderSteps,
  useEnrollContacts,
  useCancelEnrollment,
  useSequenceStats,
  type SequenceStep,
  type StepType,
  type EnrollmentStatus,
} from '@/hooks/api/useSequences'
import { useContacts, type Contact } from '@/hooks/api/useContacts'
import { useDefaultEmailConnection } from '@/hooks/api/useDefaultEmailConnection'
import { NoDefaultEmailAlert, DefaultEmailInfo } from '@/components/sequences'

// =============================================================================
// COMPACT STYLING APPLIED - To revert, change these values back:
// - Header: text-2xl → text-lg, h-5 w-5 → h-4 w-4, gap-4 → gap-3
// - Stat cards: pt-6 → pt-4, text-2xl → text-xl
// - Tabs: py-3 → py-2, h-4 w-4 → h-3.5 w-3.5
// - Step cards: p-4 → p-3, h-10 w-10 → h-8 w-8, h-5 w-5 → h-4 w-4
// - Empty states: h-12 w-12 → h-8 w-8, text-lg → text-sm, py-12 → py-8
// - Analytics cards: p-4 → p-3, text-2xl → text-lg
// - Dialogs: space-y-4 py-4 → space-y-3 py-3, h-8 w-8 → h-6 w-6
// =============================================================================

type TabType = 'steps' | 'enrolled' | 'analytics' | 'settings'

const enrollmentStatusConfig: Record<EnrollmentStatus, { label: string; color: string }> = {
  active: { label: 'Active', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' },
  completed: { label: 'Completed', color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' },
  replied: { label: 'Replied', color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' },
  cancelled: { label: 'Cancelled', color: 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400' },
}

// Loading Skeleton Component
function SequenceDetailSkeleton() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Skeleton className="h-10 w-10 rounded" />
          <div>
            <Skeleton className="h-8 w-64 mb-2" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-10 w-36" />
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-5">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-24 rounded-lg" />
        ))}
      </div>

      {/* Tabs */}
      <Skeleton className="h-12 w-full" />

      {/* Content */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-lg" />
      </div>
    </div>
  )
}

// Not Found Component
function SequenceNotFound() {
  const navigate = useNavigate()

  return (
    <div className="flex flex-col items-center justify-center h-96">
      <AlertCircle className="h-16 w-16 text-gray-300 mb-4" />
      <h2 className="text-xl font-semibold mb-2">Sequence Not Found</h2>
      <p className="text-gray-500 mb-6">This sequence may have been deleted or you don't have access to it.</p>
      <Button onClick={() => navigate('/sequences')}>Back to Sequences</Button>
    </div>
  )
}

// Sortable Step Card Component for drag-drop reordering
interface SortableStepCardProps {
  step: SequenceStep
  index: number
  steps: SequenceStep[]
  isSelected: boolean
  onSelect: () => void
  onDelete: () => void
}

function SortableStepCard({ step, index, steps, isSelected, onSelect, onDelete }: SortableStepCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: step.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 1000 : 'auto',
  }

  return (
    <Card
      ref={setNodeRef}
      style={style}
      className={cn(
        'cursor-pointer transition-colors',
        isSelected && 'border-primary ring-1 ring-primary',
        isDragging && 'shadow-lg ring-2 ring-primary'
      )}
      onClick={onSelect}
    >
      {/* ORIGINAL: p-4, gap-3, h-5 w-5, h-10 w-10, h-8 w-8, h-4 w-4, text-sm */}
      <CardContent className="p-3">
        <div className="flex items-start gap-2">
          {/* Drag Handle - only this element triggers drag */}
          <button
            type="button"
            className="cursor-grab active:cursor-grabbing touch-none text-muted-foreground"
            {...attributes}
            {...listeners}
            onClick={(e) => e.stopPropagation()}
          >
            <GripVertical className="h-4 w-4" />
          </button>
          <div
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-full shrink-0',
              step.type === 'email' ? 'bg-primary/10 text-primary' : 'bg-muted'
            )}
          >
            {step.type === 'email' ? <Mail className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-sm font-medium">
                  {step.type === 'email'
                    ? `Email ${steps.filter((s, i) => i <= index && s.type === 'email').length}`
                    : 'Wait'}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {step.type === 'email'
                    ? step.subject || 'No subject'
                    : (() => {
                        const days = step.waitDays || 0
                        const hours = step.waitHours || 0
                        const parts = []
                        if (days > 0) parts.push(`${days} day${days !== 1 ? 's' : ''}`)
                        if (hours > 0) parts.push(`${hours} hour${hours !== 1 ? 's' : ''}`)
                        const waitText = `Wait ${parts.join(' ') || '0 hours'}`
                        return step.workingHoursOnly ? `${waitText} (working hours)` : waitText
                      })()}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0"
                onClick={(e) => {
                  e.stopPropagation()
                  onDelete()
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default function SequenceDetail() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()

  // Tabs and UI state
  const [activeTab, setActiveTab] = useState<TabType>('steps')
  const [editingStep, setEditingStep] = useState<SequenceStep | null>(null)
  const [addStepDialogOpen, setAddStepDialogOpen] = useState(false)
  const [newStepType, setNewStepType] = useState<StepType>('email')
  const [enrollDialogOpen, setEnrollDialogOpen] = useState(false)
  const [deleteStepId, setDeleteStepId] = useState<string | null>(null)
  const [deleteSequenceConfirm, setDeleteSequenceConfirm] = useState(false)
  const [cancelEnrollmentId, setCancelEnrollmentId] = useState<string | null>(null)

  // New step form state
  const [newStepSubject, setNewStepSubject] = useState('')
  const [newStepContent, setNewStepContent] = useState('')
  const [newStepWaitDays, setNewStepWaitDays] = useState(0)
  const [newStepWaitHours, setNewStepWaitHours] = useState(1)
  const [newStepWorkingHoursOnly, setNewStepWorkingHoursOnly] = useState(false)

  // Editing step state
  const [editSubject, setEditSubject] = useState('')
  const [editContent, setEditContent] = useState('')
  const [editWaitDays, setEditWaitDays] = useState(0)
  const [editWaitHours, setEditWaitHours] = useState(1)
  const [editWorkingHoursOnly, setEditWorkingHoursOnly] = useState(false)

  // Settings state
  const [settingsName, setSettingsName] = useState('')
  const [settingsDescription, setSettingsDescription] = useState('')
  const [settingsTimezone, setSettingsTimezone] = useState('Africa/Johannesburg')
  const [settingsSendWindowStart, setSettingsSendWindowStart] = useState(9)
  const [settingsSendWindowEnd, setSettingsSendWindowEnd] = useState(17)

  // Enroll contacts state
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([])
  const [contactSearchQuery, setContactSearchQuery] = useState('')

  // API Hooks - all called unconditionally before any early returns
  const { data: sequence, isLoading: loadingSequence, error: sequenceError } = useSequence(id || '')
  const { data: enrollmentsData, isLoading: loadingEnrollments } = useSequenceEnrollments(id || '')
  const { data: stats, isLoading: loadingStats } = useSequenceStats(id || '')
  const { data: contactsData } = useContacts({ limit: 100, search: contactSearchQuery })
  const { defaultConnection, hasConnections, isLoading: loadingEmailConnection } = useDefaultEmailConnection()

  // Mutations
  const updateSequenceMutation = useUpdateSequence()
  const deleteSequenceMutation = useDeleteSequence()
  const addStepMutation = useAddStep()
  const updateStepMutation = useUpdateStep()
  const deleteStepMutation = useDeleteStep()
  const reorderStepsMutation = useReorderSteps()
  const enrollContactsMutation = useEnrollContacts()
  const cancelEnrollmentMutation = useCancelEnrollment()

  // DnD sensors for drag-and-drop step reordering
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  // Derived data - using useMemo to avoid recalculating on every render
  const steps = useMemo(() => sequence?.steps || [], [sequence?.steps])
  const enrollments = useMemo(() => enrollmentsData?.enrollments || [], [enrollmentsData?.enrollments])
  const enrollmentCount = enrollmentsData?.pagination?.total || sequence?._count?.enrollments || 0
  const contacts: Contact[] = useMemo(() => contactsData?.data || [], [contactsData?.data])

  // Filter out already enrolled contacts
  const enrolledContactIds = useMemo(() => new Set(enrollments.map((e) => e.contactId)), [enrollments])
  const availableContacts = useMemo(
    () => contacts.filter((c: Contact) => !enrolledContactIds.has(c.id) && c.email),
    [contacts, enrolledContactIds]
  )

  // Handle setting editing step
  const handleEditStep = (step: SequenceStep) => {
    setEditingStep(step)
    setEditSubject(step.subject || '')
    setEditContent(step.content || '')
    setEditWaitDays(step.waitDays || 0)
    setEditWaitHours(step.waitHours || 0)
    setEditWorkingHoursOnly(step.workingHoursOnly || false)
  }

  // Add Step Handler
  const handleAddStep = async () => {
    if (!id) return

    // Validate wait step has at least 1 hour or 1 day
    if (newStepType === 'wait' && newStepWaitDays === 0 && newStepWaitHours === 0) {
      toast.error('Wait step must have at least 1 hour or 1 day')
      return
    }

    try {
      const stepData =
        newStepType === 'email'
          ? { type: newStepType as StepType, subject: newStepSubject, content: newStepContent }
          : {
              type: newStepType as StepType,
              waitDays: newStepWaitDays,
              waitHours: newStepWaitHours,
              workingHoursOnly: newStepWorkingHoursOnly,
            }

      await addStepMutation.mutateAsync({
        sequenceId: id,
        data: stepData,
      })

      toast.success('Step added successfully')
      setAddStepDialogOpen(false)
      setNewStepSubject('')
      setNewStepContent('')
      setNewStepWaitDays(0)
      setNewStepWaitHours(1)
      setNewStepWorkingHoursOnly(false)
    } catch {
      toast.error('Failed to add step')
    }
  }

  // Update Step Handler
  const handleUpdateStep = async () => {
    if (!id || !editingStep) return

    // Validate wait step has at least 1 hour or 1 day
    if (editingStep.type === 'wait' && editWaitDays === 0 && editWaitHours === 0) {
      toast.error('Wait step must have at least 1 hour or 1 day')
      return
    }

    try {
      const updates =
        editingStep.type === 'email'
          ? { subject: editSubject, content: editContent }
          : { waitDays: editWaitDays, waitHours: editWaitHours, workingHoursOnly: editWorkingHoursOnly }

      await updateStepMutation.mutateAsync({
        sequenceId: id,
        stepId: editingStep.id,
        data: updates,
      })

      toast.success('Step updated successfully')
      setEditingStep(null)
    } catch {
      toast.error('Failed to update step')
    }
  }

  // Delete Step Handler
  const handleDeleteStep = async () => {
    if (!id || !deleteStepId) return

    try {
      await deleteStepMutation.mutateAsync({
        sequenceId: id,
        stepId: deleteStepId,
      })

      toast.success('Step deleted successfully')
      setDeleteStepId(null)
      if (editingStep?.id === deleteStepId) {
        setEditingStep(null)
      }
    } catch {
      toast.error('Failed to delete step')
    }
  }

  // Drag End Handler for step reordering
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event

    if (!id || !over || active.id === over.id) return

    const oldIndex = steps.findIndex((s) => s.id === active.id)
    const newIndex = steps.findIndex((s) => s.id === over.id)

    if (oldIndex === -1 || newIndex === -1) return

    // Calculate new order values for all affected steps
    const reorderedSteps = arrayMove(steps, oldIndex, newIndex)
    const reorderedStepsWithOrder = reorderedSteps.map((step, index) => ({
      stepId: step.id,
      order: index,
    }))

    // Only send updates for steps whose order changed
    const changedSteps = reorderedStepsWithOrder.filter((item, index) => {
      const originalStep = steps.find((s) => s.id === item.stepId)
      return originalStep && originalStep.order !== index
    })

    if (changedSteps.length === 0) return

    reorderStepsMutation.mutate({
      sequenceId: id,
      reorderedSteps: changedSteps,
    })
  }

  // Update Sequence Status Handler
  const handleUpdateStatus = async (newStatus: 'active' | 'paused' | 'draft') => {
    if (!id) return

    try {
      await updateSequenceMutation.mutateAsync({
        id,
        data: { status: newStatus },
      })
      toast.success(`Sequence ${newStatus === 'active' ? 'activated' : newStatus === 'paused' ? 'paused' : 'updated'}`)
    } catch {
      toast.error('Failed to update sequence status')
    }
  }

  // Update Sequence Settings Handler
  const handleUpdateSettings = async () => {
    if (!id) return

    try {
      await updateSequenceMutation.mutateAsync({
        id,
        data: {
          name: settingsName || undefined,
          settings: {
            description: settingsDescription || undefined,
            timezone: settingsTimezone,
            sendWindowStart: settingsSendWindowStart,
            sendWindowEnd: settingsSendWindowEnd,
          },
        },
      })
      toast.success('Settings updated successfully')
    } catch {
      toast.error('Failed to update settings')
    }
  }

  // Delete Sequence Handler
  const handleDeleteSequence = async () => {
    if (!id) return

    try {
      await deleteSequenceMutation.mutateAsync(id)
      toast.success('Sequence deleted successfully')
      navigate('/sequences')
    } catch {
      toast.error('Failed to delete sequence')
    }
  }

  // Enroll Contacts Handler
  const handleEnrollContacts = async () => {
    if (!id || selectedContactIds.length === 0) return

    try {
      const result = await enrollContactsMutation.mutateAsync({
        sequenceId: id,
        data: { contactIds: selectedContactIds },
      })
      toast.success(`${result.enrolled} contact(s) enrolled successfully`)
      setEnrollDialogOpen(false)
      setSelectedContactIds([])
    } catch {
      toast.error('Failed to enroll contacts')
    }
  }

  // Cancel Enrollment Handler
  const handleCancelEnrollment = async () => {
    if (!id || !cancelEnrollmentId) return

    try {
      await cancelEnrollmentMutation.mutateAsync({
        sequenceId: id,
        enrollmentId: cancelEnrollmentId,
      })
      toast.success('Enrollment cancelled')
      setCancelEnrollmentId(null)
    } catch {
      toast.error('Failed to cancel enrollment')
    }
  }

  // Toggle contact selection for enrollment
  const toggleContactSelection = (contactId: string) => {
    setSelectedContactIds((prev) =>
      prev.includes(contactId) ? prev.filter((id) => id !== contactId) : [...prev, contactId]
    )
  }

  // Format date helper
  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-ZA', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }

  // Loading state
  if (loadingSequence) {
    return <SequenceDetailSkeleton />
  }

  // Error state
  if (sequenceError || !sequence) {
    return <SequenceNotFound />
  }

  // Initialize settings state when sequence loads
  if (settingsName === '' && sequence.name) {
    setSettingsName(sequence.name)
    const desc = (sequence.settings as { description?: string })?.description || ''
    setSettingsDescription(desc)
    // Initialize send settings from sequence settings
    if (sequence.settings?.timezone) {
      setSettingsTimezone(sequence.settings.timezone)
    }
    if (sequence.settings?.sendWindowStart !== undefined) {
      setSettingsSendWindowStart(sequence.settings.sendWindowStart)
    }
    if (sequence.settings?.sendWindowEnd !== undefined) {
      setSettingsSendWindowEnd(sequence.settings.sendWindowEnd)
    }
  }

  return (
    <PageContainer className="space-y-4">
      {/* Header - ORIGINAL: gap-4, text-2xl, h-5 w-5, gap-3, h-3 w-3, h-4 w-4 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate('/sequences')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold">{sequence.name}</h1>
              <Badge
                className={cn(
                  'gap-0.5 text-[10px]',
                  sequence.status === 'active'
                    ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                    : sequence.status === 'paused'
                      ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'
                      : 'bg-muted text-muted-foreground'
                )}
              >
                {sequence.status === 'active' ? <Play className="h-2.5 w-2.5" /> : <Pause className="h-2.5 w-2.5" />}
                {sequence.status.charAt(0).toUpperCase() + sequence.status.slice(1)}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {(sequence.settings as { description?: string })?.description || 'No description'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {sequence.status === 'active' ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleUpdateStatus('paused')}
              disabled={updateSequenceMutation.isPending}
            >
              <Pause className="mr-1.5 h-3.5 w-3.5" />
              Pause
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleUpdateStatus('active')}
              disabled={updateSequenceMutation.isPending}
            >
              <Play className="mr-1.5 h-3.5 w-3.5" />
              {sequence.status === 'paused' ? 'Resume' : 'Activate'}
            </Button>
          )}
          <Button size="sm" onClick={() => setEnrollDialogOpen(true)}>
            <UserPlus className="mr-1.5 h-3.5 w-3.5" />
            Enroll Contacts
          </Button>
        </div>
      </div>

      {/* Stats - ORIGINAL: gap-4, pt-6, text-2xl, text-sm */}
      <div className="grid gap-3 md:grid-cols-5">
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="text-center">
              {loadingStats ? (
                <Skeleton className="h-6 w-12 mx-auto" />
              ) : (
                <p className="text-xl font-bold">{stats?.enrolled || enrollmentCount}</p>
              )}
              <p className="text-xs text-muted-foreground">Enrolled</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="text-center">
              {loadingStats ? (
                <Skeleton className="h-6 w-12 mx-auto" />
              ) : (
                <p className="text-xl font-bold">{stats?.sent || 0}</p>
              )}
              <p className="text-xs text-muted-foreground">Emails Sent</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="text-center">
              {loadingStats ? (
                <Skeleton className="h-6 w-12 mx-auto" />
              ) : (
                <p className="text-xl font-bold">{stats?.openRate ? `${stats.openRate}%` : '—'}</p>
              )}
              <p className="text-xs text-muted-foreground">Open Rate</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="text-center">
              {loadingStats ? (
                <Skeleton className="h-6 w-12 mx-auto" />
              ) : (
                <p className="text-xl font-bold">{stats?.replyRate ? `${stats.replyRate}%` : '—'}</p>
              )}
              <p className="text-xs text-muted-foreground">Reply Rate</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="text-center">
              {loadingStats ? (
                <Skeleton className="h-6 w-12 mx-auto" />
              ) : (
                <p className="text-xl font-bold">{stats?.clickRate ? `${stats.clickRate}%` : '—'}</p>
              )}
              <p className="text-xs text-muted-foreground">Click Rate</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs - ORIGINAL: gap-4, px-4 py-3, h-4 w-4 */}
      <div className="border-b">
        <div className="flex gap-1">
          {[
            { id: 'steps', label: 'Steps', icon: Mail },
            { id: 'enrolled', label: 'Enrolled', icon: Users },
            { id: 'analytics', label: 'Analytics', icon: BarChart3 },
            { id: 'settings', label: 'Settings', icon: Settings },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as TabType)}
              className={cn(
                'flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium transition-colors',
                activeTab === tab.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              <tab.icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Steps Tab - ORIGINAL: gap-6, space-y-4, text-lg, py-12, h-12 w-12, mt-4, h-4 w-4 */}
      {activeTab === 'steps' && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Steps List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Sequence Steps</h2>
              <Button size="sm" onClick={() => setAddStepDialogOpen(true)}>
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Add Step
              </Button>
            </div>

            {steps.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-8">
                <Mail className="h-8 w-8 text-muted-foreground" />
                <h3 className="mt-3 text-sm font-semibold">No steps yet</h3>
                <p className="text-xs text-muted-foreground">Add your first step to get started</p>
                <Button className="mt-3" size="sm" onClick={() => setAddStepDialogOpen(true)}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Add Step
                </Button>
              </div>
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext items={steps.map((s) => s.id)} strategy={verticalListSortingStrategy}>
                  <div className="space-y-2">
                    {steps.map((step, index) => (
                      <SortableStepCard
                        key={step.id}
                        step={step}
                        index={index}
                        steps={steps}
                        isSelected={editingStep?.id === step.id}
                        onSelect={() => handleEditStep(step)}
                        onDelete={() => setDeleteStepId(step.id)}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </div>

          {/* Step Editor - ORIGINAL: space-y-4 */}
          <div>
            {editingStep ? (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle>{editingStep.type === 'email' ? 'Edit Email' : 'Edit Wait Step'}</CardTitle>
                  <CardDescription className="text-xs">Configure this step in your sequence</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {editingStep.type === 'email' ? (
                    <>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Subject Line</Label>
                        <Input
                          value={editSubject}
                          onChange={(e) => setEditSubject(e.target.value)}
                          placeholder="Enter email subject..."
                        />
                        <p className="text-[10px] text-muted-foreground">
                          Available variables: {'{{first_name}}, {{last_name}}, {{company_name}}'}
                        </p>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Email Body</Label>
                        <Textarea
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          placeholder="Write your email..."
                          rows={10}
                        />
                      </div>
                    </>
                  ) : (
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs">Wait Duration</Label>
                          <div className="flex items-center gap-1.5">
                            <Checkbox
                              id="edit-working-hours-only"
                              checked={editWorkingHoursOnly}
                              onCheckedChange={(checked) => setEditWorkingHoursOnly(checked === true)}
                            />
                            <Label htmlFor="edit-working-hours-only" className="text-xs font-normal cursor-pointer">
                              Working hours only
                            </Label>
                          </div>
                        </div>
                        <div className="flex gap-3">
                          <div className="flex-1">
                            <Label className="text-[10px] text-muted-foreground">Days</Label>
                            <Input
                              type="number"
                              min="0"
                              value={editWaitDays}
                              onChange={(e) => setEditWaitDays(parseInt(e.target.value) || 0)}
                            />
                          </div>
                          <div className="flex-1">
                            <Label className="text-[10px] text-muted-foreground">Hours</Label>
                            <Input
                              type="number"
                              min="0"
                              max="23"
                              value={editWaitHours}
                              onChange={(e) => setEditWaitHours(Math.min(23, parseInt(e.target.value) || 0))}
                            />
                          </div>
                        </div>
                        <p className="text-[10px] text-muted-foreground">
                          Total wait time: {editWaitDays} day{editWaitDays !== 1 ? 's' : ''} and {editWaitHours} hour
                          {editWaitHours !== 1 ? 's' : ''}
                        </p>
                        {editWorkingHoursOnly && (
                          <p className="text-[10px] text-muted-foreground">
                            Next step will only be scheduled during working hours (Mon-Fri, within send window)
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                  <div className="flex justify-end gap-2 pt-3">
                    <Button variant="outline" size="sm" onClick={() => setEditingStep(null)}>
                      Cancel
                    </Button>
                    <Button size="sm" onClick={handleUpdateStep} disabled={updateStepMutation.isPending}>
                      {updateStepMutation.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                      <Save className="mr-1.5 h-3.5 w-3.5" />
                      Save Changes
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="flex h-full items-center justify-center rounded-lg border border-dashed p-8">
                <div className="text-center">
                  <Mail className="mx-auto h-8 w-8 text-muted-foreground" />
                  <h3 className="mt-3 text-sm font-semibold">Select a step to edit</h3>
                  <p className="text-xs text-muted-foreground">Click on a step to configure it</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Enrolled Tab - ORIGINAL: py-12, h-8 w-8, h-12 w-12, text-lg, mt-4, h-4 w-4 */}
      {activeTab === 'enrolled' && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Enrolled Contacts</CardTitle>
                <CardDescription className="text-xs">{enrollmentCount} contacts in this sequence</CardDescription>
              </div>
              <Button size="sm" onClick={() => setEnrollDialogOpen(true)}>
                <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                Enroll Contacts
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {loadingEnrollments ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : enrollments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8">
                <Users className="h-8 w-8 text-muted-foreground" />
                <h3 className="mt-3 text-sm font-semibold">No contacts enrolled</h3>
                <p className="text-xs text-muted-foreground">Enroll contacts to start the sequence</p>
                <Button className="mt-3" size="sm" onClick={() => setEnrollDialogOpen(true)}>
                  <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                  Enroll Contacts
                </Button>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Contact</TableHead>
                    <TableHead>Current Step</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Enrolled</TableHead>
                    <TableHead className="w-[50px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {enrollments.map((enrollment) => {
                    const statusInfo = enrollmentStatusConfig[enrollment.status]
                    return (
                      <TableRow key={enrollment.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8">
                              <AvatarFallback>
                                {enrollment.contact.firstName?.[0] || ''}
                                {enrollment.contact.lastName?.[0] || ''}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-medium">
                                {enrollment.contact.firstName} {enrollment.contact.lastName}
                              </p>
                              <p className="text-sm text-muted-foreground">{enrollment.contact.email}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="font-medium">Step {enrollment.currentStep + 1}</span>
                          <span className="text-muted-foreground"> of {steps.length}</span>
                        </TableCell>
                        <TableCell>
                          <Badge className={statusInfo.color}>{statusInfo.label}</Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{formatDate(enrollment.enrolledAt)}</TableCell>
                        <TableCell>
                          {enrollment.status === 'active' && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => setCancelEnrollmentId(enrollment.id)}>
                                  <X className="mr-2 h-4 w-4" />
                                  Cancel Enrollment
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Analytics Tab - ORIGINAL: space-y-6, py-12, h-8 w-8, gap-4, p-4, text-2xl, h-4 w-4, text-sm, h-12 w-12, text-lg */}
      {activeTab === 'analytics' && (
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Sequence Performance</CardTitle>
              <CardDescription className="text-xs">Overview of sequence metrics</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingStats ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Enrollment stats */}
                  <div>
                    <h4 className="text-xs font-medium text-muted-foreground mb-2">Enrollments</h4>
                    <div className="grid gap-3 md:grid-cols-4">
                      <div className="rounded-lg bg-muted/50 p-3">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <Users className="h-3.5 w-3.5" />
                          <span className="text-xs">Active</span>
                        </div>
                        <p className="mt-1.5 text-lg font-bold">{stats?.active || 0}</p>
                      </div>
                      <div className="rounded-lg bg-muted/50 p-3">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <Check className="h-3.5 w-3.5" />
                          <span className="text-xs">Completed</span>
                        </div>
                        <p className="mt-1.5 text-lg font-bold">{stats?.completed || 0}</p>
                      </div>
                      <div className="rounded-lg bg-muted/50 p-3">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <Mail className="h-3.5 w-3.5" />
                          <span className="text-xs">Replied</span>
                        </div>
                        <p className="mt-1.5 text-lg font-bold">{stats?.replied || 0}</p>
                      </div>
                      <div className="rounded-lg bg-muted/50 p-3">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <X className="h-3.5 w-3.5" />
                          <span className="text-xs">Cancelled</span>
                        </div>
                        <p className="mt-1.5 text-lg font-bold">{stats?.cancelled || 0}</p>
                      </div>
                    </div>
                  </div>

                  {/* Email delivery stats */}
                  <div>
                    <h4 className="text-xs font-medium text-muted-foreground mb-2">Email Delivery</h4>
                    <div className="grid gap-3 md:grid-cols-4">
                      <div className="rounded-lg bg-muted/50 p-3">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <Send className="h-3.5 w-3.5" />
                          <span className="text-xs">Sent</span>
                        </div>
                        <p className="mt-1.5 text-lg font-bold">{stats?.sent || 0}</p>
                      </div>
                      <div className="rounded-lg bg-green-50 dark:bg-green-900/20 p-3">
                        <div className="flex items-center gap-1.5 text-green-600 dark:text-green-400">
                          <Check className="h-3.5 w-3.5" />
                          <span className="text-xs">Delivered</span>
                        </div>
                        <p className="mt-1.5 text-lg font-bold text-green-700 dark:text-green-300">
                          {stats?.delivered || 0}
                        </p>
                      </div>
                      <div className="rounded-lg bg-orange-50 dark:bg-orange-900/20 p-3">
                        <div className="flex items-center gap-1.5 text-orange-600 dark:text-orange-400">
                          <AlertCircle className="h-3.5 w-3.5" />
                          <span className="text-xs">Bounced</span>
                        </div>
                        <p className="mt-1.5 text-lg font-bold text-orange-700 dark:text-orange-300">
                          {stats?.bounced || 0}
                        </p>
                      </div>
                      <div className="rounded-lg bg-red-50 dark:bg-red-900/20 p-3">
                        <div className="flex items-center gap-1.5 text-red-600 dark:text-red-400">
                          <X className="h-3.5 w-3.5" />
                          <span className="text-xs">Failed</span>
                        </div>
                        <p className="mt-1.5 text-lg font-bold text-red-700 dark:text-red-300">{stats?.failed || 0}</p>
                      </div>
                    </div>
                  </div>

                  {/* Engagement stats */}
                  <div>
                    <h4 className="text-xs font-medium text-muted-foreground mb-2">Engagement</h4>
                    <div className="grid gap-3 md:grid-cols-4">
                      <div className="rounded-lg bg-muted/50 p-3">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <Eye className="h-3.5 w-3.5" />
                          <span className="text-xs">Opened</span>
                        </div>
                        <p className="mt-1.5 text-lg font-bold">{stats?.opened || 0}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">{stats?.openRate || 0}% rate</p>
                      </div>
                      <div className="rounded-lg bg-muted/50 p-3">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <Send className="h-3.5 w-3.5" />
                          <span className="text-xs">Clicked</span>
                        </div>
                        <p className="mt-1.5 text-lg font-bold">{stats?.clicked || 0}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">{stats?.clickRate || 0}% rate</p>
                      </div>
                      <div className="rounded-lg bg-muted/50 p-3">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <Mail className="h-3.5 w-3.5" />
                          <span className="text-xs">Replied</span>
                        </div>
                        <p className="mt-1.5 text-lg font-bold">{stats?.replied || 0}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">{stats?.replyRate || 0}% rate</p>
                      </div>
                      <div className="rounded-lg bg-muted/50 p-3">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <AlertCircle className="h-3.5 w-3.5" />
                          <span className="text-xs">Bounce Rate</span>
                        </div>
                        <p className="mt-1.5 text-lg font-bold">{stats?.bounceRate || 0}%</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Step Performance</CardTitle>
              <CardDescription className="text-xs">See how each step is performing</CardDescription>
            </CardHeader>
            <CardContent>
              {steps.filter((s) => s.type === 'email').length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8">
                  <Mail className="h-8 w-8 text-muted-foreground" />
                  <h3 className="mt-3 text-sm font-semibold">No email steps</h3>
                  <p className="text-xs text-muted-foreground">Add email steps to see analytics</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Step</TableHead>
                      <TableHead className="text-right">Sent</TableHead>
                      <TableHead className="text-right">Opened</TableHead>
                      <TableHead className="text-right">Open Rate</TableHead>
                      <TableHead className="text-right">Clicked</TableHead>
                      <TableHead className="text-right">Replied</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {steps
                      .filter((s) => s.type === 'email')
                      .map((step, index) => (
                        <TableRow key={step.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Mail className="h-4 w-4 text-muted-foreground" />
                              <span className="font-medium">Email {index + 1}</span>
                            </div>
                            <p className="text-sm text-muted-foreground">{step.subject || 'No subject'}</p>
                          </TableCell>
                          <TableCell className="text-right">—</TableCell>
                          <TableCell className="text-right">—</TableCell>
                          <TableCell className="text-right">—</TableCell>
                          <TableCell className="text-right">—</TableCell>
                          <TableCell className="text-right">—</TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              )}
              <p className="mt-4 text-sm text-muted-foreground text-center">
                Per-step analytics coming soon. Sequence-level tracking is now active.
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Settings Tab - ORIGINAL: gap-6, space-y-4, space-y-2 */}
      {activeTab === 'settings' && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Sending From Section */}
          <Card className="lg:col-span-2">
            <CardHeader className="pb-3">
              <CardTitle>Sending From</CardTitle>
              <CardDescription className="text-xs">
                Emails in this sequence will be sent from your default email account
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingEmailConnection ? (
                <div className="flex items-center gap-4 rounded-lg border p-4">
                  <Skeleton className="h-10 w-10 rounded-lg" />
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
              ) : defaultConnection ? (
                <DefaultEmailInfo connection={defaultConnection} />
              ) : (
                <NoDefaultEmailAlert hasConnections={hasConnections} />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Sequence Details</CardTitle>
              <CardDescription className="text-xs">Update sequence name and description</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Sequence Name</Label>
                <Input value={settingsName} onChange={(e) => setSettingsName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Description</Label>
                <Textarea
                  value={settingsDescription}
                  onChange={(e) => setSettingsDescription(e.target.value)}
                  rows={3}
                />
              </div>
              <Button size="sm" onClick={handleUpdateSettings} disabled={updateSequenceMutation.isPending}>
                {updateSequenceMutation.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                Save Changes
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Send Settings</CardTitle>
              <CardDescription className="text-xs">
                Configure when emails are sent for steps with "Working hours only" enabled
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Send Window</Label>
                <div className="flex gap-4">
                  <Select
                    value={settingsSendWindowStart.toString()}
                    onValueChange={(value) => setSettingsSendWindowStart(parseInt(value, 10))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Start time" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 24 }, (_, i) => (
                        <SelectItem key={i} value={i.toString()}>
                          {i.toString().padStart(2, '0')}:00
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <span className="self-center">to</span>
                  <Select
                    value={settingsSendWindowEnd.toString()}
                    onValueChange={(value) => setSettingsSendWindowEnd(parseInt(value, 10))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="End time" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 24 }, (_, i) => (
                        <SelectItem key={i} value={i.toString()}>
                          {i.toString().padStart(2, '0')}:00
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Timezone</Label>
                <Select value={settingsTimezone} onValueChange={setSettingsTimezone}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Africa/Johannesburg">Africa/Johannesburg (SAST)</SelectItem>
                    <SelectItem value="UTC">UTC</SelectItem>
                    <SelectItem value="Europe/London">Europe/London (GMT/BST)</SelectItem>
                    <SelectItem value="America/New_York">America/New York (EST/EDT)</SelectItem>
                    <SelectItem value="America/Los_Angeles">America/Los Angeles (PST/PDT)</SelectItem>
                    <SelectItem value="Asia/Singapore">Asia/Singapore (SGT)</SelectItem>
                    <SelectItem value="Australia/Sydney">Australia/Sydney (AEST/AEDT)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <p className="text-xs text-muted-foreground">
                When a wait step has "Working hours only" enabled, emails will only be scheduled within this window.
              </p>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm text-destructive">Danger Zone</CardTitle>
              <CardDescription className="text-xs">Irreversible actions</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Delete this sequence</p>
                <p className="text-xs text-muted-foreground">
                  This will permanently delete the sequence and all its data
                </p>
              </div>
              <Button variant="destructive" size="sm" onClick={() => setDeleteSequenceConfirm(true)}>
                Delete Sequence
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Add Step Dialog - ORIGINAL: space-y-4 py-4, gap-4, p-4, h-8 w-8, space-y-2 */}
      <Dialog open={addStepDialogOpen} onOpenChange={setAddStepDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Add Step</DialogTitle>
            <DialogDescription className="text-xs">Choose what type of step to add</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-3">
            <div className="grid grid-cols-2 gap-3">
              <div
                className={cn(
                  'cursor-pointer rounded-lg border p-3 transition-colors hover:border-primary',
                  newStepType === 'email' && 'border-primary bg-primary/5'
                )}
                onClick={() => setNewStepType('email')}
              >
                <Mail className="h-6 w-6 text-primary" />
                <h3 className="mt-1.5 text-sm font-semibold">Email</h3>
                <p className="text-xs text-muted-foreground">Send an email to the contact</p>
              </div>
              <div
                className={cn(
                  'cursor-pointer rounded-lg border p-3 transition-colors hover:border-primary',
                  newStepType === 'wait' && 'border-primary bg-primary/5'
                )}
                onClick={() => setNewStepType('wait')}
              >
                <Clock className="h-6 w-6 text-muted-foreground" />
                <h3 className="mt-1.5 text-sm font-semibold">Wait</h3>
                <p className="text-xs text-muted-foreground">Wait for a period of time</p>
              </div>
            </div>

            {newStepType === 'email' && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Subject Line</Label>
                  <Input
                    value={newStepSubject}
                    onChange={(e) => setNewStepSubject(e.target.value)}
                    placeholder="Enter email subject..."
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Email Body</Label>
                  <Textarea
                    value={newStepContent}
                    onChange={(e) => setNewStepContent(e.target.value)}
                    placeholder="Write your email..."
                    rows={5}
                  />
                </div>
              </div>
            )}

            {newStepType === 'wait' && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">Wait Duration</Label>
                    <div className="flex items-center gap-1.5">
                      <Checkbox
                        id="new-working-hours-only"
                        checked={newStepWorkingHoursOnly}
                        onCheckedChange={(checked) => setNewStepWorkingHoursOnly(checked === true)}
                      />
                      <Label htmlFor="new-working-hours-only" className="text-xs font-normal cursor-pointer">
                        Working hours only
                      </Label>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <Label className="text-[10px] text-muted-foreground">Days</Label>
                      <Input
                        type="number"
                        min="0"
                        value={newStepWaitDays}
                        onChange={(e) => setNewStepWaitDays(parseInt(e.target.value) || 0)}
                      />
                    </div>
                    <div className="flex-1">
                      <Label className="text-[10px] text-muted-foreground">Hours</Label>
                      <Input
                        type="number"
                        min="0"
                        max="23"
                        value={newStepWaitHours}
                        onChange={(e) => setNewStepWaitHours(Math.min(23, parseInt(e.target.value) || 0))}
                      />
                    </div>
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    Total wait time: {newStepWaitDays} day{newStepWaitDays !== 1 ? 's' : ''} and {newStepWaitHours} hour
                    {newStepWaitHours !== 1 ? 's' : ''}
                  </p>
                  {newStepWorkingHoursOnly && (
                    <p className="text-[10px] text-muted-foreground">
                      Next step will only be scheduled during working hours (Mon-Fri, within send window)
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setAddStepDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleAddStep}
              disabled={addStepMutation.isPending || (newStepType === 'email' && !newStepSubject.trim())}
            >
              {addStepMutation.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Add Step
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Enroll Contacts Dialog - ORIGINAL: space-y-4 py-4, space-y-2, h-[300px], py-12, h-8 w-8, p-4, gap-3, p-2, p-3 */}
      <Dialog open={enrollDialogOpen} onOpenChange={setEnrollDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Enroll Contacts</DialogTitle>
            <DialogDescription className="text-xs">Select contacts to add to this sequence</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Search Contacts</Label>
              <Input
                placeholder="Search by name or email..."
                value={contactSearchQuery}
                onChange={(e) => setContactSearchQuery(e.target.value)}
              />
            </div>

            <ScrollArea className="h-[250px] rounded-md border">
              {availableContacts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8">
                  <Users className="h-6 w-6 text-muted-foreground" />
                  <p className="mt-2 text-xs text-muted-foreground">
                    {contacts.length === 0 ? 'No contacts found' : 'All contacts are already enrolled'}
                  </p>
                </div>
              ) : (
                <div className="p-3 space-y-1.5">
                  {availableContacts.map((contact: Contact) => (
                    <div
                      key={contact.id}
                      className={cn(
                        'flex items-center gap-2 p-2 rounded-lg cursor-pointer transition-colors',
                        selectedContactIds.includes(contact.id) ? 'bg-primary/10' : 'hover:bg-muted'
                      )}
                      onClick={() => toggleContactSelection(contact.id)}
                    >
                      <Checkbox
                        checked={selectedContactIds.includes(contact.id)}
                        onCheckedChange={() => toggleContactSelection(contact.id)}
                      />
                      <Avatar className="h-7 w-7">
                        <AvatarFallback className="text-xs">
                          {contact.firstName?.[0] || ''}
                          {contact.lastName?.[0] || ''}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">
                          {contact.firstName} {contact.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">{contact.email}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>

            {selectedContactIds.length > 0 && (
              <div className="rounded-lg bg-muted p-2">
                <p className="text-xs">
                  <span className="font-medium">{selectedContactIds.length}</span> contact(s) selected
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEnrollDialogOpen(false)
                setSelectedContactIds([])
              }}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleEnrollContacts}
              disabled={selectedContactIds.length === 0 || enrollContactsMutation.isPending}
            >
              {enrollContactsMutation.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              <UserPlus className="mr-1.5 h-3.5 w-3.5" />
              Enroll {selectedContactIds.length > 0 ? `(${selectedContactIds.length})` : ''}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Step Confirmation - ORIGINAL: default sizing */}
      <AlertDialog open={!!deleteStepId} onOpenChange={(open) => !open && setDeleteStepId(null)}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">Delete Step</AlertDialogTitle>
            <AlertDialogDescription className="text-xs">
              Are you sure you want to delete this step? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-8 text-xs">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteStep}
              className="h-8 text-xs bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteStepMutation.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Sequence Confirmation */}
      <AlertDialog open={deleteSequenceConfirm} onOpenChange={setDeleteSequenceConfirm}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">Delete Sequence</AlertDialogTitle>
            <AlertDialogDescription className="text-xs">
              Are you sure you want to delete "{sequence.name}"? This will permanently delete all steps, enrollments,
              and associated data. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-8 text-xs">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteSequence}
              className="h-8 text-xs bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteSequenceMutation.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Delete Sequence
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Cancel Enrollment Confirmation */}
      <AlertDialog open={!!cancelEnrollmentId} onOpenChange={(open) => !open && setCancelEnrollmentId(null)}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">Cancel Enrollment</AlertDialogTitle>
            <AlertDialogDescription className="text-xs">
              Are you sure you want to cancel this enrollment? The contact will stop receiving emails from this
              sequence.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-8 text-xs">Keep Enrolled</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCancelEnrollment}
              className="h-8 text-xs bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {cancelEnrollmentMutation.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Cancel Enrollment
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  )
}
