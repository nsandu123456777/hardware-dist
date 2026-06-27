/**
 * Automation Executions Dialog
 *
 * Displays execution history for a group automation.
 */

import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ChevronLeft, ChevronRight, CheckCircle2, XCircle, Clock, SkipForward, Loader2 } from 'lucide-react'
import { formatDistanceToNow, format } from 'date-fns'
import {
  useAutomationExecutions,
  type GroupAutomation,
  type AutomationExecutionStatus,
} from '@/hooks/api/useGroupAutomations'

interface AutomationExecutionsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  automation: GroupAutomation
}

const STATUS_CONFIG: Record<
  AutomationExecutionStatus,
  { icon: typeof CheckCircle2; label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }
> = {
  pending: { icon: Clock, label: 'Pending', variant: 'secondary' },
  running: { icon: Loader2, label: 'Running', variant: 'secondary' },
  success: { icon: CheckCircle2, label: 'Success', variant: 'default' },
  failed: { icon: XCircle, label: 'Failed', variant: 'destructive' },
  skipped: { icon: SkipForward, label: 'Skipped', variant: 'outline' },
}

export default function AutomationExecutionsDialog({
  open,
  onOpenChange,
  automation,
}: AutomationExecutionsDialogProps) {
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<AutomationExecutionStatus | ''>('')
  const limit = 10

  const { data, isLoading } = useAutomationExecutions(automation.id, {
    page,
    limit,
    status: statusFilter || undefined,
  })

  const executions = data?.executions || []
  const pagination = data?.pagination

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Execution History</DialogTitle>
          <DialogDescription>Execution logs for &quot;{automation.name}&quot;</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Filters */}
          <div className="flex items-center gap-4">
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v as AutomationExecutionStatus | '')
                setPage(1)
              }}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All statuses</SelectItem>
                <SelectItem value="success">Success</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="running">Running</SelectItem>
                <SelectItem value="skipped">Skipped</SelectItem>
              </SelectContent>
            </Select>

            {pagination && (
              <div className="ml-auto text-sm text-muted-foreground">{pagination.total} total executions</div>
            )}
          </div>

          {/* Table */}
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : executions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Clock className="mb-4 h-12 w-12 text-muted-foreground/50" />
              <h4 className="mb-2 font-medium">No executions yet</h4>
              <p className="text-sm text-muted-foreground">
                Executions will appear here when contacts trigger this automation.
              </p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Contact</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Executed</TableHead>
                    <TableHead>Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {executions.map((execution) => {
                    const statusConfig = STATUS_CONFIG[execution.status]
                    const StatusIcon = statusConfig.icon

                    return (
                      <TableRow key={execution.id}>
                        <TableCell>
                          {execution.contact ? (
                            <div>
                              <div className="font-medium">
                                {execution.contact.firstName} {execution.contact.lastName}
                              </div>
                              {execution.contact.email && (
                                <div className="text-xs text-muted-foreground">{execution.contact.email}</div>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">Unknown contact</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusConfig.variant}>
                            <StatusIcon
                              className={`mr-1 h-3 w-3 ${execution.status === 'running' ? 'animate-spin' : ''}`}
                            />
                            {statusConfig.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {formatDistanceToNow(new Date(execution.executedAt), { addSuffix: true })}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {format(new Date(execution.executedAt), 'MMM d, yyyy HH:mm')}
                          </div>
                        </TableCell>
                        <TableCell>
                          {execution.errorMessage ? (
                            <span className="text-xs text-destructive line-clamp-2">{execution.errorMessage}</span>
                          ) : execution.metadata && Object.keys(execution.metadata).length > 0 ? (
                            <span className="text-xs text-muted-foreground">
                              {execution.metadata.skipped
                                ? `Skipped: ${execution.metadata.reason}`
                                : execution.metadata.enrollmentId
                                  ? `Enrolled in sequence`
                                  : execution.metadata.notificationIds
                                    ? `Sent ${(execution.metadata.notificationIds as string[]).length} notification(s)`
                                    : execution.metadata.field
                                      ? `Updated ${execution.metadata.field}`
                                      : execution.metadata.webhookUrl
                                        ? `Webhook: ${execution.metadata.responseStatus}`
                                        : '-'}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <div className="text-sm text-muted-foreground">
                Page {page} of {pagination.totalPages}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  disabled={page === pagination.totalPages}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
