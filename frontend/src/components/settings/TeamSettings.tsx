/**
 * Team Settings Component
 *
 * Manages team members - invite, update roles, remove.
 * Connected to the tenant members API.
 */

import { useState } from 'react'
import { toast } from 'sonner'
import { Users, UserPlus, MoreVertical, Mail, Loader2, Shield, Crown, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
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
import { useAuthStore } from '@/store/auth'
import {
  useTeamMembers,
  useInviteMember,
  useUpdateMemberRole,
  useRemoveMember,
  type TeamMember,
} from '@/hooks/api/useTeamMembers'
import { getInitials, getFullName } from '@/utils/format'
import { getErrorMessage } from '@/utils/errors'

export function TeamSettings(): JSX.Element {
  const { user: currentUser } = useAuthStore()
  const { data, isLoading, error } = useTeamMembers()
  const inviteMember = useInviteMember()
  const updateRole = useUpdateMemberRole()
  const removeMember = useRemoveMember()

  const members = data?.members || []
  const availableRoles = data?.roles || []

  const [inviteDialogOpen, setInviteDialogOpen] = useState(false)
  const [removeDialogOpen, setRemoveDialogOpen] = useState<string | null>(null)
  const [inviteForm, setInviteForm] = useState({
    email: '',
    firstName: '',
    lastName: '',
    roleId: '',
  })

  const currentMember = members.find((m) => m.user.id === currentUser?.id)
  const isOwnerOrAdmin = currentMember?.isOwner || currentMember?.role.name.toLowerCase() === 'admin'

  function getMemberInitials(member: TeamMember): string {
    const fullName = getFullName(member.user.firstName, member.user.lastName)
    return getInitials(fullName, member.user.email)
  }

  function getMemberFullName(member: TeamMember): string {
    return getFullName(member.user.firstName, member.user.lastName, member.user.email)
  }

  function resetInviteForm(): void {
    setInviteForm({ email: '', firstName: '', lastName: '', roleId: '' })
  }

  async function handleInvite(): Promise<void> {
    if (!inviteForm.email || !inviteForm.firstName || !inviteForm.lastName || !inviteForm.roleId) {
      toast.error('Please fill in all required fields')
      return
    }

    try {
      await inviteMember.mutateAsync(inviteForm)
      toast.success(`Invitation sent to ${inviteForm.email}`)
      setInviteDialogOpen(false)
      resetInviteForm()
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to send invitation'))
    }
  }

  async function handleRoleChange(memberId: string, roleId: string): Promise<void> {
    try {
      await updateRole.mutateAsync({ memberId, roleId })
      toast.success('Role updated')
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to update role'))
    }
  }

  async function handleRemove(memberId: string): Promise<void> {
    try {
      await removeMember.mutateAsync(memberId)
      toast.success('Member removed')
      setRemoveDialogOpen(null)
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to remove member'))
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-6 text-center">
        <p className="text-destructive">Failed to load team members</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => window.location.reload()}>
          Retry
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Team Members</h3>
          <p className="text-xs text-muted-foreground">Manage your team and their permissions</p>
        </div>
        {isOwnerOrAdmin && (
          <Button onClick={() => setInviteDialogOpen(true)}>
            <UserPlus className="h-4 w-4 mr-2" />
            Invite Member
          </Button>
        )}
      </div>

      {/* Members List */}
      <div className="rounded-lg border divide-y">
        {members.map((member) => {
          const isCurrentUser = member.user.id === currentUser?.id
          const canManage = isOwnerOrAdmin && !isCurrentUser && !member.isOwner

          return (
            <div key={member.id} className="flex items-center justify-between p-4 hover:bg-muted/50">
              <div className="flex items-center gap-3">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={member.user.avatar || undefined} />
                  <AvatarFallback className="bg-primary/10 text-primary">{getMemberInitials(member)}</AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-medium">
                    {getMemberFullName(member)}
                    {isCurrentUser && <span className="text-muted-foreground ml-2">(you)</span>}
                  </p>
                  <p className="text-sm text-muted-foreground">{member.user.email}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Badge variant={member.isOwner ? 'default' : 'secondary'}>
                  {member.isOwner ? (
                    <>
                      <Crown className="h-3 w-3 mr-1" />
                      Owner
                    </>
                  ) : (
                    <>
                      <Shield className="h-3 w-3 mr-1" />
                      {member.role.name}
                    </>
                  )}
                </Badge>

                {canManage && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {availableRoles
                        .filter((role) => role.id !== member.role.id && role.name !== 'Owner')
                        .map((role) => (
                          <DropdownMenuItem key={role.id} onClick={() => handleRoleChange(member.id, role.id)}>
                            <Shield className="h-4 w-4 mr-2" />
                            Change to {role.name}
                          </DropdownMenuItem>
                        ))}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => setRemoveDialogOpen(member.id)}
                        className="text-destructive focus:text-destructive"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Remove
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            </div>
          )
        })}

        {members.length === 0 && (
          <div className="p-8 text-center text-muted-foreground">
            <Users className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p>No team members yet</p>
          </div>
        )}
      </div>

      {/* Invite Dialog */}
      <Dialog
        open={inviteDialogOpen}
        onOpenChange={(open) => {
          setInviteDialogOpen(open)
          if (!open) resetInviteForm()
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite Team Member</DialogTitle>
            <DialogDescription>Send an invitation to add a new member to your team.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name *</Label>
                <Input
                  id="firstName"
                  value={inviteForm.firstName}
                  onChange={(e) => setInviteForm((f) => ({ ...f, firstName: e.target.value }))}
                  placeholder="John"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name *</Label>
                <Input
                  id="lastName"
                  value={inviteForm.lastName}
                  onChange={(e) => setInviteForm((f) => ({ ...f, lastName: e.target.value }))}
                  placeholder="Doe"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email Address *</Label>
              <Input
                id="email"
                type="email"
                value={inviteForm.email}
                onChange={(e) => setInviteForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="colleague@company.com"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="role">Role *</Label>
              <Select
                value={inviteForm.roleId}
                onValueChange={(value) => setInviteForm((f) => ({ ...f, roleId: value }))}
              >
                <SelectTrigger id="role">
                  <SelectValue placeholder="Select a role" />
                </SelectTrigger>
                <SelectContent>
                  {availableRoles
                    .filter((role) => role.name !== 'Owner')
                    .map((role) => (
                      <SelectItem key={role.id} value={role.id}>
                        {role.name}
                        {role.description && <span className="text-muted-foreground ml-2">- {role.description}</span>}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleInvite} disabled={inviteMember.isPending}>
              {inviteMember.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              <Mail className="h-4 w-4 mr-2" />
              Send Invitation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove Confirmation Dialog */}
      <AlertDialog open={!!removeDialogOpen} onOpenChange={() => setRemoveDialogOpen(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Team Member?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the member from your team. They will lose access to all team resources. This action
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => removeDialogOpen && handleRemove(removeDialogOpen)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {removeMember.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Remove Member
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export default TeamSettings
