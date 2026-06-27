import { useState } from 'react'
import { MessageSquare, Mail, PhoneCall, CheckSquare, Video, Plus, Loader2 } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DateTimePicker } from '@/components/ui/date-picker'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { cn } from '@/utils/cn'
import { EntityTimeline } from '@/components/timeline'
import { useActivities, useCreateActivity, useDealTimeline } from '@/hooks/api'
import type { ActivityType, Priority, CreateActivityData, Activity } from '@/types/api'

const activityIcons: Record<string, React.ElementType> = {
  note: MessageSquare,
  email: Mail,
  call: PhoneCall,
  task: CheckSquare,
  meeting: Video,
}

const activityColors: Record<string, string> = {
  note: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
  email: 'bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400',
  call: 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400',
  task: 'bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400',
  meeting: 'bg-teal-100 text-teal-600 dark:bg-teal-900/30 dark:text-teal-400',
}

interface TimelineActivityTabProps {
  dealId: string
}

export function TimelineActivityTab({ dealId }: TimelineActivityTabProps) {
  const [activeSubTab, setActiveSubTab] = useState<'timeline' | 'activity'>('timeline')
  const [createActivityOpen, setCreateActivityOpen] = useState(false)
  const [createActivityType, setCreateActivityType] = useState<ActivityType>('note')
  const [formData, setFormData] = useState<CreateActivityData>({
    type: 'note',
    subject: '',
    description: '',
    priority: 'medium',
    dealId,
  })

  const { data: timelineData, isLoading: timelineLoading } = useDealTimeline(dealId)
  const { data: activitiesData, isLoading: activitiesLoading } = useActivities({
    dealId,
    limit: 50,
  })
  const createActivityMutation = useCreateActivity()

  const timelineItems = timelineData?.items || []
  const activities = activitiesData?.data || []

  function openCreateActivity(type: ActivityType): void {
    setCreateActivityType(type)
    setFormData({
      type,
      subject: '',
      description: '',
      priority: 'medium',
      dealId,
    })
    setCreateActivityOpen(true)
  }

  async function handleCreateActivity(): Promise<void> {
    try {
      await createActivityMutation.mutateAsync(formData)
      setCreateActivityOpen(false)
      toast.success(`${formData.type.charAt(0).toUpperCase() + formData.type.slice(1)} created successfully`)
    } catch {
      toast.error('Failed to create activity')
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Sub-tabs Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b">
        <div className="flex gap-0.5 rounded-md bg-muted p-0.5">
          {(['timeline', 'activity'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveSubTab(tab)}
              className={cn(
                'rounded px-3 py-1 text-xs font-medium transition-colors',
                activeSubTab === tab
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" className="h-7 gap-1 text-xs">
              <Plus className="h-3 w-3" />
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
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto">
        {activeSubTab === 'timeline' && (
          <div className="p-4">
            <EntityTimeline
              items={timelineItems}
              isLoading={timelineLoading}
              hasMore={timelineData?.hasMore}
              emptyMessage="No timeline activity yet. Add a note, call, or task to get started."
            />
          </div>
        )}

        {activeSubTab === 'activity' && (
          <div className="divide-y">
            {activitiesLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : activities.length > 0 ? (
              activities.map((activity: Activity) => {
                const Icon = activityIcons[activity.type] || MessageSquare
                const colorClass = activityColors[activity.type] || activityColors.note
                return (
                  <div key={activity.id} className="flex gap-3 p-4">
                    <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full', colorClass)}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium">{activity.subject}</p>
                          {activity.description && (
                            <p className="text-xs text-muted-foreground mt-1 line-clamp-3">{activity.description}</p>
                          )}
                        </div>
                        <span className="shrink-0 text-[10px] text-muted-foreground">
                          {format(parseISO(activity.createdAt), 'MMM d, h:mm a')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-[10px] text-muted-foreground">
                          by {activity.owner.firstName} {activity.owner.lastName}
                        </span>
                        {activity.type === 'task' && (
                          <span
                            className={cn(
                              'text-[10px] px-1.5 py-0.5 rounded',
                              activity.completedAt
                                ? 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400'
                                : 'bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400'
                            )}
                          >
                            {activity.completedAt ? 'Completed' : 'Pending'}
                          </span>
                        )}
                        {activity.dueDate && (
                          <span className="text-[10px] text-muted-foreground">
                            Due: {format(parseISO(activity.dueDate), 'MMM d')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
                <MessageSquare className="h-8 w-8 mb-3" />
                <p className="text-sm font-medium">No activities yet</p>
                <p className="text-xs mt-1">Add a note, task, or log a call to get started.</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create Activity Modal */}
      <Dialog open={createActivityOpen} onOpenChange={setCreateActivityOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm">
              Add {createActivityType.charAt(0).toUpperCase() + createActivityType.slice(1)}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-3">
            <div className="space-y-1.5">
              <Label htmlFor="subject" className="text-xs">
                Subject *
              </Label>
              <Input
                id="subject"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                placeholder={`Enter ${createActivityType} subject`}
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description" className="text-xs">
                Description
              </Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Add description..."
                rows={3}
                className="text-xs"
              />
            </div>
            {createActivityType === 'task' && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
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
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="priority" className="text-xs">
                    Priority
                  </Label>
                  <Select
                    value={formData.priority}
                    onValueChange={(value: Priority) => setFormData({ ...formData, priority: value })}
                  >
                    <SelectTrigger id="priority" className="h-8 text-xs">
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
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setCreateActivityOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleCreateActivity}
              disabled={!formData.subject || createActivityMutation.isPending}
            >
              {createActivityMutation.isPending ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Creating...
                </>
              ) : (
                'Create'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
