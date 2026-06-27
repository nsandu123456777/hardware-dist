/**
 * CreateTaskDialog Component
 *
 * Quick task creation dialog for inbox conversations.
 * Creates a task linked to the contact.
 */

import { useState, useEffect } from 'react'
import { CheckSquare, Loader2, MessageSquare } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DatePicker } from '@/components/ui/date-picker'
import { toast } from 'sonner'
import { useCreateActivity } from '@/hooks/api/useActivities'
import type { Priority } from '@/types/api'

interface CreateTaskDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  contactId: string | null
  contactName?: string
  conversationId?: string | null
  conversationSubject?: string | null
}

const priorityOptions: { value: Priority; label: string; color: string }[] = [
  { value: 'low', label: 'Low', color: 'text-gray-500' },
  { value: 'medium', label: 'Medium', color: 'text-blue-500' },
  { value: 'high', label: 'High', color: 'text-amber-500' },
  { value: 'urgent', label: 'Urgent', color: 'text-red-500' },
]

export function CreateTaskDialog({
  open,
  onOpenChange,
  contactId,
  contactName,
  conversationId,
  conversationSubject,
}: CreateTaskDialogProps) {
  // Pre-fill subject from conversation if provided
  const defaultSubject = conversationSubject
    ? `Follow up: ${conversationSubject}`
    : contactName
      ? `Follow up with ${contactName}`
      : ''

  const [subject, setSubject] = useState(defaultSubject)
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<Priority>('medium')
  const [dueDate, setDueDate] = useState('')

  const createActivity = useCreateActivity()

  const handleCreate = async () => {
    if (!subject.trim()) {
      toast.error('Please enter a task subject')
      return
    }

    try {
      await createActivity.mutateAsync({
        type: 'task',
        subject: subject.trim(),
        description: description.trim() || undefined,
        priority,
        dueDate: dueDate || undefined,
        contactId: contactId || undefined,
        conversationId: conversationId || undefined,
      })

      toast.success('Task created successfully')
      onOpenChange(false)
      resetState()
    } catch {
      toast.error('Failed to create task')
    }
  }

  const resetState = () => {
    setSubject(defaultSubject)
    setDescription('')
    setPriority('medium')
    setDueDate('')
  }

  // Update subject when conversation changes
  useEffect(() => {
    if (open) {
      setSubject(defaultSubject)
    }
  }, [open, defaultSubject])

  // Set default due date to tomorrow
  const getTomorrowDate = () => {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    return tomorrow.toISOString().split('T')[0]
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) resetState()
        onOpenChange(isOpen)
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckSquare className="h-5 w-5" />
            Create Task
          </DialogTitle>
          <DialogDescription>
            {contactName ? (
              <>
                Create a task for <span className="font-medium">{contactName}</span>
              </>
            ) : (
              'Create a quick follow-up task'
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="py-4 space-y-4">
          {/* Subject */}
          <div className="space-y-2">
            <Label htmlFor="task-subject">Subject *</Label>
            <Input
              id="task-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Follow up on inquiry"
              autoFocus
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="task-description">Description</Label>
            <Textarea
              id="task-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add any additional notes..."
              rows={3}
              className="resize-none"
            />
          </div>

          {/* Priority & Due Date */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="task-priority">Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as Priority)}>
                <SelectTrigger id="task-priority">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {priorityOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      <span className={option.color}>{option.label}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="task-due-date">Due Date</Label>
              <DatePicker
                id="task-due-date"
                value={dueDate}
                onChange={(date) => setDueDate(date || '')}
                placeholder="Select due date"
                minDate={new Date()}
              />
            </div>
          </div>

          {/* Quick due date buttons */}
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDueDate(new Date().toISOString().split('T')[0])}
              className="text-xs"
            >
              Today
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDueDate(getTomorrowDate())}
              className="text-xs"
            >
              Tomorrow
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const nextWeek = new Date()
                nextWeek.setDate(nextWeek.getDate() + 7)
                setDueDate(nextWeek.toISOString().split('T')[0])
              }}
              className="text-xs"
            >
              Next Week
            </Button>
          </div>

          {/* Link preview */}
          {conversationId && (
            <div className="rounded-md bg-muted p-3 text-sm">
              <div className="flex items-center gap-2 text-muted-foreground">
                <MessageSquare className="h-4 w-4" />
                <span>Linked to conversation</span>
              </div>
              {contactName && <div className="mt-1 font-medium">{contactName}</div>}
              {conversationSubject && <div className="text-muted-foreground truncate">{conversationSubject}</div>}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleCreate} disabled={!subject.trim() || createActivity.isPending}>
            {createActivity.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Create Task
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
