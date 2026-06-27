/**
 * Dynamic Group Info Panel Component
 *
 * Right panel showing dynamic group details, filter rules, members, and settings.
 */

import { useState } from 'react'
import { X, Sparkles, Trash2, RefreshCw, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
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
import { toast } from 'sonner'
import {
  useDeleteDynamicGroup,
  useSyncDynamicGroupMembers,
  type DynamicGroup,
  type DynamicGroupMember,
} from '@/hooks/api/useDynamicGroups'
import { useAuthStore } from '@/store/auth'
import { getInitials } from '@/utils/format'
import { getErrorMessage } from '@/utils/errors'
import { useFilterRuleDisplay } from '@/components/filters'

interface MemberItemProps {
  member: DynamicGroupMember
}

function MemberItem({ member }: MemberItemProps): JSX.Element {
  return (
    <div className="flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-muted">
      <Avatar className="h-8 w-8">
        <AvatarImage src={member.user?.avatarUrl || undefined} />
        <AvatarFallback className="text-xs">{getInitials(member.user?.name)}</AvatarFallback>
      </Avatar>
      <div className="flex flex-col min-w-0">
        <span className="text-sm font-medium truncate">{member.user?.name || 'Unknown'}</span>
        {member.user?.branchName && (
          <span className="text-xs text-muted-foreground truncate">{member.user.branchName}</span>
        )}
      </div>
    </div>
  )
}

interface DynamicGroupInfoPanelProps {
  group: DynamicGroup
  onClose: () => void
}

export function DynamicGroupInfoPanel({ group, onClose }: DynamicGroupInfoPanelProps): JSX.Element {
  const { tenants, currentTenant } = useAuthStore()

  const [confirmDelete, setConfirmDelete] = useState(false)

  const deleteGroup = useDeleteDynamicGroup()
  const syncMembers = useSyncDynamicGroupMembers()

  // Use the filter rule display hook to resolve relation IDs to names
  const { formatRule } = useFilterRuleDisplay('teamMember')

  // Check if user is corporate (can manage dynamic groups)
  const currentMembership = tenants.find((t) => t.tenant.id === currentTenant?.id)
  const isCorporate = currentMembership?.effectiveCorporate ?? false

  async function handleDelete(): Promise<void> {
    try {
      await deleteGroup.mutateAsync(group.id)
      toast.success('Dynamic group deleted')
      setConfirmDelete(false)
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to delete group'))
    }
  }

  async function handleSync(): Promise<void> {
    try {
      await syncMembers.mutateAsync(group.id)
      toast.success('Members synced')
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to sync members'))
    }
  }

  const members = group.members || []
  const filterRules = group.filterRules?.rules || []
  const filterLogic = group.filterRules?.logic || 'AND'

  return (
    <div className="flex h-full w-80 flex-col border-l">
      {/* Header */}
      <div className="flex h-14 items-center justify-between border-b px-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-muted-foreground" />
          <span className="font-semibold truncate">{group.name}</span>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-6">
          {/* Description */}
          {group.description && (
            <div>
              <h4 className="mb-2 text-sm font-medium">Description</h4>
              <p className="text-sm text-muted-foreground">{group.description}</p>
            </div>
          )}

          {/* Filter Rules */}
          <div>
            <h4 className="mb-2 text-sm font-medium">Filter Rules</h4>
            {filterRules.length === 0 ? (
              <p className="text-sm text-muted-foreground">No filter rules defined.</p>
            ) : (
              <div className="space-y-2">
                {filterRules.map((rule, index) => (
                  <div key={index} className="flex items-start gap-2">
                    {index > 0 && (
                      <Badge variant="outline" className="text-xs shrink-0">
                        {filterLogic}
                      </Badge>
                    )}
                    <span className="text-sm">{formatRule(rule)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Separator />

          {/* Members */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-sm font-medium">Members ({members.length})</h4>
              {isCorporate && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleSync}
                  disabled={syncMembers.isPending}
                  title="Sync members based on filter rules"
                >
                  {syncMembers.isPending ? (
                    <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="mr-1 h-4 w-4" />
                  )}
                  Sync
                </Button>
              )}
            </div>

            {members.length === 0 ? (
              <p className="text-sm text-muted-foreground">No members match the filter rules.</p>
            ) : (
              <div className="space-y-1">
                {members.map((member) => (
                  <MemberItem key={member.id} member={member} />
                ))}
              </div>
            )}
          </div>

          {isCorporate && (
            <>
              <Separator />

              {/* Actions */}
              <div className="space-y-2">
                <Button
                  variant="outline"
                  className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete group
                </Button>
              </div>
            </>
          )}
        </div>
      </ScrollArea>

      {/* Delete Confirmation */}
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{group.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the dynamic group and all messages. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleteGroup.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteGroup.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
