# Phase 8.1: Team Channels Enhancements - Research

**Researched:** 2026-01-18
**Domain:** Reusable UI components and patterns from existing codebase
**Confidence:** HIGH

## Summary

Phase 8.1 enhances Team Channels with member management UI, rich composer with @mentions/emoji/attachments, and unread message tracking. The critical insight: **MOST components already exist and are production-ready in the inbox/composer system.**

The codebase has a sophisticated, Tiptap-based message composer system in `/frontend/src/components/inbox/Composer/` with:
- Full rich text editing with @mention autocomplete
- Emoji picker with lazy loading
- File attachment system with drag/drop, progress tracking, and GCS upload
- Multi-member selector patterns in deals module

Backend already has:
- `addMembers` API at `/team-channels/:id/members` (POST)
- `parseMentions` in service (detects @channel and @username patterns)
- Full member CRUD with role management

**Primary recommendation:** Reuse inbox Composer components directly. Create `AddMembersDialog` using `MultiAssigneeSelector` pattern. Implement unread tracking similar to inbox `conversation.unreadCount` pattern.

## Reusable Components

### Member Selection Components

#### MultiAssigneeSelector (Multi-select pattern)
**Location:** `/frontend/src/components/deals/MultiAssigneeSelector.tsx`

**What it does:**
- Multi-select dropdown for adding multiple team members
- Uses `useTeamMembers()` hook for data fetching
- Search/filter by name or email
- Badge display with removal
- Popover-based UI using Command component

**How to use for AddMembersDialog:**
```typescript
import { MultiAssigneeSelector } from '@/components/deals/MultiAssigneeSelector'
import { useTeamMembers } from '@/hooks/api/useTeamMembers'

// In AddMembersDialog:
const [selectedUsers, setSelectedUsers] = useState<DealAssigneeInput[]>([])

<MultiAssigneeSelector
  value={selectedUsers}
  onChange={setSelectedUsers}
  placeholder="Add members to channel..."
/>

// On submit:
const userIds = selectedUsers.map(s => s.userId)
await addMembers({ channelId, data: { userIds } })
```

**Key props:**
- `value: DealAssigneeInput[]` - Selected assignees
- `onChange: (assignees: DealAssigneeInput[]) => void` - Selection callback
- `placeholder?: string` - Placeholder text
- `disabled?: boolean` - Disable state

**Adaptations needed:**
- None for basic member selection (ignore role/isPrimary fields)
- Component already filters out selected members from dropdown
- Component already handles search

#### TeamMemberSelector (Single-select pattern)
**Location:** `/frontend/src/components/inbox/TeamMemberSelector.tsx`

**What it does:**
- Single member selection dropdown
- Takes `members` prop (requires pre-fetched data)
- Avatar display in dropdown
- Used in inbox for selecting recipient

**When to use:**
- Not needed for Phase 8.1 (we need multi-select)
- Reference for avatar display patterns

### Inbox Composer System

#### RichTextEditor with Mentions
**Location:** `/frontend/src/components/inbox/Composer/RichTextEditor.tsx`

**What it does:**
- Tiptap-based rich text editor
- Supports bold, italic, underline, lists, links
- Placeholder configuration
- Keyboard shortcuts (Cmd+Enter for send)
- `bare` mode for custom layouts

**How to use in Team Channels:**
```typescript
import { RichTextEditor } from '@/components/inbox/Composer'

const [htmlContent, setHtmlContent] = useState('')
const [textContent, setTextContent] = useState('')

<RichTextEditor
  content={htmlContent}
  onChange={(html, text) => {
    setHtmlContent(html)
    setTextContent(text)
  }}
  placeholder="Message #general"
  onKeyDown={(e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      handleSend()
    }
  }}
/>
```

**Key features:**
- Auto-clears when content prop is set to empty string
- Returns both HTML and plain text
- Prevents duplicate extension warnings with memoization

#### Mention Extension
**Location:** `/frontend/src/components/inbox/Composer/MentionExtension.ts`

**What it does:**
- Configures Tiptap Mention extension
- Autocomplete dropdown triggered by `@`
- Uses Tippy.js for positioning
- Keyboard navigation (arrows, enter, escape)

**How to use:**
```typescript
import { useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { createMentionExtension, type MentionItem } from '@/components/inbox/Composer'
import { useTeamMembers } from '@/hooks/api/useTeamMembers'

const { data: teamMembersData } = useTeamMembers()
const teamMembers = teamMembersData?.members || []

const getMentionItems = (): MentionItem[] => {
  return teamMembers.map(m => ({
    id: m.user.id,
    label: `${m.user.firstName} ${m.user.lastName}`,
    email: m.user.email,
  }))
}

const editor = useEditor({
  extensions: [
    StarterKit,
    Placeholder.configure({ placeholder: 'Type @ to mention...' }),
    createMentionExtension({ getTeamMembers: getMentionItems }),
  ],
  onUpdate: ({ editor }) => {
    setContent(editor.getHTML())
  },
})
```

**Extract mentioned user IDs:**
```typescript
const getMentionedUserIds = (): string[] => {
  if (!editor) return []
  const mentions: string[] = []
  editor.state.doc.descendants((node) => {
    if (node.type.name === 'mention' && node.attrs.id) {
      mentions.push(node.attrs.id)
    }
  })
  return [...new Set(mentions)] // dedupe
}
```

**Mention rendering:**
- Mentions stored as Tiptap nodes with `id` attribute
- Rendered with `.mention` CSS class
- Style with primary color background:
  ```css
  .mention {
    background-color: hsl(var(--primary) / 0.1);
    border-radius: 0.25rem;
    padding: 0.125rem 0.25rem;
    color: hsl(var(--primary));
    font-weight: 500;
  }
  ```

#### MentionList Component
**Location:** `/frontend/src/components/inbox/Composer/MentionList.tsx`

**What it does:**
- Autocomplete dropdown UI for mentions
- Arrow key navigation
- Shows name and email
- Automatically positioned by Tippy.js

**Used by:** MentionExtension (automatic)

#### EmojiPicker
**Location:** `/frontend/src/components/inbox/Composer/EmojiPicker.tsx`

**What it does:**
- Popover emoji picker using emoji-mart
- Lazy loads emoji data (~170KB) only when opened
- Theme-aware (light/dark)
- Returns native emoji string

**How to use:**
```typescript
import { EmojiPicker } from '@/components/inbox/Composer'

const handleEmojiSelect = (emoji: string) => {
  // Insert at cursor position in editor
  editor?.commands.insertContent(emoji)
}

<EmojiPicker
  onEmojiSelect={handleEmojiSelect}
  disabled={false}
/>
```

**Integration pattern from MessageComposer:**
- Renders as small icon button (Smile icon)
- Popover opens on top/left
- Auto-closes after selection

#### AttachmentZone
**Location:** `/frontend/src/components/inbox/Composer/AttachmentZone.tsx`

**What it does:**
- Drag-and-drop file upload zone
- File validation (type, size, count)
- Upload progress tracking
- Preview thumbnails with removal
- GCS presigned URL upload

**How to use:**
```typescript
import { AttachmentZone, useAttachments, type InboxChannel } from '@/components/inbox/Composer'

const {
  attachments,
  isUploading,
  addFiles,
  removeAttachment,
  clearAttachments,
  getAttachmentPayloads,
  canAddMore,
  maxFiles,
  supportsAttachments,
} = useAttachments({
  channel: 'internal', // Use 'internal' channel for team channels
  onUploadError: (error, file) => {
    toast.error(`Failed to upload ${file.name}: ${error}`)
  },
  onValidationError: (error) => {
    toast.error(formatValidationError(error))
  },
})

<AttachmentZone
  channel="internal"
  attachments={attachments}
  canAddMore={canAddMore}
  maxFiles={maxFiles}
  supportsAttachments={supportsAttachments}
  onAddFiles={addFiles}
  onRemove={removeAttachment}
/>

// On send:
const attachmentPayloads = getAttachmentPayloads()
await sendMessage({ content, attachments: attachmentPayloads })
```

**Channel config for 'internal':**
```typescript
// From channelConfig.ts:
internal: {
  supportsAttachments: true,
  supportsRichText: false,
  maxSize: 25 * 1024 * 1024,  // 25MB
  maxFiles: 10,
  allowedTypes: ['*/*'],
  characterLimit: undefined,
}
```

**useAttachments hook features:**
- Validates files against channel constraints
- Fetches presigned upload URLs from `/inbox/upload-url`
- Uploads to GCS with XMLHttpRequest (progress tracking)
- Tracks upload state: pending → uploading → complete/error
- Returns attachment payloads for API submission

#### AttachmentPreview
**Location:** `/frontend/src/components/inbox/Composer/AttachmentPreview.tsx`

**What it does:**
- Shows file icon, name, size
- Progress bar during upload
- Error state display
- Remove button

**Used by:** AttachmentZone (automatic)

### Unread Badge Patterns

#### ConversationListItem Pattern
**Location:** `/frontend/src/components/inbox/ConversationList/ConversationListItem.tsx`

**What it displays:**
- Unread count badge: `conversation.unreadCount > 0`
- Badge styling: `<Badge variant="default" className="h-5 min-w-[20px] px-1.5 text-[10px]">{count}</Badge>`
- Visual indicators:
  - Unread background: `bg-primary/5`
  - Bold text for unread items
  - Primary-colored avatar for unread

**How to implement for channels:**
```typescript
// In ChannelListItem:
const isUnread = channel.unreadCount > 0

<div className={cn(
  'flex items-center gap-2',
  isUnread && 'bg-primary/5'
)}>
  <span className={cn(isUnread && 'font-semibold')}>
    #{channel.name}
  </span>
  {isUnread && (
    <Badge variant="default" className="h-5 min-w-[20px] px-1.5 text-[10px]">
      {channel.unreadCount}
    </Badge>
  )}
</div>
```

#### Header Notification Badge Pattern
**Location:** `/frontend/src/components/layout/Header.tsx` (lines 80-86)

**What it displays:**
- Bell icon with unread count overlay
- Red badge with count from `useNotifications()` hook
- Pattern: Fetch unread count, display badge on icon button

**Similar pattern for channels list:**
- Aggregate total unread across all channels
- Show in sidebar or page title

## Data Fetching Hooks

### useTeamMembers
**Location:** `/frontend/src/hooks/api/useTeamMembers.ts`

**What it returns:**
```typescript
{
  data: {
    members: TeamMember[]  // Array of team members
    roles: TeamMemberRole[]  // Available roles
  }
  isLoading: boolean
}

interface TeamMember {
  id: string  // tenantUser.id
  user: {
    id: string
    email: string
    firstName: string
    lastName: string
    avatar: string | null
    isActive: boolean
    lastLoginAt: string | null
  }
  role: TeamMemberRole
  isOwner: boolean
  joinedAt: string
}
```

**Usage:**
```typescript
import { useTeamMembers } from '@/hooks/api/useTeamMembers'

const { data: teamMembersData, isLoading } = useTeamMembers()
const teamMembers = teamMembersData?.members || []
```

**Auth protection:**
- Only executes when user is authenticated
- Prevents 401 errors on public pages
- Returns undefined when not authenticated

### useAddChannelMembers
**Location:** `/frontend/src/hooks/api/useTeamChannels.ts` (lines 166-182)

**What it does:**
```typescript
const addMembers = useAddChannelMembers()

await addMembers.mutateAsync({
  channelId: 'uuid',
  data: {
    userIds: ['user-uuid-1', 'user-uuid-2']
  }
})

// Returns updated channel with new members
// Invalidates channel detail and list queries
```

**Backend API:**
- POST `/team-channels/:channelId/members`
- Body: `{ userIds: string[] }` (min 1, max 50)
- Requires owner or admin role
- Validates users exist in tenant
- Filters out existing members
- Enforces 50 member limit per channel

### useTeamChannelMessages
**Location:** `/frontend/src/hooks/api/useTeamChannels.ts` (lines 295-308)

**What it does:**
```typescript
const { data: messages = [], isLoading } = useTeamChannelMessages(channelId)

// Returns TeamChannelMessage[]
interface TeamChannelMessage {
  id: string
  channelId: string
  senderId: string
  content: string
  attachments: Array<{ url: string; name: string; type: string; size: number }> | null
  createdAt: string
  sender?: {
    id: string
    firstName: string
    lastName: string
    avatar: string | null
  }
}
```

**Polling:**
- Currently polls every 5s for near real-time updates
- `staleTime: 30000` (30 seconds)
- `refetchInterval: 5000` (5 seconds)
- Comment notes: "until WebSocket is wired up"

### useSendChannelMessage
**Location:** `/frontend/src/hooks/api/useTeamChannels.ts` (lines 313-343)

**What it does:**
```typescript
const sendMessage = useSendChannelMessage()

await sendMessage.mutateAsync({
  channelId: 'uuid',
  data: {
    content: 'message text',
    attachments: [
      { url: 'gcs-url', name: 'file.pdf', type: 'application/pdf', size: 12345 }
    ]
  }
})

// Optimistically adds message to cache
// Prevents duplicates
```

**Backend validation:**
- Schema: `sendMessageSchema` (team-channel.schema.ts)
- `content`: min 1, max 10,000 characters
- `attachments`: optional array with url, name, type, size
- Backend calls `parseMentions` to extract @mentions

## UI Patterns

### Dialog Pattern for AddMembers
**Reference:** ChannelInfoPanel (lines 277-282)

**Current Add button:**
```typescript
{canManageMembers && onAddMembers && (
  <Button variant="ghost" size="sm" onClick={onAddMembers}>
    <UserPlus className="mr-1 h-4 w-4" />
    Add
  </Button>
)}
```

**Create AddMembersDialog:**
```typescript
// In Team.tsx or ChannelInfoPanel:
const [isAddMembersOpen, setIsAddMembersOpen] = useState(false)

<Button onClick={() => setIsAddMembersOpen(true)}>
  <UserPlus className="h-4 w-4" />
  Add Members
</Button>

<AddMembersDialog
  open={isAddMembersOpen}
  onOpenChange={setIsAddMembersOpen}
  channelId={selectedChannelId}
  currentMembers={channel.members}
/>
```

**Dialog implementation:**
```typescript
// AddMembersDialog.tsx
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { MultiAssigneeSelector } from '@/components/deals/MultiAssigneeSelector'
import { useAddChannelMembers } from '@/hooks/api/useTeamChannels'

export function AddMembersDialog({ open, onOpenChange, channelId, currentMembers }) {
  const [selectedUsers, setSelectedUsers] = useState([])
  const addMembers = useAddChannelMembers()

  const handleSubmit = async () => {
    const userIds = selectedUsers.map(s => s.userId)
    await addMembers.mutateAsync({ channelId, data: { userIds } })
    toast.success(`Added ${userIds.length} member(s)`)
    onOpenChange(false)
    setSelectedUsers([])
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Members to Channel</DialogTitle>
        </DialogHeader>
        <MultiAssigneeSelector
          value={selectedUsers}
          onChange={setSelectedUsers}
          placeholder="Search team members..."
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={selectedUsers.length === 0}>
            Add {selectedUsers.length > 0 && `(${selectedUsers.length})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
```

### Enhanced MessageComposer Pattern
**Reference:** MessageComposer.tsx (inbox)

**Current Team Channels composer:**
- Simple Textarea in ChannelView.tsx (lines 237-302)
- No rich text, no mentions, no emoji, no attachments

**Replacement pattern:**
```typescript
// Enhanced MessageComposer for team channels:
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { createMentionExtension, EmojiPicker, AttachmentZone, useAttachments } from '@/components/inbox/Composer'

const [content, setContent] = useState('')
const [htmlContent, setHtmlContent] = useState('')

// Setup mentions
const { data: teamMembersData } = useTeamMembers()
const getMentionItems = () => teamMembersData?.members.map(m => ({
  id: m.user.id,
  label: `${m.user.firstName} ${m.user.lastName}`,
  email: m.user.email,
})) || []

const editor = useEditor({
  extensions: [
    StarterKit,
    Placeholder.configure({ placeholder: 'Message #general' }),
    createMentionExtension({ getTeamMembers: getMentionItems }),
  ],
  onUpdate: ({ editor }) => {
    setContent(editor.getText())
    setHtmlContent(editor.getHTML())
  },
})

// Setup attachments
const {
  attachments,
  isUploading,
  addFiles,
  removeAttachment,
  getAttachmentPayloads,
  // ...
} = useAttachments({ channel: 'internal' })

// Extract mentions
const getMentionedUserIds = () => {
  const mentions = []
  editor.state.doc.descendants(node => {
    if (node.type.name === 'mention') mentions.push(node.attrs.id)
  })
  return [...new Set(mentions)]
}

// Send
const handleSend = async () => {
  const mentionedUserIds = getMentionedUserIds()
  const attachmentPayloads = getAttachmentPayloads()

  await sendMessage.mutateAsync({
    channelId,
    data: {
      content: htmlContent,
      attachments: attachmentPayloads,
      // Backend will parse mentions from HTML content
      // Or add explicit mentions field if backend supports it
    }
  })

  editor.commands.clearContent()
  clearAttachments()
}

// Render
<div className="border-t p-4">
  <div className="border rounded-lg">
    <EditorContent editor={editor} />

    {attachments.length > 0 && (
      <AttachmentZone
        channel="internal"
        attachments={attachments}
        onRemove={removeAttachment}
        // ...
      />
    )}

    <div className="flex items-center justify-between p-2 border-t">
      <div className="flex gap-1">
        <EmojiPicker onEmojiSelect={emoji => editor.commands.insertContent(emoji)} />
        <Button onClick={() => fileInputTrigger?.()} size="sm">
          <Paperclip className="h-4 w-4" />
        </Button>
      </div>

      <Button onClick={handleSend} disabled={!content.trim() || isUploading}>
        <Send className="h-4 w-4" />
      </Button>
    </div>
  </div>
</div>
```

### Unread Tracking Pattern

**Backend approach (inbox pattern):**
1. Track `lastReadAt` timestamp per user per channel
2. Count messages after `lastReadAt` as unread
3. Mark as read when user views channel

**Implementation:**
```sql
-- Add to TeamChannelMember table (migration):
ALTER TABLE "TeamChannelMember" ADD COLUMN "lastReadAt" TIMESTAMP(3);
```

**Backend service:**
```typescript
// In team-channel.service.ts:

async markAsRead(channelId: string, userId: string) {
  await prisma.teamChannelMember.update({
    where: { channelId_userId: { channelId, userId } },
    data: { lastReadAt: new Date() },
  })
}

async getUnreadCount(channelId: string, userId: string) {
  const member = await prisma.teamChannelMember.findUnique({
    where: { channelId_userId: { channelId, userId } },
    select: { lastReadAt: true },
  })

  if (!member?.lastReadAt) {
    // Never read, count all messages
    return prisma.teamChannelMessage.count({ where: { channelId } })
  }

  return prisma.teamChannelMessage.count({
    where: {
      channelId,
      createdAt: { gt: member.lastReadAt },
      senderId: { not: userId }, // Don't count own messages
    },
  })
}

// Include in listChannels response:
async listChannels(tenantId: string, userId: string) {
  const channels = await prisma.teamChannel.findMany({
    where: { /* ... */ },
    include: {
      members: {
        where: { userId }, // Current user's membership
        select: { lastReadAt: true },
      },
      _count: {
        select: {
          messages: {
            where: {
              createdAt: { gt: /* member.lastReadAt or epoch */ },
              senderId: { not: userId },
            },
          },
        },
      },
    },
  })

  return channels.map(ch => ({
    ...ch,
    unreadCount: ch._count.messages,
  }))
}
```

**Frontend hook:**
```typescript
// In useTeamChannels.ts:
export function useMarkChannelAsRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (channelId: string) => {
      await api.post(`/team-channels/${channelId}/read`)
    },
    onSuccess: (_, channelId) => {
      // Clear unread count in cache
      queryClient.setQueryData(teamChannelKeys.detail(channelId), old => ({
        ...old,
        unreadCount: 0,
      }))
      queryClient.invalidateQueries({ queryKey: teamChannelKeys.lists() })
    },
  })
}
```

**Call in ChannelView on mount:**
```typescript
// In ChannelView.tsx:
const markAsRead = useMarkChannelAsRead()

useEffect(() => {
  if (channelId) {
    markAsRead.mutate(channelId)
  }
}, [channelId])
```

## Integration Points

### 1. Add AddMembersDialog to ChannelInfoPanel
**File:** `/frontend/src/components/team-channels/ChannelInfoPanel.tsx`

**Wire up:**
- Import `AddMembersDialog` component
- Add state: `const [isAddMembersOpen, setIsAddMembersOpen] = useState(false)`
- Update button: `onClick={() => setIsAddMembersOpen(true)}`
- Render dialog: `<AddMembersDialog open={isAddMembersOpen} onOpenChange={setIsAddMembersOpen} channel={channel} />`

**Location:** Lines 277-282 (existing Add button)

### 2. Replace MessageComposer in ChannelView
**File:** `/frontend/src/components/team-channels/ChannelView.tsx`

**Replace:**
- Lines 237-302 (current MessageComposer function)

**With:**
- Enhanced composer using Tiptap editor
- Import all composer components from inbox
- Add @mention extraction logic
- Wire up EmojiPicker and AttachmentZone

### 3. Add Unread Badge to ChannelListItem
**File:** `/frontend/src/pages/Team.tsx`

**Update:**
- ChannelListItem component (lines 60-84)
- Add unread count badge (similar to ConversationListItem)
- Highlight unread channels with bg-primary/5

**Backend:**
- Add `lastReadAt` column to TeamChannelMember
- Create `/team-channels/:id/read` endpoint (POST)
- Include `unreadCount` in listChannels response
- Calculate unread as messages after lastReadAt

### 4. Wire MarkAsRead in ChannelView
**File:** `/frontend/src/components/team-channels/ChannelView.tsx`

**Add:**
- Import `useMarkChannelAsRead` hook
- Call `markAsRead.mutate(channelId)` on mount (useEffect)
- Clears unread badge when user views channel

## Don't Hand-Roll

### DO NOT build custom mention system
**Why:** Tiptap Mention extension is production-ready and handles all edge cases.

**What it handles:**
- @ trigger detection
- Autocomplete positioning (Tippy.js)
- Keyboard navigation (arrows, enter, escape)
- Mention node storage in editor state
- Mention extraction from document

**Use:** `createMentionExtension` from inbox Composer

### DO NOT build custom file upload
**Why:** `useAttachments` hook handles complex upload lifecycle.

**What it handles:**
- File validation (type, size, count limits)
- Presigned URL fetching from backend
- GCS upload with XMLHttpRequest (for progress tracking)
- Upload state management (pending/uploading/complete/error)
- Error handling and retry logic
- Attachment payload formatting

**Use:** Import from `/frontend/src/components/inbox/Composer`

### DO NOT build custom emoji picker
**Why:** `EmojiPicker` component has lazy loading, theme support, and performant UI.

**What it handles:**
- Lazy loads emoji-mart data (~170KB) only when opened
- Theme detection (light/dark)
- Search and categories
- Skin tone selection
- Recent emojis

**Use:** Import from `/frontend/src/components/inbox/Composer`

### DO NOT build custom member selector
**Why:** `MultiAssigneeSelector` is battle-tested for multi-user selection.

**What it handles:**
- Search/filter by name or email
- Duplicate prevention
- Badge display with removal
- Loading states
- Empty states
- Accessibility (keyboard navigation)

**Use:** Import from `/frontend/src/components/deals/MultiAssigneeSelector.tsx`

### DO NOT use plain textarea for messaging
**Why:** Users expect rich text features (mentions, emoji) in team chat.

**What you lose:**
- @mentions with autocomplete
- Emoji insertion
- File attachments
- Formatted text (bold, italic, lists)
- Consistent UX with inbox

**Use:** Tiptap editor with StarterKit + Placeholder + MentionExtension

## Common Pitfalls

### Pitfall 1: Not extracting mention IDs correctly
**What goes wrong:** Sending HTML with `<span class="mention">@John</span>` but backend can't find user ID.

**Why it happens:** Mentions are Tiptap nodes with `id` attribute, not parsed from display text.

**How to avoid:**
```typescript
// WRONG: Parsing from HTML
const mentions = htmlContent.match(/@(\w+)/g)

// RIGHT: Extract from editor state
const getMentionedUserIds = () => {
  const mentions = []
  editor.state.doc.descendants(node => {
    if (node.type.name === 'mention' && node.attrs.id) {
      mentions.push(node.attrs.id)
    }
  })
  return [...new Set(mentions)]
}
```

**Warning signs:**
- Mentions not triggering notifications
- Backend says "user not found"
- Mentions render but don't link to users

### Pitfall 2: Forgetting to clear editor after send
**What goes wrong:** Message appears twice, old content remains in composer.

**Why it happens:** Editor maintains its own state, not synced with React state.

**How to avoid:**
```typescript
const handleSend = async () => {
  await sendMessage.mutateAsync({ content })
  editor.commands.clearContent() // Clear editor
  clearAttachments() // Clear attachments
  setContent('') // Clear React state
}
```

**Warning signs:**
- Composer has leftover text after sending
- Mentions persist after send
- Attachments don't clear

### Pitfall 3: Not filtering current members from selector
**What goes wrong:** Users can add someone who's already a member, gets error from backend.

**Why it happens:** Backend validates and filters, but UX should prevent selection.

**How to avoid:**
`MultiAssigneeSelector` already handles this:
```typescript
// Built-in filtering (line 89-94):
const selectedIds = new Set(value.map(v => v.userId))
filtered = filtered.filter(m => !selectedIds.has(m.user.id))
```

For AddMembersDialog, also filter out existing channel members:
```typescript
// Custom filtering for channel members:
const availableMembers = teamMembers.filter(m =>
  !channel.members.some(cm => cm.userId === m.user.id)
)
```

**Warning signs:**
- Error: "User is already a member"
- Duplicate members in selector
- Backend returns unchanged channel

### Pitfall 4: Upload URL endpoint mismatch
**What goes wrong:** 404 error when uploading attachments.

**Why it happens:** `useAttachments` fetches from `/inbox/upload-url` (line 111 in useAttachments.ts), which may not support team channel uploads.

**How to avoid:**
Check if `/inbox/upload-url` handles team channel context, or:
1. Create `/team-channels/upload-url` endpoint
2. Modify `useAttachments` to accept custom upload URL endpoint
3. Or verify inbox endpoint supports generic file uploads

**Current implementation:**
```typescript
// useAttachments.ts line 105-116:
const getUploadUrl = async (filename: string, contentType: string, signal: AbortSignal) => {
  const response = await api.post<ApiResponse<UploadUrlResponse>>(
    '/inbox/upload-url',
    { filename, contentType },
    { signal }
  )
  return response.data.data
}
```

**Verification needed:** Does `/inbox/upload-url` work for team channel attachments?

### Pitfall 5: Unread count never resets
**What goes wrong:** Badge persists even after reading messages.

**Why it happens:** Not calling mark-as-read when user views channel.

**How to avoid:**
```typescript
// In ChannelView.tsx:
const markAsRead = useMarkChannelAsRead()

useEffect(() => {
  if (channelId) {
    // Mark as read when mounting or changing channels
    markAsRead.mutate(channelId)
  }
}, [channelId, markAsRead])
```

**Also consider:**
- Mark as read on window focus
- Mark as read on scroll to bottom
- Mark as read when user types

**Warning signs:**
- Badge shows unread count permanently
- Count doesn't decrease after viewing
- Refreshing page resets count

## Backend Integration Notes

### Existing API Endpoints

**Already implemented:**
- POST `/team-channels/:channelId/members` - Add members (requires userIds array)
- DELETE `/team-channels/:channelId/members/:userId` - Remove member
- POST `/team-channels/:channelId/messages` - Send message (supports attachments)
- GET `/team-channels/:channelId/messages` - Fetch messages

**Needs implementation:**
- POST `/team-channels/:channelId/read` - Mark channel as read
- Migration to add `lastReadAt` to TeamChannelMember
- Update listChannels to include unreadCount

### Mention Parsing
Backend already has `parseMentions` method (team-channel.service.ts line 499):
- Detects `@channel` for all-member mentions
- Parses `@firstname.lastname` or `@firstname` patterns
- Used in `createMessageNotifications` to trigger notifications

**Current behavior:**
- Parses from plain text content
- Regex: `/@([a-zA-Z]+(?:\.[a-zA-Z]+)?)\b/g`

**Frontend should:**
- Send HTML content with Tiptap mention nodes
- OR extract mention user IDs and send separately
- Backend can enhance parseMentions to handle HTML or explicit mention IDs

**Recommended approach:**
Add optional `mentionedUserIds` field to sendMessage schema:
```typescript
// In team-channel.schema.ts:
export const sendMessageSchema = z.object({
  content: z.string().min(1).max(10000),
  attachments: z.array(/* ... */).optional(),
  mentionedUserIds: z.array(z.string().uuid()).optional(), // NEW
})
```

Then backend can use explicit IDs instead of parsing:
```typescript
// In service:
async sendMessage(tenantId, userId, channelId, input) {
  // ...
  const mentionedUserIds = input.mentionedUserIds || this.parseMentions(input.content).userMentions
  // Create notifications for mentionedUserIds
}
```

### Attachment Upload
Verify `/inbox/upload-url` endpoint supports team channel uploads:
- Does it create GCS keys specific to inbox?
- Does it validate user permissions for team channels?

If needed, create dedicated endpoint or make inbox endpoint generic.

## State of the Art (2026)

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Plain textarea | Tiptap rich text editor | 2024 | Standard for team chat UX |
| Manual mention parsing | Tiptap Mention extension | 2024 | Autocomplete, keyboard nav |
| emoji-picker library | emoji-mart with lazy load | 2023 | Better performance |
| Direct GCS upload | Presigned URLs | 2023 | More secure |
| Manual file validation | Channel-based config | 2024 | Centralized constraints |
| Polling for messages | WebSocket (coming) | In progress | Real-time updates |

**New tools/patterns to consider:**
- Tiptap v2.x: Core editor framework
- emoji-mart v5.x: Modern emoji picker
- Tippy.js v6.x: Tooltip/popover positioning
- React Query: Data fetching and caching

**Deprecated/outdated:**
- textarea for team chat (use Tiptap)
- Custom mention parsing (use Tiptap extension)
- Manual upload with progress (use useAttachments hook)

## Open Questions

### 1. Upload URL endpoint scope
**What we know:** `useAttachments` calls `/inbox/upload-url`
**What's unclear:** Does it support team channel context or just inbox?
**Recommendation:** Verify endpoint accepts generic uploads, or create team-channel-specific endpoint

### 2. Mention format for backend
**What we know:** Backend has parseMentions that expects `@firstname.lastname` in plain text
**What's unclear:** Should frontend send HTML with mention nodes, plain text, or explicit user IDs?
**Recommendation:** Add `mentionedUserIds` field to sendMessage schema for explicit mention tracking

### 3. Unread tracking granularity
**What we know:** Inbox tracks unread per conversation with lastReadAt
**What's unclear:** Should team channels track per-message read status or just channel-level lastReadAt?
**Recommendation:** Channel-level lastReadAt is sufficient (simpler, matches Slack pattern)

### 4. Real-time updates
**What we know:** Current implementation polls every 5s (refetchInterval)
**What's unclear:** When will WebSocket be implemented for real-time?
**Recommendation:** Polling is acceptable for Phase 8.1, plan WebSocket for future phase

### 5. Notification integration
**What we know:** Backend creates notifications for @mentions and @channel
**What's unclear:** Should frontend show notification bell for team channel mentions?
**Recommendation:** Use existing notification system, team channel notifications already flow through useNotifications hook

## Sources

### Primary (HIGH confidence)
- Codebase file reads:
  - `/frontend/src/components/inbox/Composer/*` - All composer components
  - `/frontend/src/components/deals/MultiAssigneeSelector.tsx` - Member selection pattern
  - `/frontend/src/hooks/api/useTeamMembers.ts` - Team member fetching
  - `/frontend/src/hooks/api/useTeamChannels.ts` - Team channel API hooks
  - `/frontend/src/components/inbox/ConversationList/ConversationListItem.tsx` - Unread badge pattern
  - `/backend/src/modules/team-channels/team-channel.service.ts` - Backend logic
  - `/backend/src/modules/team-channels/team-channel.schema.ts` - API schemas

### Secondary (MEDIUM confidence)
- Architecture patterns observed across multiple files
- Component composition patterns in inbox and deals modules

### Tertiary (LOW confidence)
- None - all findings verified directly from source code

## Metadata

**Confidence breakdown:**
- Reusable components: HIGH - All components read and verified
- Data fetching hooks: HIGH - API contracts confirmed from source
- Backend integration: HIGH - Service methods and schemas verified
- Unread tracking: MEDIUM - Pattern exists in inbox, needs adaptation for channels
- Upload endpoint: MEDIUM - Endpoint exists, scope needs verification

**Research date:** 2026-01-18
**Valid until:** 30 days (stable codebase, unlikely to change)
**Re-research needed if:** Major refactor of inbox Composer system or team channels backend
