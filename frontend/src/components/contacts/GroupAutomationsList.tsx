/**
 * Group Automations List
 *
 * Displays automations for a contact group with create/edit/delete functionality.
 * Includes execution logs view.
 */

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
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
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import {
  Plus,
  MoreHorizontal,
  Pencil,
  Trash2,
  History,
  Zap,
  Mail,
  Bell,
  FileEdit,
  Globe,
  ArrowRightToLine,
  ArrowLeftFromLine,
} from 'lucide-react'
import {
  useGroupAutomations,
  useToggleGroupAutomation,
  useDeleteGroupAutomation,
  type GroupAutomation,
  type AutomationAction,
  type AutomationTrigger,
} from '@/hooks/api/useGroupAutomations'
import GroupAutomationDialog from './GroupAutomationDialog'
import AutomationExecutionsDialog from './AutomationExecutionsDialog'

interface GroupAutomationsListProps {
  groupId: string
  groupName: string
}

const ACTION_ICONS: Record<AutomationAction, typeof Mail> = {
  start_sequence: Mail,
  send_notification: Bell,
  update_field: FileEdit,
  webhook: Globe,
}

const ACTION_LABELS: Record<AutomationAction, string> = {
  start_sequence: 'Start Sequence',
  send_notification: 'Send Notification',
  update_field: 'Update Field',
  webhook: 'Call Webhook',
}

const TRIGGER_ICONS: Record<AutomationTrigger, typeof ArrowRightToLine> = {
  on_group_enter: ArrowRightToLine,
  on_group_leave: ArrowLeftFromLine,
}

const TRIGGER_LABELS: Record<AutomationTrigger, string> = {
  on_group_enter: 'On Enter',
  on_group_leave: 'On Leave',
}

export default function GroupAutomationsList({ groupId, groupName }: GroupAutomationsListProps) {
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editAutomation, setEditAutomation] = useState<GroupAutomation | null>(null)
  const [deleteAutomation, setDeleteAutomation] = useState<GroupAutomation | null>(null)
  const [executionsAutomation, setExecutionsAutomation] = useState<GroupAutomation | null>(null)

  const { data, isLoading } = useGroupAutomations({ groupId })
  const toggleMutation = useToggleGroupAutomation()
  const deleteMutation = useDeleteGroupAutomation()

  const handleToggle = async (automation: GroupAutomation) => {
    try {
      await toggleMutation.mutateAsync({
        id: automation.id,
        isActive: !automation.isActive,
      })
      toast.success(automation.isActive ? 'Automation disabled' : 'Automation enabled')
    } catch {
      toast.error('Failed to update automation')
    }
  }

  const handleDelete = async () => {
    if (!deleteAutomation) return

    try {
      await deleteMutation.mutateAsync({
        id: deleteAutomation.id,
        groupId: deleteAutomation.groupId,
      })
      toast.success('Automation deleted')
      setDeleteAutomation(null)
    } catch {
      toast.error('Failed to delete automation')
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      </div>
    )
  }

  const automations = data?.automations || []

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap className="h-5 w-5 text-amber-500" />
          <h3 className="font-semibold">Automations</h3>
          <Badge variant="secondary">{automations.length}</Badge>
        </div>
        <Button onClick={() => setCreateDialogOpen(true)} size="sm">
          <Plus className="mr-2 h-4 w-4" />
          Add Automation
        </Button>
      </div>

      {/* Empty State */}
      {automations.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-8 text-center">
          <Zap className="mb-4 h-12 w-12 text-muted-foreground/50" />
          <h4 className="mb-2 font-medium">No automations yet</h4>
          <p className="mb-4 text-sm text-muted-foreground">
            Create automations to trigger actions when contacts enter or leave this group.
          </p>
          <Button onClick={() => setCreateDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Create First Automation
          </Button>
        </div>
      ) : (
        /* Automations Table */
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Trigger</TableHead>
                <TableHead>Action</TableHead>
                <TableHead className="text-center">Executions</TableHead>
                <TableHead className="text-center">Active</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {automations.map((automation) => {
                const ActionIcon = ACTION_ICONS[automation.actionType]
                const TriggerIcon = TRIGGER_ICONS[automation.triggerType]

                return (
                  <TableRow key={automation.id}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{automation.name}</div>
                        {automation.description && (
                          <div className="text-xs text-muted-foreground line-clamp-1">{automation.description}</div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <TriggerIcon className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">{TRIGGER_LABELS[automation.triggerType]}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <ActionIcon className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">{ACTION_LABELS[automation.actionType]}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <Button variant="ghost" size="sm" onClick={() => setExecutionsAutomation(automation)}>
                        {automation._count?.executions ?? 0}
                      </Button>
                    </TableCell>
                    <TableCell className="text-center">
                      <Switch
                        checked={automation.isActive}
                        onCheckedChange={() => handleToggle(automation)}
                        disabled={toggleMutation.isPending}
                      />
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setEditAutomation(automation)}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setExecutionsAutomation(automation)}>
                            <History className="mr-2 h-4 w-4" />
                            View Executions
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => setDeleteAutomation(automation)}
                            className="text-destructive"
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Create Dialog */}
      <GroupAutomationDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        groupId={groupId}
        groupName={groupName}
      />

      {/* Edit Dialog */}
      {editAutomation && (
        <GroupAutomationDialog
          open={!!editAutomation}
          onOpenChange={(open) => !open && setEditAutomation(null)}
          groupId={groupId}
          groupName={groupName}
          automation={editAutomation}
        />
      )}

      {/* Executions Dialog */}
      {executionsAutomation && (
        <AutomationExecutionsDialog
          open={!!executionsAutomation}
          onOpenChange={(open) => !open && setExecutionsAutomation(null)}
          automation={executionsAutomation}
        />
      )}

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteAutomation} onOpenChange={(open) => !open && setDeleteAutomation(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Automation</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &quot;{deleteAutomation?.name}&quot;? This action cannot be undone.
              Execution history will also be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
