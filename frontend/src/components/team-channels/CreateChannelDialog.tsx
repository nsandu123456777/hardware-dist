/**
 * Create Channel Dialog Component
 *
 * Dialog for creating channels and conversations:
 * - Public channels (#)
 * - Private channels (lock)
 * - Direct messages (1:1)
 * - Group chats (2-10 people)
 */

import { useState, useMemo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2, Hash, Lock, User, Users, X, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useCreateTeamChannel } from '@/hooks/api/useTeamChannels'
import { useCreateDirectConversation } from '@/hooks/api/useDirectMessages'
import { useCreateDynamicGroup, usePreviewFilterResults } from '@/hooks/api/useDynamicGroups'
import type { DynamicGroupFilterRules } from '@/types/dynamic-groups'
import { useTeamMembers, type TeamMember } from '@/hooks/api/useTeamMembers'
import { useAuthStore } from '@/store/auth'
import { getErrorMessage } from '@/utils/errors'
import { cn } from '@/utils/cn'
import { SimpleFilterBuilder, type RuleGroupType } from '@/components/filters/SimpleFilterBuilder'

type ConversationType = 'channel' | 'dm' | 'dynamic'

interface CreateChannelDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialTab?: ConversationType
}

export function CreateChannelDialog({
  open,
  onOpenChange,
  initialTab = 'channel',
}: CreateChannelDialogProps): JSX.Element {
  const [tab, setTab] = useState<ConversationType>(initialTab)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isPrivate, setIsPrivate] = useState(false)
  const [selectedUsers, setSelectedUsers] = useState<TeamMember[]>([])
  const [userSearch, setUserSearch] = useState('')
  const [filterRules, setFilterRules] = useState<RuleGroupType | null>(null)
  const navigate = useNavigate()
  const { user, tenants, currentTenant } = useAuthStore()
  const currentUserId = user?.id || ''

  // Check if user is corporate (can create dynamic groups)
  const currentMembership = tenants.find((t) => t.tenant.id === currentTenant?.id)
  const isCorporate = currentMembership?.effectiveCorporate ?? false

  const createChannel = useCreateTeamChannel()
  const createConversation = useCreateDirectConversation()
  const createDynamicGroup = useCreateDynamicGroup()
  const { data: teamData } = useTeamMembers()

  // Map frontend operators to backend operators
  const mapOperator = (op: string): 'equals' | 'notEquals' | 'contains' | 'in' | 'notIn' => {
    const operatorMap: Record<string, 'equals' | 'notEquals' | 'contains' | 'in' | 'notIn'> = {
      '=': 'equals',
      '!=': 'notEquals',
      contains: 'contains',
      in: 'in',
      notIn: 'notIn',
    }
    return operatorMap[op] || 'equals'
  }

  // Convert filter rules to backend format for preview
  const backendFilterRules: DynamicGroupFilterRules | null = useMemo(() => {
    if (!filterRules || filterRules.rules.length === 0) return null
    return {
      rules: filterRules.rules.map((r) => ({
        field: r.field,
        operator: mapOperator(r.operator),
        value: r.value,
      })),
      logic: filterRules.combinator === 'and' ? 'AND' : 'OR',
    }
  }, [filterRules])

  // Preview matched users
  const { data: previewData, isLoading: isLoadingPreview } = usePreviewFilterResults(backendFilterRules)

  // Handle filter changes
  const handleFilterChange = useCallback((query: RuleGroupType) => {
    setFilterRules(query)
  }, [])

  // Filter team members for selection (exclude self)
  const availableUsers = useMemo(() => {
    if (!teamData?.members) return []
    return teamData.members.filter((m) => {
      if (m.user.id === currentUserId) return false
      if (selectedUsers.some((s) => s.user.id === m.user.id)) return false
      if (userSearch) {
        const searchLower = userSearch.toLowerCase()
        const fullName = `${m.user.firstName} ${m.user.lastName}`.toLowerCase()
        return fullName.includes(searchLower) || m.user.email.toLowerCase().includes(searchLower)
      }
      return true
    })
  }, [teamData?.members, currentUserId, selectedUsers, userSearch])

  function resetForm(): void {
    setName('')
    setDescription('')
    setIsPrivate(false)
    setSelectedUsers([])
    setUserSearch('')
    setFilterRules(null)
  }

  function handleClose(): void {
    onOpenChange(false)
    resetForm()
  }

  function handleSelectUser(member: TeamMember): void {
    if (tab === 'dm' && selectedUsers.length === 0) {
      // For 1:1 DM, limit to 1 person
      setSelectedUsers([member])
    } else {
      // For group chat, limit to 9 (10 total including self)
      if (selectedUsers.length < 9) {
        setSelectedUsers([...selectedUsers, member])
      }
    }
    setUserSearch('')
  }

  function handleRemoveUser(userId: string): void {
    setSelectedUsers(selectedUsers.filter((u) => u.user.id !== userId))
  }

  async function handleSubmitChannel(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!name.trim()) return

    try {
      const channel = await createChannel.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
        isPrivate,
      })
      toast.success(`Channel #${channel.name} created`)
      handleClose()
      navigate(`/team/channel/${channel.id}`)
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to create channel'))
    }
  }

  async function handleSubmitDM(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (selectedUsers.length === 0) return

    try {
      const participantIds = selectedUsers.map((u) => u.user.id)
      const isGroup = selectedUsers.length > 1

      const conversation = await createConversation.mutateAsync({
        participantIds,
        type: isGroup ? 'group' : 'direct',
      })

      const displayName = isGroup
        ? `group with ${selectedUsers.length} people`
        : `${selectedUsers[0].user.firstName} ${selectedUsers[0].user.lastName}`

      toast.success(`Started conversation with ${displayName}`)
      handleClose()
      navigate(`/team/dm/${conversation.id}`)
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to start conversation'))
    }
  }

  async function handleSubmitDynamicGroup(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!name.trim() || !backendFilterRules || backendFilterRules.rules.length === 0) return

    try {
      const group = await createDynamicGroup.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
        filterRules: backendFilterRules,
      })
      toast.success(`Dynamic group "${group.name}" created`)
      handleClose()
      navigate(`/team/group/${group.id}`)
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to create dynamic group'))
    }
  }

  const isLoading = createChannel.isPending || createConversation.isPending || createDynamicGroup.isPending
  const canSubmitChannel = name.trim().length > 0
  const canSubmitDM = selectedUsers.length > 0
  const canSubmitDynamicGroup = name.trim().length > 0 && backendFilterRules && backendFilterRules.rules.length > 0

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New conversation</DialogTitle>
          <DialogDescription>Create a channel for your team or start a direct message.</DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(v) => setTab(v as ConversationType)} className="w-full">
          <TabsList className={cn('grid w-full', isCorporate ? 'grid-cols-3' : 'grid-cols-2')}>
            <TabsTrigger value="channel" className="gap-2">
              <Hash className="h-4 w-4" />
              Channel
            </TabsTrigger>
            <TabsTrigger value="dm" className="gap-2">
              <User className="h-4 w-4" />
              Direct Message
            </TabsTrigger>
            {isCorporate && (
              <TabsTrigger value="dynamic" className="gap-2">
                <Sparkles className="h-4 w-4" />
                Dynamic Group
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="channel" className="mt-4">
            <form onSubmit={handleSubmitChannel}>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="channel-name">Name</Label>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">#</span>
                    <Input
                      id="channel-name"
                      placeholder="e.g. marketing"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoFocus
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">Names can't contain spaces or special characters</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="channel-description">Description (optional)</Label>
                  <Textarea
                    id="channel-description"
                    placeholder="What's this channel about?"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={2}
                  />
                </div>

                <div className="flex items-center gap-3 rounded-md border p-3">
                  <button
                    type="button"
                    className={cn(
                      'flex flex-1 items-center gap-2 rounded-md p-2 text-left transition-colors',
                      !isPrivate && 'bg-primary/10 ring-1 ring-primary'
                    )}
                    onClick={() => setIsPrivate(false)}
                  >
                    <Hash className="h-4 w-4" />
                    <div>
                      <p className="text-sm font-medium">Public</p>
                      <p className="text-xs text-muted-foreground">Anyone can join</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    className={cn(
                      'flex flex-1 items-center gap-2 rounded-md p-2 text-left transition-colors',
                      isPrivate && 'bg-primary/10 ring-1 ring-primary'
                    )}
                    onClick={() => setIsPrivate(true)}
                  >
                    <Lock className="h-4 w-4" />
                    <div>
                      <p className="text-sm font-medium">Private</p>
                      <p className="text-xs text-muted-foreground">Invite only</p>
                    </div>
                  </button>
                </div>
              </div>

              <DialogFooter className="mt-6">
                <Button type="button" variant="outline" onClick={handleClose}>
                  Cancel
                </Button>
                <Button type="submit" disabled={!canSubmitChannel || isLoading}>
                  {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Create Channel
                </Button>
              </DialogFooter>
            </form>
          </TabsContent>

          <TabsContent value="dm" className="mt-4">
            <form onSubmit={handleSubmitDM}>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>To</Label>
                  <div className="rounded-md border">
                    {/* Selected users */}
                    {selectedUsers.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 border-b p-2">
                        {selectedUsers.map((member) => (
                          <Badge key={member.user.id} variant="secondary" className="gap-1 pr-1">
                            {member.user.firstName} {member.user.lastName}
                            <button
                              type="button"
                              onClick={() => handleRemoveUser(member.user.id)}
                              className="ml-1 rounded-full hover:bg-muted"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    )}

                    {/* Search input */}
                    <Input
                      placeholder={selectedUsers.length > 0 ? 'Add more people...' : 'Search for people...'}
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      className="border-0 focus-visible:ring-0"
                    />
                  </div>

                  {/* User list */}
                  <ScrollArea className="h-48 rounded-md border">
                    {availableUsers.length === 0 ? (
                      <div className="flex h-full items-center justify-center p-4 text-sm text-muted-foreground">
                        {userSearch ? 'No users found' : 'All team members selected'}
                      </div>
                    ) : (
                      <div className="p-1">
                        {availableUsers.slice(0, 20).map((member) => (
                          <button
                            key={member.user.id}
                            type="button"
                            className="flex w-full items-center gap-3 rounded-md p-2 hover:bg-muted"
                            onClick={() => handleSelectUser(member)}
                          >
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={member.user.avatar || undefined} />
                              <AvatarFallback>
                                {member.user.firstName[0]}
                                {member.user.lastName[0]}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 text-left">
                              <p className="truncate text-sm font-medium">
                                {member.user.firstName} {member.user.lastName}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">{member.user.email}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </ScrollArea>

                  {selectedUsers.length > 1 && (
                    <p className="text-xs text-muted-foreground">
                      <Users className="mr-1 inline-block h-3 w-3" />
                      Creating a group chat with {selectedUsers.length + 1} people (including you)
                    </p>
                  )}
                </div>
              </div>

              <DialogFooter className="mt-6">
                <Button type="button" variant="outline" onClick={handleClose}>
                  Cancel
                </Button>
                <Button type="submit" disabled={!canSubmitDM || isLoading}>
                  {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {selectedUsers.length > 1 ? 'Create Group' : 'Start Chat'}
                </Button>
              </DialogFooter>
            </form>
          </TabsContent>

          {isCorporate && (
            <TabsContent value="dynamic" className="mt-4">
              <form onSubmit={handleSubmitDynamicGroup}>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="dynamic-name">Name</Label>
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-muted-foreground" />
                      <Input
                        id="dynamic-name"
                        placeholder="e.g. All Managers"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        autoFocus
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="dynamic-description">Description (optional)</Label>
                    <Textarea
                      id="dynamic-description"
                      placeholder="What's this group for?"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={2}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Who should be in this group?</Label>
                    <div className="rounded-md border p-3">
                      <SimpleFilterBuilder entityType="teamMember" onChange={handleFilterChange} />
                    </div>
                  </div>

                  {/* Preview section */}
                  {backendFilterRules && backendFilterRules.rules.length > 0 && (
                    <div className="rounded-md border bg-muted/50 p-3">
                      <div className="flex items-center gap-2 text-sm">
                        {isLoadingPreview ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span className="text-muted-foreground">Finding matching users...</span>
                          </>
                        ) : previewData ? (
                          <>
                            <Users className="h-4 w-4 text-muted-foreground" />
                            <span>
                              <strong>{previewData.count}</strong> user{previewData.count !== 1 ? 's' : ''} will be
                              added to this group
                            </span>
                          </>
                        ) : null}
                      </div>
                      {previewData && previewData.users.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {previewData.users.slice(0, 5).map((u) => (
                            <div key={u.id} className="flex items-center gap-1.5 rounded-full bg-background px-2 py-1">
                              <Avatar className="h-5 w-5">
                                <AvatarImage src={u.avatarUrl || undefined} />
                                <AvatarFallback className="text-[10px]">
                                  {u.name
                                    .split(' ')
                                    .map((n) => n[0])
                                    .join('')
                                    .slice(0, 2)
                                    .toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                              <span className="text-xs">{u.name}</span>
                            </div>
                          ))}
                          {previewData.users.length > 5 && (
                            <div className="flex items-center rounded-full bg-background px-2 py-1 text-xs text-muted-foreground">
                              +{previewData.users.length - 5} more
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <DialogFooter className="mt-6">
                  <Button type="button" variant="outline" onClick={handleClose}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={!canSubmitDynamicGroup || isLoading}>
                    {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Create Dynamic Group
                  </Button>
                </DialogFooter>
              </form>
            </TabsContent>
          )}
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
