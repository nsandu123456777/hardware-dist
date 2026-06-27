/**
 * Channel Info Panel Component
 *
 * Right panel showing channel details, members list, and settings.
 */

import { useState } from 'react'
import { X, Hash, Lock, UserPlus, LogOut, Trash2, Bell, BellOff, Shield, Crown, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import {
  useDeleteTeamChannel,
  useLeaveTeamChannel,
  useRemoveChannelMember,
  useUpdateChannelNotificationPref,
  type TeamChannel,
  type TeamChannelMember,
  type ChannelNotificationPref,
} from '@/hooks/api/useTeamChannels'
import { useAuthStore } from '@/store/auth'
import { AddMembersDialog } from './AddMembersDialog'
import { getInitials } from '@/utils/format'
import { getErrorMessage } from '@/utils/errors'

interface MemberItemProps {
  member: TeamChannelMember
  isOwner: boolean
  canManage: boolean
  currentUserId: string
  onRemove: () => void
}

function MemberItem({ member, isOwner, canManage, currentUserId, onRemove }: MemberItemProps): JSX.Element {
  const isCurrentUser = member.userId === currentUserId

  function getRoleBadge(): JSX.Element | null {
    if (member.role === 'owner') {
      return (
        <span className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
          <Crown className="h-3 w-3" />
          Owner
        </span>
      )
    }
    if (member.role === 'admin') {
      return (
        <span className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400">
          <Shield className="h-3 w-3" />
          Admin
        </span>
      )
    }
    return null
  }

  return (
    <div className="group flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-muted">
      <div className="flex items-center gap-3">
        <Avatar className="h-8 w-8">
          <AvatarFallback className="text-xs">{getInitials(member.user?.name)}</AvatarFallback>
        </Avatar>
        <div className="flex flex-col">
          <span className="text-sm font-medium">
            {member.user?.name || 'Unknown'}
            {isCurrentUser && <span className="ml-1 text-muted-foreground">(you)</span>}
          </span>
          {getRoleBadge()}
        </div>
      </div>

      {/* Remove button - visible on hover, only if current user can manage and not owner */}
      {canManage && !isOwner && !isCurrentUser && (
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 opacity-0 transition-opacity group-hover:opacity-100"
          onClick={onRemove}
        >
          <X className="h-4 w-4 text-muted-foreground" />
        </Button>
      )}
    </div>
  )
}

interface ChannelInfoPanelProps {
  channel: TeamChannel
  onClose: () => void
}

export function ChannelInfoPanel({ channel, onClose }: ChannelInfoPanelProps): JSX.Element {
  const { user } = useAuthStore()
  const currentUserId = user?.id || ''

  const [confirmLeave, setConfirmLeave] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [isAddMembersOpen, setIsAddMembersOpen] = useState(false)

  const leaveChannel = useLeaveTeamChannel()
  const deleteChannel = useDeleteTeamChannel()
  const removeMember = useRemoveChannelMember()
  const updateNotificationPref = useUpdateChannelNotificationPref()

  const currentMembership = channel.members?.find((m) => m.userId === currentUserId)
  const isOwner = channel.ownerId === currentUserId
  const isAdmin = currentMembership?.role === 'admin'
  const canManageMembers = isOwner || isAdmin

  async function handleLeave(): Promise<void> {
    try {
      await leaveChannel.mutateAsync(channel.id)
      toast.success('Left channel')
      setConfirmLeave(false)
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to leave channel'))
    }
  }

  async function handleDelete(): Promise<void> {
    try {
      await deleteChannel.mutateAsync(channel.id)
      toast.success('Channel deleted')
      setConfirmDelete(false)
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to delete channel'))
    }
  }

  async function handleRemoveMember(userId: string): Promise<void> {
    try {
      await removeMember.mutateAsync({ channelId: channel.id, userId })
      toast.success('Member removed')
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to remove member'))
    }
  }

  async function handleNotificationChange(pref: ChannelNotificationPref): Promise<void> {
    try {
      await updateNotificationPref.mutateAsync({
        channelId: channel.id,
        data: { notificationPref: pref },
      })
      toast.success('Notification preference updated')
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to update preference'))
    }
  }

  const members = channel.members || []
  const sortedMembers = [...members].sort((a, b) => {
    // Sort by role: owner first, then admin, then member
    const roleOrder = { owner: 0, admin: 1, member: 2 }
    return roleOrder[a.role] - roleOrder[b.role]
  })

  return (
    <div className="flex h-full w-80 flex-col border-l">
      {/* Header */}
      <div className="flex h-14 items-center justify-between border-b px-4">
        <div className="flex items-center gap-2">
          {channel.isPrivate ? (
            <Lock className="h-4 w-4 text-muted-foreground" />
          ) : (
            <Hash className="h-4 w-4 text-muted-foreground" />
          )}
          <span className="font-semibold">{channel.name}</span>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-6">
          {/* Description */}
          {channel.description && (
            <div>
              <h4 className="mb-2 text-sm font-medium">Description</h4>
              <p className="text-sm text-muted-foreground">{channel.description}</p>
            </div>
          )}

          {/* Notifications */}
          <div>
            <h4 className="mb-2 text-sm font-medium">Notifications</h4>
            <Select
              value={currentMembership?.notificationPref || 'all'}
              onValueChange={(value) => handleNotificationChange(value as ChannelNotificationPref)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4" />
                    All messages
                  </div>
                </SelectItem>
                <SelectItem value="mentions">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4" />
                    Mentions only
                  </div>
                </SelectItem>
                <SelectItem value="none">
                  <div className="flex items-center gap-2">
                    <BellOff className="h-4 w-4" />
                    None
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Separator />

          {/* Members */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-sm font-medium">Members ({members.length})</h4>
              {canManageMembers && (
                <Button variant="ghost" size="sm" onClick={() => setIsAddMembersOpen(true)}>
                  <UserPlus className="mr-1 h-4 w-4" />
                  Add
                </Button>
              )}
            </div>

            <div className="space-y-1">
              {sortedMembers.map((member) => (
                <MemberItem
                  key={member.id}
                  member={member}
                  isOwner={member.role === 'owner'}
                  canManage={canManageMembers}
                  currentUserId={currentUserId}
                  onRemove={() => handleRemoveMember(member.userId)}
                />
              ))}
            </div>
          </div>

          <Separator />

          {/* Actions */}
          <div className="space-y-2">
            {!isOwner && (
              <Button
                variant="outline"
                className="w-full justify-start text-muted-foreground"
                onClick={() => setConfirmLeave(true)}
              >
                <LogOut className="mr-2 h-4 w-4" />
                Leave channel
              </Button>
            )}

            {isOwner && (
              <Button
                variant="outline"
                className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete channel
              </Button>
            )}
          </div>
        </div>
      </ScrollArea>

      {/* Leave Confirmation */}
      <AlertDialog open={confirmLeave} onOpenChange={setConfirmLeave}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave #{channel.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              You'll no longer receive messages from this channel. You can rejoin anytime if it's public.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleLeave} disabled={leaveChannel.isPending}>
              {leaveChannel.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Leave
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Confirmation */}
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete #{channel.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the channel and all messages. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleteChannel.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteChannel.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Add Members Dialog */}
      <AddMembersDialog open={isAddMembersOpen} onOpenChange={setIsAddMembersOpen} channel={channel} />
    </div>
  )
}
