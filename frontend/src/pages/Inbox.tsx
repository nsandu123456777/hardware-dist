/**
 * Inbox Page
 *
 * Unified inbox for all conversation channels (email, SMS, WhatsApp, chat).
 * Supports multi-channel via Chatwoot and direct email integrations.
 */

import { useState, useEffect, useCallback, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PageContainer } from '@/components/layout'
import { cn } from '@/utils/cn'
import { Mail, Loader2 } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { toast } from 'sonner'
import {
  ConversationList,
  ConversationDetail,
  ContactPanel,
  type FilterValue,
  type WorkflowFilterValue,
  type WorkflowTypeValue,
  type RecruitmentStageValue,
  type ReadStateValue,
} from '@/components/inbox'
import { ChannelIcon } from '@/components/inbox/shared/ChannelIcon'
import { FolderTagDialog } from '@/components/inbox/Organization'
import {
  useConversations,
  useConversation,
  useCreateConversation,
  useSendMessage,
  useInboxStats,
  useInboxEmailConnections,
  useAvailableChannels,
  type ConversationChannel,
  type AssignmentFilter,
  type SortOption,
} from '@/hooks/api/useInbox'
import { useContacts } from '@/hooks/api/useContacts'
import type { InboxFolder, InboxTag } from '@/hooks/api'
import { useInboxFolders, useSmartFolderConversations } from '@/hooks/api/useInboxFolders'
import { useIsMobile } from '@/hooks/useIsMobile'

// Phase R.10 — recruitment stage chip values. Kept module-scoped so the
// reference is stable across renders.
const RECRUITMENT_STAGE_VALUES: readonly RecruitmentStageValue[] = [
  'all',
  'pending_review',
  'called_in',
  'awaiting_assessment',
  'booked',
  'manpower',
  'rejected',
  'range_bookings',
]

export default function Inbox(): JSX.Element {
  const [searchParams, setSearchParams] = useSearchParams()
  const [searchQuery, setSearchQuery] = useState('')
  const [filter, setFilter] = useState<FilterValue>('all')
  const [assignmentFilter, setAssignmentFilter] = useState<AssignmentFilter>('all')
  const [sortOption, setSortOption] = useState<SortOption>('newest')
  // Hardware Distribution demo: single flat enquiries inbox — no NSA workflow
  // split. 'all' means no server-side workflow filter, so every conversation
  // (the RFQ emails) shows.
  const initialWorkflow = (searchParams.get('inbox') ?? 'all') as WorkflowFilterValue
  const [workflowFilter, setWorkflowFilter] = useState<WorkflowFilterValue>(
    initialWorkflow === 'quoting' || initialWorkflow === 'recruitment' ? initialWorkflow : 'all'
  )
  // Phase R.9 — secondary chip row inside the QUOTING workflow.
  const initialWorkflowType = (searchParams.get('type') ?? 'all') as WorkflowTypeValue
  const [workflowType, setWorkflowType] = useState<WorkflowTypeValue>(
    initialWorkflowType === 'inquiry' || initialWorkflowType === 'correspondence' ? initialWorkflowType : 'all'
  )
  // Phase R.10 — recruitment stage chip row (replaces Applications/Correspondence
  // when workflow === 'recruitment'). Persisted on the URL as `?stage=...`.
  const initialRecruitmentStageRaw = searchParams.get('stage') ?? 'all'
  const [recruitmentStage, setRecruitmentStage] = useState<RecruitmentStageValue>(
    (RECRUITMENT_STAGE_VALUES as readonly string[]).includes(initialRecruitmentStageRaw)
      ? (initialRecruitmentStageRaw as RecruitmentStageValue)
      : 'all'
  )
  // R.15 / R.16 — read-state chip (Unread / All / Read). R.16 changed the
  // default from Unread to All: the operator wants Outlook-style behavior
  // where clicking a thread doesn't make it disappear from the list. Unread
  // and Read remain as optional views.
  const initialReadStateRaw = searchParams.get('read') ?? 'all'
  const [readState, setReadState] = useState<ReadStateValue>(
    initialReadStateRaw === 'all' || initialReadStateRaw === 'read' || initialReadStateRaw === 'unread'
      ? (initialReadStateRaw as ReadStateValue)
      : 'all'
  )
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null)
  const [isComposeOpen, setIsComposeOpen] = useState(false)
  const [isContactPanelOpen, setIsContactPanelOpen] = useState(false)
  const isMobile = useIsMobile()

  // Tag dialog state (for TagPicker's create tag functionality)
  const [folderTagDialogOpen, setFolderTagDialogOpen] = useState(false)
  const [folderTagDialogType, setFolderTagDialogType] = useState<'folder' | 'tag'>('folder')
  const [folderTagEditItem, setFolderTagEditItem] = useState<InboxFolder | InboxTag | null>(null)

  // Bulk selection state
  const [bulkMode, setBulkMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  // Get folder/tag from URL params (must be extracted first for other hooks)
  const folderId = searchParams.get('folderId')
  const tagId = searchParams.get('tagId')

  // API hooks - folders must load first to determine if smart folder
  const queryClient = useQueryClient()
  const { data: foldersData, isLoading: foldersLoading } = useInboxFolders()
  const folders = foldersData || []

  // Detect if selected folder is smart
  const selectedFolder = folders.find((f) => f.id === folderId)
  const isSmartFolder = selectedFolder?.type === 'smart'

  // Track whether we're still determining folder type
  // If folderId is set but folders haven't loaded yet, we don't know the type
  const folderTypeUnknown = !!folderId && foldersLoading

  // Build query params for API - MUST use useMemo to ensure correct dependencies
  const queryParams = useMemo(() => {
    const params: Record<string, string> = {}

    if (searchQuery) params.search = searchQuery

    // Add assignment filter (Mine/Unassigned/All tabs)
    if (assignmentFilter !== 'all') {
      params.assignment = assignmentFilter
    }

    // Add status/channel filter
    if (filter !== 'all') {
      if (['open', 'closed', 'archived'].includes(filter)) {
        params.status = filter
      } else {
        params.channel = filter
      }
    }

    // Add sort params
    if (sortOption === 'oldest') {
      params.sortBy = 'lastMessageAt'
      params.sortOrder = 'asc'
    } else if (sortOption === 'unread') {
      params.sortBy = 'unreadCount'
      params.sortOrder = 'desc'
    }

    // CRITICAL: Only add folderId for MANUAL folders (NOT smart folders)
    // Smart folders use useSmartFolderConversations hook instead of junction table lookup
    // Also don't add if we're still loading folders (don't know if smart yet)
    if (folderId && !isSmartFolder && !folderTypeUnknown) {
      params.folderId = folderId
    }

    // Tags work for both folder types
    if (tagId) {
      params.tagId = tagId
    }

    // Hardware Distribution demo: flat enquiries inbox — never send the NSA
    // workflow/stage filters, so every RFQ conversation shows.
    // R.15 — read-state sub-filter.
    if (readState !== 'all') {
      params.readState = readState
    }

    return params
  }, [
    searchQuery,
    assignmentFilter,
    filter,
    sortOption,
    folderId,
    tagId,
    isSmartFolder,
    folderTypeUnknown,
    workflowFilter,
    workflowType,
    recruitmentStage,
    readState,
  ])

  // Use smart folder query when applicable
  const { data: smartFolderData, isLoading: isLoadingSmartFolder } = useSmartFolderConversations(
    isSmartFolder ? folderId : null,
    { skip: 0, take: 50 }
  )

  // Regular conversations query - skip if folder type unknown to prevent wrong query
  const { data: conversationsData, isLoading: conversationsLoading } = useConversations(
    folderTypeUnknown ? {} : queryParams
  )
  const { data: selectedConversation } = useConversation(selectedConversationId || '')
  const { data: stats } = useInboxStats()
  const { data: contactsData } = useContacts({ limit: 100 })
  const { data: emailConnections } = useInboxEmailConnections()
  const { data: availableChannels, isLoading: channelsLoading } = useAvailableChannels()
  const createConversationMutation = useCreateConversation()
  const sendMessageMutation = useSendMessage()

  // Status update mutation
  const updateConversationStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'open' | 'closed' | 'archived' }) => {
      const response = await api.patch(`/inbox/conversations/${id}`, { status })
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inbox', 'conversations'] })
      queryClient.invalidateQueries({ queryKey: ['inbox', 'stats'] })
    },
  })

  // Merge conversations: use smart folder data if applicable, otherwise regular data
  // Memoized to prevent dependency changes on every render
  const conversations = useMemo(
    () => (isSmartFolder ? (smartFolderData?.conversations ?? []) : conversationsData?.conversations || []),
    [isSmartFolder, smartFolderData?.conversations, conversationsData?.conversations]
  )

  // Loading state considers smart folder loading when applicable
  // Also loading while we determine folder type
  const isLoadingConversations = folderTypeUnknown || (isSmartFolder ? isLoadingSmartFolder : conversationsLoading)

  const contacts = contactsData?.data || []
  const defaultEmailConnection = emailConnections?.find((c) => c.isDefault) || emailConnections?.[0]

  // Handle conversationId URL parameter for deep linking
  useEffect(() => {
    const conversationIdParam = searchParams.get('conversationId')
    if (conversationIdParam && conversationIdParam !== selectedConversationId) {
      setSelectedConversationId(conversationIdParam)

      // Check if conversation is in current list
      const isConversationInList = conversations.some((c) => c.id === conversationIdParam)

      // If not in list and we have conversations loaded, clear filters to show all
      if (!isConversationInList && conversations.length > 0 && !isLoadingConversations) {
        setFilter('all')
        setAssignmentFilter('all')
      }

      // Clear the URL param after selecting
      searchParams.delete('conversationId')
      setSearchParams(searchParams, { replace: true })
    }
  }, [
    searchParams,
    selectedConversationId,
    setSearchParams,
    conversations,
    isLoadingConversations,
    setFilter,
    setAssignmentFilter,
  ])

  // Compose dialog state
  const [composeChannel, setComposeChannel] = useState<ConversationChannel>('email')
  const [composeContactId, setComposeContactId] = useState<string>('')
  const [composeSubject, setComposeSubject] = useState('')
  const [composeContent, setComposeContent] = useState('')
  const [composeEmailConnectionId, setComposeEmailConnectionId] = useState<string>('')

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't capture if user is typing in input/textarea
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.key === 'Escape') {
          ;(e.target as HTMLElement).blur()
        }
        return
      }

      if (e.key === 'Escape') {
        e.preventDefault()
        if (isMobile && selectedConversationId) {
          setSelectedConversationId(null)
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isMobile, selectedConversationId])

  const handleSelectConversation = useCallback((id: string) => {
    setSelectedConversationId(id)
  }, [])

  // Sync workflow filter ↔ URL (?inbox=…). R.15: 'all' is no longer a
  // valid value; clears workflow-specific secondary chips when switching.
  const handleWorkflowFilterChange = useCallback(
    (value: WorkflowFilterValue) => {
      setWorkflowFilter(value)
      setWorkflowType('all')
      setRecruitmentStage('all')
      const next = new URLSearchParams(searchParams)
      next.set('inbox', value)
      next.delete('type')
      next.delete('stage')
      setSearchParams(next, { replace: true })
    },
    [searchParams, setSearchParams]
  )

  // Phase R.9 — quoting secondary chip handler.
  const handleWorkflowTypeChange = useCallback(
    (value: WorkflowTypeValue) => {
      setWorkflowType(value)
      const next = new URLSearchParams(searchParams)
      if (value === 'all') next.delete('type')
      else next.set('type', value)
      setSearchParams(next, { replace: true })
    },
    [searchParams, setSearchParams]
  )

  // Phase R.10 — recruitment stage chip handler. Mirrors the workflow handler
  // pattern; strips the URL param when set to 'all'.
  const handleRecruitmentStageChange = useCallback(
    (value: RecruitmentStageValue) => {
      setRecruitmentStage(value)
      const next = new URLSearchParams(searchParams)
      if (value === 'all') next.delete('stage')
      else next.set('stage', value)
      setSearchParams(next, { replace: true })
    },
    [searchParams, setSearchParams]
  )

  // R.15 / R.16 — read-state chip handler. Strips the URL param when 'all'
  // (the new default after R.16) so the canonical inbox URL is clean.
  const handleReadStateChange = useCallback(
    (value: ReadStateValue) => {
      setReadState(value)
      const next = new URLSearchParams(searchParams)
      if (value === 'all') next.delete('read')
      else next.set('read', value)
      setSearchParams(next, { replace: true })
    },
    [searchParams, setSearchParams]
  )

  // Phase R.4: respect external URL changes (e.g. sidebar nav into ?inbox=recruitment)
  useEffect(() => {
    const urlWorkflow = searchParams.get('inbox')
    const normalized: WorkflowFilterValue =
      urlWorkflow === 'quoting' || urlWorkflow === 'recruitment' ? urlWorkflow : 'recruitment'
    setWorkflowFilter((prev) => (prev === normalized ? prev : normalized))
    const urlType = searchParams.get('type')
    const normalizedType: WorkflowTypeValue =
      urlType === 'inquiry' || urlType === 'correspondence' ? urlType : 'all'
    setWorkflowType((prev) => (prev === normalizedType ? prev : normalizedType))
    const urlStage = searchParams.get('stage')
    const normalizedStage: RecruitmentStageValue = (RECRUITMENT_STAGE_VALUES as readonly string[]).includes(
      urlStage ?? 'all'
    )
      ? (urlStage as RecruitmentStageValue)
      : 'all'
    setRecruitmentStage((prev) => (prev === normalizedStage ? prev : normalizedStage))
  }, [searchParams])

  const handleCreateConversation = async () => {
    // Validate contact selection
    if (!composeContactId) {
      toast.error('Please select a contact')
      return
    }

    // For email channel, require an email connection
    if (composeChannel === 'email' && !composeEmailConnectionId && !defaultEmailConnection) {
      toast.error('No email account configured. Please connect an email account in Settings.')
      return
    }

    try {
      const conversation = await createConversationMutation.mutateAsync({
        channel: composeChannel,
        contactId: composeContactId,
        subject: composeSubject || null,
        emailConnectionId:
          composeChannel === 'email' ? composeEmailConnectionId || defaultEmailConnection?.id || null : null,
      })

      // Send the first message if content provided
      if (composeContent.trim()) {
        await sendMessageMutation.mutateAsync({
          conversationId: conversation.id,
          data: { content: composeContent.trim() },
        })
      }

      // Reset and close
      setIsComposeOpen(false)
      setComposeChannel('email')
      setComposeContactId('')
      setComposeSubject('')
      setComposeContent('')
      setComposeEmailConnectionId('')
      setSelectedConversationId(conversation.id)
      toast.success('Conversation created')
    } catch {
      toast.error('Failed to create conversation')
    }
  }

  // Handler for TagPicker's create tag functionality
  const handleCreateTag = () => {
    setFolderTagDialogType('tag')
    setFolderTagEditItem(null)
    setFolderTagDialogOpen(true)
  }

  // Single status change handler
  const handleStatusChange = useCallback(
    (conversationId: string, status: 'open' | 'closed' | 'archived') => {
      updateConversationStatus.mutate({ id: conversationId, status })
      toast.success(`Conversation ${status === 'archived' ? 'archived' : status === 'closed' ? 'closed' : 'reopened'}`)
    },
    [updateConversationStatus]
  )

  // Bulk status change handler
  const handleBulkStatusChange = useCallback(
    async (status: 'open' | 'closed' | 'archived') => {
      const ids = Array.from(selectedIds)

      // Update all in parallel
      await Promise.all(ids.map((id) => updateConversationStatus.mutateAsync({ id, status })))

      toast.success(
        `${ids.length} conversation(s) ${status === 'archived' ? 'archived' : status === 'closed' ? 'closed' : 'reopened'}`
      )
      setSelectedIds(new Set())
      setBulkMode(false)
    },
    [selectedIds, updateConversationStatus]
  )

  // Clear selection when navigating between folders/tags
  useEffect(() => {
    setSelectedIds(new Set())
    setBulkMode(false)
  }, [folderId, tagId])

  return (
    <PageContainer variant="full" className="flex overflow-hidden">
      {/* Conversation List */}
      <ConversationList
        conversations={conversations}
        selectedId={selectedConversationId}
        onSelect={handleSelectConversation}
        isLoading={isLoadingConversations}
        openCount={stats?.open || 0}
        mineCount={stats?.mine || 0}
        unassignedCount={stats?.unassigned || 0}
        allCount={stats?.total || 0}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filter={filter}
        onFilterChange={setFilter}
        assignmentFilter={assignmentFilter}
        onAssignmentFilterChange={setAssignmentFilter}
        sortOption={sortOption}
        onSortChange={setSortOption}
        onCompose={() => setIsComposeOpen(true)}
        onStatusChange={handleStatusChange}
        bulkMode={bulkMode}
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        onBulkStatusChange={handleBulkStatusChange}
        onToggleBulkMode={() => setBulkMode(!bulkMode)}
        onClearSelection={() => {
          setSelectedIds(new Set())
          setBulkMode(false)
        }}
        workflowFilter={workflowFilter}
        onWorkflowFilterChange={handleWorkflowFilterChange}
        workflowType={workflowType}
        onWorkflowTypeChange={handleWorkflowTypeChange}
        recruitmentStage={recruitmentStage}
        onRecruitmentStageChange={handleRecruitmentStageChange}
        readState={readState}
        onReadStateChange={handleReadStateChange}
      />

      {/* Desktop: Inline conversation detail + Contact Panel */}
      {!isMobile && (
        <>
          <div className="hidden flex-1 flex-col lg:flex min-w-0">
            <ConversationDetail
              conversationId={selectedConversationId}
              onToggleContactPanel={() => setIsContactPanelOpen(!isContactPanelOpen)}
              isContactPanelOpen={isContactPanelOpen}
              onCreateTag={handleCreateTag}
            />
          </div>

          {/* Right Panel - Contact information */}
          <div
            className={cn(
              'transition-all duration-200 ease-out',
              selectedConversation && isContactPanelOpen ? 'w-80 opacity-100' : 'w-0 opacity-0 overflow-hidden'
            )}
          >
            {selectedConversation && (
              <ContactPanel conversation={selectedConversation} onClose={() => setIsContactPanelOpen(false)} />
            )}
          </div>
        </>
      )}

      {/* Mobile: Sheet/drawer for conversation detail */}
      {isMobile && (
        <Sheet
          open={!!selectedConversationId}
          onOpenChange={(open) => {
            if (!open) setSelectedConversationId(null)
          }}
        >
          <SheetContent side="right" className="w-full sm:max-w-lg p-0 flex flex-col">
            <ConversationDetail conversationId={selectedConversationId} onCreateTag={handleCreateTag} />
          </SheetContent>
        </Sheet>
      )}

      {/* Compose Dialog */}
      <Dialog open={isComposeOpen} onOpenChange={setIsComposeOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New Conversation</DialogTitle>
            <DialogDescription>Start a new conversation with a contact</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Channel</label>
                <Select
                  value={composeChannel}
                  onValueChange={(v) => {
                    setComposeChannel(v as ConversationChannel)
                    // Clear selection when switching channels
                    setComposeContactId('')
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {channelsLoading ? (
                      <div className="flex items-center justify-center p-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                      </div>
                    ) : (
                      availableChannels?.map((channel) => (
                        <SelectItem key={channel.type} value={channel.type}>
                          <div className="flex items-center gap-2">
                            <ChannelIcon channel={channel.type} />
                            <span>{channel.name}</span>
                            {channel.identifier && (
                              <span className="text-xs text-muted-foreground">({channel.identifier})</span>
                            )}
                          </div>
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Contact</label>
                <Select value={composeContactId} onValueChange={setComposeContactId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select contact" />
                  </SelectTrigger>
                  <SelectContent>
                    {contacts.map((contact) => (
                      <SelectItem key={contact.id} value={contact.id}>
                        {contact.firstName} {contact.lastName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {composeChannel === 'email' && (
              <>
                {emailConnections && emailConnections.length > 1 && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Send from</label>
                    <Select
                      value={composeEmailConnectionId || defaultEmailConnection?.id || ''}
                      onValueChange={setComposeEmailConnectionId}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select email account" />
                      </SelectTrigger>
                      <SelectContent>
                        {emailConnections.map((conn) => (
                          <SelectItem key={conn.id} value={conn.id}>
                            <div className="flex items-center gap-2">
                              <Mail className="h-4 w-4" />
                              <span>{conn.emailAddress}</span>
                              {conn.isDefault && (
                                <Badge variant="secondary" className="text-xs">
                                  Default
                                </Badge>
                              )}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                {emailConnections && emailConnections.length === 1 && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground">Send from</label>
                    <p className="text-sm">{emailConnections[0].emailAddress}</p>
                  </div>
                )}
                {(!emailConnections || emailConnections.length === 0) && (
                  <div className="rounded-md bg-yellow-50 dark:bg-yellow-900/20 p-3">
                    <p className="text-sm text-yellow-800 dark:text-yellow-200">
                      No email account configured.{' '}
                      <Link to="/settings?tab=integrations" className="underline font-medium">
                        Connect an email account
                      </Link>
                    </p>
                  </div>
                )}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Subject</label>
                  <Input
                    placeholder="Enter subject..."
                    value={composeSubject}
                    onChange={(e) => setComposeSubject(e.target.value)}
                  />
                </div>
              </>
            )}
            <div className="space-y-2">
              <label className="text-sm font-medium">Message</label>
              <Textarea
                placeholder="Type your message..."
                value={composeContent}
                onChange={(e) => setComposeContent(e.target.value)}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsComposeOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreateConversation}
              disabled={!composeContactId || createConversationMutation.isPending}
            >
              {createConversationMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create & Send
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Folder/Tag Dialog (for TagPicker's create tag functionality) */}
      <FolderTagDialog
        open={folderTagDialogOpen}
        onOpenChange={setFolderTagDialogOpen}
        type={folderTagDialogType}
        editItem={folderTagEditItem}
      />
    </PageContainer>
  )
}
