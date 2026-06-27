# Plan 09-07: Frontend Task Linking

## Context

This plan implements the ability to create tasks from conversations and display related tasks in the conversation panel. The backend already has the Activity model with conversationId field - we just need to wire up the frontend.

**Success Criteria addressed:**
- SC 16: User can create task from conversation with context pre-filled
- SC 17: Task links back to originating conversation (clickable "View conversation" link)
- SC 18: Conversation panel shows related tasks section

## Current State

From exploration:
- `Activity` model has `conversationId` field (already exists)
- Task creation dialog exists somewhere in the activities module
- ContactPanel shows activities timeline
- No conversation-to-task linking UI exists

## Tasks

### Task 1: Add "Create Task" action to conversation header

**File:** `frontend/src/components/inbox/ConversationHeader.tsx`

```typescript
import { ListTodo, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface ConversationHeaderProps {
  conversation: Conversation
  onCreateTask: () => void
  // ... other props
}

// In JSX - add action button:
<DropdownMenu>
  <DropdownMenuTrigger asChild>
    <Button variant="ghost" size="icon">
      <Plus className="h-4 w-4" />
    </Button>
  </DropdownMenuTrigger>
  <DropdownMenuContent align="end">
    <DropdownMenuItem onClick={onCreateTask}>
      <ListTodo className="h-4 w-4 mr-2" />
      Create Task
    </DropdownMenuItem>
    {/* Future: Create Note, Create Meeting, etc. */}
  </DropdownMenuContent>
</DropdownMenu>
```

### Task 2: Create TaskFromConversationDialog

**File:** `frontend/src/components/inbox/TaskFromConversationDialog.tsx`

```typescript
import { useState, useMemo } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { DatePicker } from '@/components/ui/date-picker'
import { useCreateActivity } from '@/hooks/api/useActivities'
import type { Conversation } from '@/types/inbox'

interface TaskFromConversationDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  conversation: Conversation
}

export function TaskFromConversationDialog({
  open,
  onOpenChange,
  conversation,
}: TaskFromConversationDialogProps) {
  const createActivity = useCreateActivity()

  // Pre-fill subject from conversation
  const defaultSubject = useMemo(() => {
    if (conversation.subject) {
      return `Follow up: ${conversation.subject}`
    }
    const contactName = conversation.contact
      ? `${conversation.contact.firstName} ${conversation.contact.lastName}`
      : conversation.senderName || 'conversation'
    return `Follow up with ${contactName}`
  }, [conversation])

  const [subject, setSubject] = useState(defaultSubject)
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState<Date | undefined>()

  const handleSubmit = () => {
    createActivity.mutate(
      {
        type: 'task',
        subject,
        description,
        dueDate: dueDate?.toISOString(),
        contactId: conversation.contactId,
        conversationId: conversation.id,
      },
      {
        onSuccess: () => {
          onOpenChange(false)
          // Reset form
          setSubject(defaultSubject)
          setDescription('')
          setDueDate(undefined)
        },
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create Task from Conversation</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="subject">Task</Label>
            <Input
              id="subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Task subject..."
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description (optional)</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Additional details..."
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label>Due Date (optional)</Label>
            <DatePicker date={dueDate} onDateChange={setDueDate} />
          </div>

          {/* Link preview */}
          <div className="rounded-md bg-muted p-3 text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <MessageSquare className="h-4 w-4" />
              <span>Linked to conversation</span>
            </div>
            {conversation.contact && (
              <div className="mt-1 font-medium">
                {conversation.contact.firstName} {conversation.contact.lastName}
              </div>
            )}
            {conversation.subject && (
              <div className="text-muted-foreground truncate">
                {conversation.subject}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!subject.trim() || createActivity.isPending}>
            {createActivity.isPending ? 'Creating...' : 'Create Task'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
```

### Task 3: Add Related Tasks section to ConversationPanel

**File:** `frontend/src/components/inbox/ConversationPanel.tsx` or similar

```typescript
import { useConversationTasks } from '@/hooks/api/useActivities'
import { CheckCircle2, Circle, ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'

interface RelatedTasksProps {
  conversationId: string
}

function RelatedTasks({ conversationId }: RelatedTasksProps) {
  const { data: tasks, isLoading } = useConversationTasks(conversationId)

  if (isLoading) {
    return <div className="text-sm text-muted-foreground">Loading tasks...</div>
  }

  if (!tasks?.length) {
    return null
  }

  return (
    <div className="space-y-2">
      <h4 className="text-sm font-medium flex items-center gap-2">
        <ListTodo className="h-4 w-4" />
        Related Tasks
        <span className="text-muted-foreground">({tasks.length})</span>
      </h4>
      <div className="space-y-1">
        {tasks.map((task) => (
          <Link
            key={task.id}
            to={`/activities/${task.id}`}
            className="flex items-start gap-2 p-2 rounded-md hover:bg-muted/50 transition-colors group"
          >
            {task.completedAt ? (
              <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5" />
            ) : (
              <Circle className="h-4 w-4 text-muted-foreground mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <div
                className={cn(
                  'text-sm truncate',
                  task.completedAt && 'line-through text-muted-foreground'
                )}
              >
                {task.subject}
              </div>
              {task.dueDate && (
                <div className="text-xs text-muted-foreground">
                  Due {formatDistanceToNow(new Date(task.dueDate), { addSuffix: true })}
                </div>
              )}
            </div>
            <ExternalLink className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity" />
          </Link>
        ))}
      </div>
    </div>
  )
}
```

### Task 4: Add "View Conversation" link to Activity detail

**File:** `frontend/src/components/activities/ActivityDetail.tsx` or similar

```typescript
import { MessageSquare, ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'

// In the activity detail view, if conversationId exists:
{activity.conversationId && (
  <div className="mt-4 p-3 rounded-md bg-muted/50 border">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <MessageSquare className="h-4 w-4" />
        <span>Created from conversation</span>
      </div>
      <Link
        to={`/inbox?conversationId=${activity.conversationId}`}
        className="flex items-center gap-1 text-sm text-primary hover:underline"
      >
        View conversation
        <ExternalLink className="h-3 w-3" />
      </Link>
    </div>
  </div>
)}
```

### Task 5: Add useConversationTasks hook

**File:** `frontend/src/hooks/api/useActivities.ts`

```typescript
/**
 * Get tasks linked to a specific conversation
 */
export function useConversationTasks(conversationId: string) {
  return useQuery({
    queryKey: activityKeys.byConversation(conversationId),
    queryFn: async () => {
      const response = await api.get<ApiResponse<Activity[]>>(
        `/activities?conversationId=${conversationId}&type=task`
      )
      return response.data.data
    },
    enabled: !!conversationId,
  })
}

// Add to activityKeys:
export const activityKeys = {
  // ...existing keys
  byConversation: (conversationId: string) => [...activityKeys.all, 'conversation', conversationId] as const,
}
```

### Task 6: Update backend to filter by conversationId

**File:** `backend/src/modules/activities/activities.service.ts`

If not already supported, add conversationId filter:

```typescript
async listActivities(tenantId: string, filters: ListActivitiesFilters) {
  const where: any = { tenantId }

  // ... existing filters ...

  if (filters.conversationId) {
    where.conversationId = filters.conversationId
  }

  // ...
}
```

### Task 7: Wire up dialog in ConversationView

**File:** `frontend/src/components/inbox/ConversationView.tsx`

```typescript
import { TaskFromConversationDialog } from './TaskFromConversationDialog'

// In component:
const [showTaskDialog, setShowTaskDialog] = useState(false)

// In header props:
<ConversationHeader
  conversation={conversation}
  onCreateTask={() => setShowTaskDialog(true)}
  // ...
/>

// Add dialog:
<TaskFromConversationDialog
  open={showTaskDialog}
  onOpenChange={setShowTaskDialog}
  conversation={conversation}
/>
```

## Verification

```bash
# Test task creation
# 1. Open a conversation
# 2. Click + menu → Create Task
# 3. Verify subject is pre-filled
# 4. Set due date, add description
# 5. Create task
# 6. Verify task appears in Related Tasks section

# Test task linking
# 1. Open the created task
# 2. Verify "View conversation" link
# 3. Click it, verify navigates to conversation

# Test Related Tasks section
# 1. Complete a related task
# 2. Verify checkmark and strikethrough in list
```

## Dependencies

- None (Activity model already has conversationId)

## Outputs

- "Create Task" action in conversation header
- TaskFromConversationDialog with pre-filled context
- Related Tasks section in conversation panel
- "View conversation" link in task detail
- useConversationTasks hook
- Backend filter for conversationId

## Estimated Complexity

Medium - UI wiring with existing patterns
