# Inbox Modernization: Comprehensive Implementation Plan

**Created:** 2026-01-12
**Status:** In Progress

---

## Executive Summary

Modernize the Inbox to feel responsive and efficient like Slack/Chatwoot while maintaining consistency with the platform's existing UI. Key improvements include virtual scrolling, keyboard navigation, quick actions (including Send Booking Link), rich text composition, and real-time updates.

---

## Architecture Overview

```
┌────────────────────────────────────────────────────────────────────────┐
│                          INBOX REDESIGN                                 │
├────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  PHASE 1: Foundation          PHASE 2: Composer        PHASE 3: Real-Time
│  ├─ Component extraction      ├─ Rich text editor      ├─ WebSocket layer
│  ├─ Virtual scrolling         ├─ File attachments      ├─ Typing indicators
│  ├─ Keyboard navigation       ├─ Channel-aware UI      ├─ Read receipts
│  ├─ Mobile responsive         ├─ Canned responses      ├─ Live message sync
│  ├─ Quick actions bar         ├─ Emoji picker          └─ Presence
│  └─ Conversation header       └─ Quote/Booking insert
│                                                                         │
│  PHASE 4: Polish & Advanced                                            │
│  ├─ Command palette (⌘K)                                               │
│  ├─ Conversation tags                                                  │
│  ├─ Internal notes                                                     │
│  ├─ Message search                                                     │
│  └─ Analytics/insights                                                 │
└────────────────────────────────────────────────────────────────────────┘
```

---

## Channel Architecture

The inbox is truly omnichannel, aggregating messages from multiple sources:

```
┌─────────────────────────────────────────────────────────────┐
│                     ZORAH INBOX                              │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌─────────────────────┐    ┌─────────────────────────────┐ │
│  │   CHATWOOT HUB      │    │   DIRECT INTEGRATIONS       │ │
│  │                     │    │                             │ │
│  │  • Instagram DM     │    │  • Gmail (OAuth)            │ │
│  │  • WhatsApp         │    │  • Outlook (OAuth)          │ │
│  │  • Facebook         │    │  • IMAP (generic)           │ │
│  │  • SMS (Twilio)     │    │                             │ │
│  │  • Website Chat     │    └─────────────────────────────┘ │
│  │  • Telegram         │                                    │
│  └─────────────────────┘    ┌─────────────────────────────┐ │
│                             │   INTERNAL MESSAGING        │ │
│                             │                             │ │
│                             │  • User-to-user messaging   │ │
│                             │  • Real-time via WebSocket  │ │
│                             │  • Push notifications       │ │
│                             └─────────────────────────────┘ │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Channel Constraints

| Channel | Max Length | Rich Text | Attachments | Reactions | Typing | Read Receipts |
|---------|-----------|-----------|-------------|-----------|--------|---------------|
| Email | Unlimited | Yes (HTML) | 25MB | No | No | No |
| SMS | 160 chars | No | No | No | No | No |
| WhatsApp | 4096 chars | Limited | 16MB | Yes | Yes | Yes |
| Chat | 10000 chars | No | 10MB | Yes | Yes | Yes |
| Instagram | Varies | No | Yes | Yes | Yes | Yes |
| Facebook | Varies | No | Yes | Yes | Yes | Yes |
| Internal | Unlimited | No | 25MB | No | Yes | No |

---

## Phase 1: Foundation & Quick Wins

### 1.1 Component Extraction

Current `Inbox.tsx` is 885 lines. Target structure:

```
frontend/src/components/inbox/
├── ConversationList/
│   ├── ConversationList.tsx        # Main list container with virtual scroll
│   ├── ConversationListItem.tsx    # Individual conversation row
│   ├── ConversationListHeader.tsx  # Search + filters
│   ├── ConversationListEmpty.tsx   # Empty state
│   └── index.ts
├── ConversationDetail/
│   ├── ConversationDetail.tsx      # Main detail container
│   ├── ConversationHeader.tsx      # Contact info + status + actions
│   ├── MessageThread.tsx           # Scrollable message area
│   ├── MessageBubble.tsx           # Individual message
│   ├── MessageComposer.tsx         # Reply input area
│   └── index.ts
├── QuickActions/
│   ├── QuickActionsBar.tsx         # Action buttons toolbar
│   ├── SendBookingLinkDialog.tsx   # Booking link selector
│   ├── AttachQuoteDialog.tsx       # Quote selector
│   └── index.ts
├── shared/
│   ├── ChannelIcon.tsx             # Channel-specific icons
│   ├── ChannelBadge.tsx            # Channel indicator badge
│   └── index.ts
├── ConversationActivityEvent.tsx   # (existing) Inline events
├── CreateContactFromInboxDialog.tsx # (existing)
└── index.ts
```

### 1.2 Virtual Scrolling

Replace manual pagination with infinite scroll using `@tanstack/react-virtual`:

- Virtualize conversation list for performance
- Load more on scroll near bottom
- Update `useConversations` to use `useInfiniteQuery`

### 1.3 Keyboard Navigation

| Key | Action |
|-----|--------|
| `Escape` | Close dialogs / deselect / back on mobile |
| `Cmd/Ctrl+Enter` | Send message (in composer) |

> **Note:** Global shortcuts like `n` (compose) and `/` (search) were removed to avoid conflicts with text input and improve accessibility.

### 1.4 Mobile Responsive

- Use Sheet/Drawer component for conversation detail on mobile
- Conversation list takes full width
- Slide-over drawer for detail view
- Future: swipe gestures for archive/mark unread

### 1.5 Quick Actions Bar

Contextual actions toolbar above composer:

| Action | Description |
|--------|-------------|
| **Send Booking Link** | Select meeting type, insert booking URL |
| **Send/Attach Quote** | Create new or attach existing quote |
| **Canned Responses** | Dropdown with template insertion |
| **Forward** | Forward thread (email only) |
| **Assign** | Reassign conversation |
| **Add Tag** | Categorize conversation |
| **Snooze** | Remind later |
| **Create Task** | Create follow-up task |
| **Link to Deal** | Associate with deal pipeline |

### 1.6 Conversation Header Redesign

- Contact avatar + name + channel badge
- Company name + email
- Status dropdown (Open/Closed/Archived)
- Quick action buttons
- More actions dropdown

---

## Phase 2: Composer & Rich Content

### 2.1 Rich Text Editor

Use Tiptap for rich text (email channel only):

- Bold, italic, underline formatting
- Bullet/numbered lists
- Links
- Character count for limited channels (SMS, WhatsApp)

### 2.2 File Attachments

- Drag-and-drop upload zone
- Channel-aware size/type validation
- Attachment preview with remove option
- Progress indicator during upload

### 2.3 Canned Responses

Database model for reusable templates:

- Name and content
- Keyboard shortcut (e.g., `/thanks`)
- Variable substitution (`{{contact.firstName}}`)
- Categories for organization

### 2.4 Channel-Aware Constraints

Composer adapts based on channel:

- Show character count for SMS/WhatsApp
- Show rich text toolbar only for email
- Validate file types/sizes per channel
- Show appropriate send hints

---

## Phase 3: Faster Message Updates

### 3.1 Fast Polling (Implemented)

Instead of WebSocket infrastructure, we use smart polling for near real-time updates:

- **5-second polling** when viewing a conversation
- **2-second stale time** to prevent unnecessary refetches
- No additional infrastructure required (no Redis, no socket.io)

This approach was chosen because:
1. Chatwoot webhooks already deliver messages instantly to the backend
2. The only lag was frontend polling (previously 30s default)
3. WebSocket infrastructure would require Redis for multi-instance support
4. 5-second polling provides good UX without infrastructure complexity

**Implementation:** `frontend/src/hooks/api/useInbox.ts` - `useConversation` hook

### 3.2 WebSocket Real-Time (Implemented for Internal Channel)

WebSocket infrastructure was added to support the Internal messaging channel:

| Feature | Status | Notes |
|---------|--------|-------|
| WebSocket real-time | ✅ Done | Socket.IO for internal messages |
| Typing indicators | ✅ Done | Internal channel only |
| Push notifications | ✅ Done | Browser notifications when tab not focused |
| Read receipts | Deferred | Channel-dependent, not reliably available |
| Presence (online status) | Deferred | Not essential for MVP |

**Implementation:**
- Backend: `backend/src/services/websocket.service.ts` - Socket.IO server with JWT auth
- Frontend: `frontend/src/hooks/useWebSocket.ts` - Socket client hook
- Frontend: `frontend/src/hooks/usePushNotifications.ts` - Browser notification API
- Frontend: `frontend/src/providers/WebSocketProvider.tsx` - Global provider

**Note:** For external channels (email, WhatsApp, etc.), we continue using 5-second polling since Chatwoot webhooks handle the backend delivery.

---

## Internal Channel Feature

The Internal channel enables team members to message each other directly within the Inbox, providing a unified communication hub.

### Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     INBOX SYSTEM                            │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│   External Channels          │    Internal Channel          │
│   ─────────────────          │    ────────────────          │
│   • Email (SMTP/IMAP)        │    • User-to-User            │
│   • SMS (Chatwoot)           │    • WebSocket delivery      │
│   • WhatsApp (Chatwoot)      │    • Push notifications      │
│   • Chat (Chatwoot)          │    • No external sync        │
│                              │                              │
│   Uses: contactId            │    Uses: recipientUserId     │
│   Panel: ContactPanel        │    Panel: UserInfoPanel      │
│   Actions: Quote,Deal,Task   │    Actions: Task only        │
│                              │                              │
└─────────────────────────────────────────────────────────────┘
```

### Key Differences: Internal vs External

| Aspect | External (Contact) | Internal (User) |
|--------|-------------------|-----------------|
| Other party | `contactId` → Contact | `recipientUserId` → User |
| Right panel | ContactPanel (deals, company, etc.) | UserInfoPanel (name, avatar only) |
| Quick actions | Quote, Deal, Task, Book | Task only |
| Message routing | Chatwoot API / Email SMTP | WebSocket + DB only |
| Notifications | Email to contact | In-app + Push to user |

### Database Changes

```prisma
enum ConversationChannel {
  // ... existing
  internal  // NEW
}

model Conversation {
  // ... existing fields
  recipientUserId  String?  @map("recipient_user_id")
  recipientUser    User?    @relation("ConversationRecipient", ...)
}
```

### Frontend Components

- `TeamMemberSelector.tsx` - Dropdown with search for selecting team members
- `UserInfoPanel.tsx` - Minimal right panel for internal conversations
- `WebSocketProvider.tsx` - Global provider for WebSocket connection
- `useWebSocket.ts` - Socket.IO client hook
- `usePushNotifications.ts` - Browser notification API wrapper

---

## Phase 4: Polish & Advanced Features (Deferred)

> **Status:** Deferred indefinitely. Focus shifted to production readiness (CI/CD, error boundaries, security hardening). These features are nice-to-have polish, not essential for launch.

### 4.1 Command Palette (⌘K) - Deferred

Quick actions via keyboard:

- New conversation
- Compose email
- Send booking link
- Navigate to any section
- Recent conversations

### 4.2 Conversation Tags - Deferred

- Create/manage tags with colors
- Assign multiple tags to conversations
- Filter by tags

### 4.3 Internal Notes - Deferred

- Messages visible only to team
- Different styling (amber background)
- Lock icon indicator

### 4.4 Message Search - Deferred

- Search within conversation
- Navigate between results
- Highlight matches

---

## Implementation Priority

| Phase | Focus | Status |
|-------|-------|--------|
| **Phase 1.1-1.4** | Component extraction, virtual scroll, keyboard, mobile | ✅ Done |
| **Phase 1.5-1.6** | Quick actions bar with booking link | ✅ Done |
| **Phase 2.1-2.2** | Rich text + attachments | ✅ Done |
| **Phase 2.3-2.4** | Canned responses + channel constraints | Partial (channel limits done, canned responses deferred) |
| **Phase 3** | Fast polling (5s) for near real-time updates | ✅ Done |
| **Phase 4** | Advanced polish (command palette, tags, notes, search) | ⏸️ Deferred |

---

## Technical Notes

### Dependencies

| Dependency | Purpose | Status |
|------------|---------|--------|
| `@tanstack/react-virtual` | Virtual scrolling | ✅ Installed |
| `@tiptap/react` + extensions | Rich text editor (Phase 2) | ✅ Installed |
| `socket.io-client` | Real-time (Future) | Not needed (using polling) |
| `cmdk` | Command palette (Phase 4) | ✅ Installed (via shadcn/ui) |

### Existing Patterns to Follow

- React Query for data fetching
- shadcn/ui components
- Tailwind + cn() utility
- Zod for validation
- Prisma for database

### Files Changed

Phase 1 modified:
- `frontend/src/pages/Inbox.tsx` (refactored from 885 to ~376 lines)
- `frontend/src/components/inbox/*` (15 new components)
- `frontend/src/hooks/api/useScheduler.ts` (added `useBookingUrl` hook)

Phase 2 added:
- `frontend/src/components/inbox/Composer/*` (RichTextEditor, EditorToolbar, LinkPopover, AttachmentZone, AttachmentPreview, useAttachments hook, channelConfig)
- `frontend/src/components/inbox/ConversationDetail/MessageAttachments.tsx` (inbound attachment rendering)
- `backend/src/modules/inbox/inbox.controller.ts` (getUploadUrl endpoint)
- `backend/src/modules/inbox/inbox.schema.ts` (attachments, htmlContent schemas)

### Key Utilities

**`useBookingUrl` hook** (`frontend/src/hooks/api/useScheduler.ts`):
Generates correct public booking URLs with tenant slug:
```typescript
const { getMeetingUrl, tenantBookingUrl, isReady } = useBookingUrl()
// getMeetingUrl('discovery-call') => 'https://app.example.com/book/acme-corp/discovery-call'
```

**URL Format:** `/book/{tenantSlug}/{meetingSlug}` - both slugs are required since meeting type slugs are only unique per tenant.

---

## Current State Analysis

### Strengths
- Secure HTML email rendering (DOMPurify + iframe)
- Email thread continuity (proper headers)
- Multi-channel architecture
- Activity timeline integration
- Clean TypeScript codebase
- ✅ Component-based architecture (15 focused components)
- ✅ Virtual scrolling with infinite scroll support
- ✅ Mobile responsive with slide-over detail pane
- ✅ Keyboard navigation (Escape, Cmd/Ctrl+Enter)
- ✅ Quick actions bar with Send Booking Link
- ✅ Channel-aware character limits (SMS/WhatsApp)

### Remaining Work
- ✅ Rich text for email (Tiptap) - Phase 2 Complete
- ✅ File attachments (drag-and-drop) - Phase 2 Complete
- ✅ Fast polling (5s) for near real-time - Phase 3 Complete
- Attach Quote dialog - Enhancement

---

## Success Criteria

- [x] Inbox feels responsive and modern
- [x] Send Booking Link works from any conversation
- [x] Keyboard navigation for power users
- [x] Mobile users can view conversation details
- [x] Virtual scroll handles large conversation lists
- [x] Code is maintainable (small, focused components)
- [x] All existing functionality preserved
- [x] TypeScript compiles without errors
- [x] Production build succeeds
- [x] Messages appear within 5 seconds of delivery
