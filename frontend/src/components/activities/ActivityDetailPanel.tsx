import { Link } from 'react-router-dom'
import {
  Clock,
  User,
  PhoneCall,
  Video,
  MessageSquare,
  CheckCircle,
  Circle,
  AlertTriangle,
  Loader2,
  Building2,
  Briefcase,
  Pencil,
  Trash2,
  Upload,
  FileText,
  Download,
  X,
  Repeat,
  StopCircle,
} from 'lucide-react'
import { format, parseISO, isPast } from 'date-fns'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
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
import { useState, useRef } from 'react'
import { cn } from '@/utils/cn'
import { useActivity, useUploadActivityAttachment, useRemoveActivityAttachment, useStopRecurrence } from '@/hooks/api'
import type { Activity } from '@/types/api'
import {
  activityIcons,
  activityColors,
  activityLabels,
  priorityLabels,
  priorityBadgeVariants,
  getRecurrenceDescription,
} from './types'

interface ActivityDetailPanelProps {
  activityId: string | null
  open: boolean
  onClose: () => void
  onEdit: (activity: Activity) => void
  onDelete: (id: string) => void
  onToggleComplete: (activity: Activity) => void
  isCompletePending?: boolean
  isDeletePending?: boolean
}

function formatDate(dateStr: string): string {
  return format(parseISO(dateStr), 'EEEE, MMMM d, yyyy')
}

function formatDateTime(dateStr: string): string {
  return format(parseISO(dateStr), 'MMM d, yyyy h:mm a')
}

export function ActivityDetailPanel({
  activityId,
  open,
  onClose,
  onEdit,
  onDelete,
  onToggleComplete,
  isCompletePending = false,
  isDeletePending = false,
}: ActivityDetailPanelProps) {
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const uploadMutation = useUploadActivityAttachment()
  const removeMutation = useRemoveActivityAttachment()
  const stopRecurrenceMutation = useStopRecurrence()

  // Fetch live data so the panel stays in sync after uploads/completions
  const { data: activity } = useActivity(activityId || '')

  if (!activity) return null

  const Icon = activityIcons[activity.type] || MessageSquare
  const color = activityColors[activity.type]
  const isOverdue = activity.dueDate && !activity.completedAt && isPast(parseISO(activity.dueDate))
  const isCompleted = !!activity.completedAt
  const requiresDocument = activity.completionType === 'document_upload'
  const hasAttachments = activity.attachments && activity.attachments.length > 0
  const isRecurring = activity.isRecurring

  const handleStopRecurrence = async () => {
    try {
      await stopRecurrenceMutation.mutateAsync(activity.id)
      toast.success('Recurrence stopped - future occurrences will not be created')
    } catch {
      toast.error('Failed to stop recurrence')
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      await uploadMutation.mutateAsync({ activityId: activity.id, file })
      toast.success(requiresDocument && !isCompleted ? 'Document uploaded — task auto-completed!' : 'File uploaded')
    } catch {
      toast.error('Failed to upload file')
    }

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleRemoveAttachment = async (key: string) => {
    try {
      await removeMutation.mutateAsync({ activityId: activity.id, attachmentKey: key })
      toast.success('Attachment removed')
    } catch {
      toast.error('Failed to remove attachment')
    }
  }

  const handleDelete = () => {
    onDelete(activity.id)
    setShowDeleteDialog(false)
    onClose()
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onClose}>
        <SheetContent className="sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <div className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: color }} />
              <span className="truncate">{activity.subject}</span>
            </SheetTitle>
            <SheetDescription className="flex items-center gap-2 flex-wrap">
              <Icon className="h-4 w-4" />
              {activityLabels[activity.type]}
              {isRecurring && (
                <Badge variant="outline" className="text-blue-600 border-blue-200 bg-blue-50 gap-1">
                  <Repeat className="h-3 w-3" />
                  Recurring
                </Badge>
              )}
              {isCompleted && (
                <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50">
                  Completed
                </Badge>
              )}
              {isOverdue && (
                <Badge variant="destructive" className="text-xs">
                  Overdue
                </Badge>
              )}
            </SheetDescription>
          </SheetHeader>

          <div className="mt-6 space-y-6">
            {/* Description */}
            {activity.description && (
              <div className="space-y-2">
                <p className="text-sm whitespace-pre-wrap">{activity.description}</p>
              </div>
            )}

            <Separator />

            {/* Due Date & Priority */}
            <div className="space-y-3">
              <h4 className="text-sm font-medium text-muted-foreground">Details</h4>
              {activity.dueDate && (
                <div className={cn('flex items-center gap-3', isOverdue && 'text-red-500')}>
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <span className="text-sm font-medium">Due: </span>
                    <span className="text-sm">{formatDateTime(activity.dueDate)}</span>
                  </div>
                  {isOverdue && <AlertTriangle className="h-4 w-4 text-red-500" />}
                </div>
              )}
              {activity.priority && (
                <div className="flex items-center gap-3">
                  <span className="text-sm text-muted-foreground">Priority:</span>
                  <Badge variant={priorityBadgeVariants[activity.priority]}>{priorityLabels[activity.priority]}</Badge>
                </div>
              )}
              {activity.completedAt && (
                <div className="flex items-center gap-3 text-green-600">
                  <CheckCircle className="h-4 w-4" />
                  <span className="text-sm">Completed {formatDateTime(activity.completedAt)}</span>
                </div>
              )}
            </div>

            {/* Recurrence Info */}
            {isRecurring && (
              <>
                <Separator />
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-muted-foreground">Recurrence</h4>
                  <div className="rounded-lg border p-3 bg-blue-50/50 dark:bg-blue-900/20 space-y-2">
                    <div className="flex items-center gap-2">
                      <Repeat className="h-4 w-4 text-blue-500" />
                      <span className="text-sm font-medium">{getRecurrenceDescription(activity)}</span>
                    </div>
                    {activity.recurrenceEndDate && (
                      <p className="text-xs text-muted-foreground">
                        Ends {format(parseISO(activity.recurrenceEndDate), 'PPP')}
                      </p>
                    )}
                    {activity.recurrenceIndex && activity.recurrenceIndex > 1 && (
                      <Badge variant="secondary" className="text-xs">
                        Occurrence #{activity.recurrenceIndex}
                      </Badge>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* Completion Criteria & Attachments */}
            {activity.type === 'task' && requiresDocument && (
              <>
                <Separator />
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-muted-foreground">Completion Criteria</h4>
                  <div className="rounded-lg border p-3 bg-muted/30 space-y-2">
                    <div className="flex items-center gap-2">
                      <Upload className="h-4 w-4 text-amber-500" />
                      <span className="text-sm font-medium">
                        {activity.requiredDocumentLabel || 'Document upload required'}
                      </span>
                    </div>
                    {!isCompleted && !hasAttachments && (
                      <p className="text-xs text-muted-foreground">
                        Upload the required document to auto-complete this task
                      </p>
                    )}
                    {isCompleted && hasAttachments && (
                      <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50 text-xs">
                        Auto-completed via upload
                      </Badge>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* Attachments */}
            {(hasAttachments || (activity.type === 'task' && requiresDocument)) && (
              <>
                <Separator />
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-muted-foreground">Attachments</h4>
                  {hasAttachments && (
                    <div className="space-y-2">
                      {activity.attachments.map((attachment) => (
                        <div key={attachment.key} className="flex items-center gap-2 rounded-lg border p-2 text-sm">
                          <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                          <span className="flex-1 truncate">{attachment.name}</span>
                          <span className="text-xs text-muted-foreground shrink-0">
                            {(attachment.size / 1024).toFixed(0)}KB
                          </span>
                          <a href={attachment.url} target="_blank" rel="noopener noreferrer" className="shrink-0">
                            <Button variant="ghost" size="icon" className="h-7 w-7">
                              <Download className="h-3.5 w-3.5" />
                            </Button>
                          </a>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            onClick={() => handleRemoveAttachment(attachment.key)}
                            disabled={removeMutation.isPending}
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                  <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileUpload} />
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-2"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadMutation.isPending}
                  >
                    {uploadMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    {uploadMutation.isPending ? 'Uploading...' : 'Upload file'}
                  </Button>
                </div>
              </>
            )}

            {/* Meeting-specific */}
            {activity.type === 'meeting' && activity.meetingLocation && (
              <>
                <Separator />
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-muted-foreground">Location</h4>
                  <div className="flex items-center gap-3">
                    <Video className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">{activity.meetingLocation}</span>
                  </div>
                </div>
              </>
            )}

            {/* Call-specific */}
            {activity.type === 'call' && activity.phoneNumber && (
              <>
                <Separator />
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-muted-foreground">Phone</h4>
                  <div className="flex items-center gap-3">
                    <PhoneCall className="h-4 w-4 text-muted-foreground" />
                    <a href={`tel:${activity.phoneNumber}`} className="text-sm text-primary hover:underline">
                      {activity.phoneNumber}
                    </a>
                  </div>
                </div>
              </>
            )}

            {/* Assigned To / Owner */}
            <Separator />
            <div className="space-y-3">
              <h4 className="text-sm font-medium text-muted-foreground">People</h4>
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
                    <User className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">
                      {activity.assignedTo
                        ? `${activity.assignedTo.firstName} ${activity.assignedTo.lastName}`
                        : `${activity.owner.firstName} ${activity.owner.lastName}`}
                    </p>
                    <p className="text-xs text-muted-foreground">{activity.assignedTo ? 'Assigned to' : 'Owner'}</p>
                  </div>
                </div>
                {activity.assignedTo && (
                  <div className="flex items-center gap-3 pl-11">
                    <p className="text-xs text-muted-foreground">
                      Created by {activity.owner.firstName} {activity.owner.lastName}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Linked Contact */}
            {activity.contact && (
              <>
                <Separator />
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-muted-foreground">Contact</h4>
                  <Link
                    to={`/contacts/${activity.contact.id}`}
                    className="flex items-center gap-3 rounded-lg border p-3 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/30">
                      <User className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    </div>
                    <span className="font-medium text-sm">
                      {activity.contact.firstName} {activity.contact.lastName}
                    </span>
                  </Link>
                </div>
              </>
            )}

            {/* Linked Company */}
            {activity.company && (
              <>
                <Separator />
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-muted-foreground">Company</h4>
                  <Link
                    to={`/companies/${activity.company.id}`}
                    className="flex items-center gap-3 rounded-lg border p-3 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/30">
                      <Building2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    </div>
                    <span className="font-medium text-sm">{activity.company.name}</span>
                  </Link>
                </div>
              </>
            )}

            {/* Linked Deal */}
            {activity.deal && (
              <>
                <Separator />
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-muted-foreground">Deal</h4>
                  <Link
                    to={`/deals/${activity.deal.id}`}
                    className="flex items-center gap-3 rounded-lg border p-3 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
                      <Briefcase className="h-4 w-4 text-green-600 dark:text-green-400" />
                    </div>
                    <span className="font-medium text-sm">{activity.deal.name}</span>
                  </Link>
                </div>
              </>
            )}

            <Separator />

            {/* Actions */}
            <div className="space-y-3">
              <h4 className="text-sm font-medium text-muted-foreground">Actions</h4>
              <div className="flex flex-col gap-2">
                {activity.type === 'task' && (
                  <Button
                    variant="outline"
                    onClick={() => onToggleComplete(activity)}
                    disabled={isCompletePending || (requiresDocument && !isCompleted && !hasAttachments)}
                    title={
                      requiresDocument && !isCompleted && !hasAttachments
                        ? 'Upload the required document to complete this task'
                        : undefined
                    }
                  >
                    {isCompletePending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : isCompleted ? (
                      <Circle className="mr-2 h-4 w-4 text-muted-foreground" />
                    ) : (
                      <CheckCircle className="mr-2 h-4 w-4 text-green-500" />
                    )}
                    {isCompleted
                      ? 'Mark as Incomplete'
                      : requiresDocument && !hasAttachments
                        ? 'Upload required to complete'
                        : 'Mark as Complete'}
                  </Button>
                )}
                {activity.type === 'task' && isRecurring && (
                  <Button
                    variant="outline"
                    onClick={handleStopRecurrence}
                    disabled={stopRecurrenceMutation.isPending}
                    className="text-amber-600 hover:text-amber-700"
                  >
                    {stopRecurrenceMutation.isPending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <StopCircle className="mr-2 h-4 w-4" />
                    )}
                    Stop Recurring
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => {
                    onEdit(activity)
                    onClose()
                  }}
                >
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit Activity
                </Button>
                <Button
                  variant="outline"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setShowDeleteDialog(true)}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete Activity
                </Button>
              </div>
            </div>

            {/* Created / Updated */}
            <Separator />
            <div className="text-xs text-muted-foreground space-y-1">
              <p>Created {formatDate(activity.createdAt)}</p>
              <p>Updated {formatDate(activity.updatedAt)}</p>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Activity</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &quot;{activity.subject}&quot;? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={isDeletePending}
            >
              {isDeletePending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
